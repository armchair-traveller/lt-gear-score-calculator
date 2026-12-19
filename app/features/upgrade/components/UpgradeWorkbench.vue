<script setup>
import {
  CheckIcon, ChevronDownIcon, CircleAlertIcon, ClipboardListIcon, Link2Icon, MinusIcon,
  PlusIcon, SearchIcon, SparklesIcon,
} from '@lucide/vue'
import { useElementVisibility } from '@vueuse/core'
import { computed, ref } from 'vue'
import { useUpgradePlannerContext } from '../context.js'
import UpgradeItemIcon from './UpgradeItemIcon.vue'
import UpgradeTradeBadge from './UpgradeTradeBadge.vue'
import UpgradeInventory from './UpgradeInventory.vue'
import UpgradeStepJourney from './UpgradeStepJourney.vue'
import MaterialDetails from './MaterialDetails.vue'

const {
  currentLevel, targetLevel, quantity, selectedItem, currentLevelOptions, targetLevelOptions,
  activeRangePreset, plan, shareCopyStatus, quantityInvalid, finishes, finish, maxLevel,
  ownedMaterialsInvalid, openItemPicker, applyRangePreset, normalizeQuantity,
  copyPlanLink, copyChecklist, formatFee, formatNumber, selectionElement,
} = useUpgradePlannerContext()
const invalid = computed(() => quantityInvalid.value || ownedMaterialsInvalid.value)
const editor = ref(null)
const editing = useElementVisibility(editor)
const costDetails = ref(null)
const costVisible = useElementVisibility(costDetails)
const face = computed(() => {
  if (invalid.value) return 'dizzy'
  if (shareCopyStatus.value === 'checklist-copied') return 'hearts'
  if (plan.value.covered) return 'stars'
  return plan.value.reachableLevel > plan.value.currentLevel ? 'smile' : 'rest'
})
const price = computed(() => formatFee(plan.value.requiredFeeMillions))
const answerStatus = computed(() => {
  if (invalid.value) return 'Check the highlighted values.'
  const p = plan.value
  const materials = p.covered ? 'All materials ready.' : p.supplies.filter(s => s.remaining)
    .map(s => formatNumber(s.remaining) + ' ' + s.name + ' remaining.').join(' ')
  return `From ${p.from} to ${p.to} for ${p.quantity} copies. ${materials} Fee ${price.value} Ely.`
})
</script>

<template>
  <Teleport to="#app-shell-utilities">
    <div class="contents">
      <Button
        variant="outline" class="link-button" :disabled="invalid"
        :aria-label="shareCopyStatus === 'link-copied' ? 'Link copied' : 'Copy link'" @click="copyPlanLink"
      >
        <CheckIcon v-if="shareCopyStatus === 'link-copied'" data-icon="inline-start" />
        <Link2Icon v-else data-icon="inline-start" />
        <span>{{ shareCopyStatus === 'link-copied' ? 'Link copied' : 'Copy link' }}</span>
      </Button>
      <Button class="import-button" @click="openItemPicker">
        <SearchIcon data-icon="inline-start" /> Change item
      </Button>
      <span v-if="shareCopyStatus === 'link-failed'" role="alert">Copy failed.</span>
      <span v-if="shareCopyStatus === 'link-copied'" class="sr-only" role="status">Link copied</span>
    </div>
  </Teleport>

  <div class="upgrade-workbench">
    <Card class="parade-card upgrade-inspector">
      <div ref="editor" class="equipment-form">
        <div class="recipe-heading">
          <button ref="selectionElement" class="upgrade-selected" type="button" aria-haspopup="dialog" @click="openItemPicker">
            <UpgradeItemIcon :item="selectedItem" />
            <span>
              <strong>{{ selectedItem.name }} <ChevronDownIcon /></strong>
              <span class="recipe-meta">
                <UpgradeTradeBadge :sealable="selectedItem.sealable" />
                {{ selectedItem.summary.quarter }}
              </span>
            </span>
          </button>
          <Field class="upgrade-count" :data-invalid="quantityInvalid || undefined">
            <FieldLabel for="upgrade-quantity">Copies</FieldLabel>
            <InputGroup>
              <InputGroupAddon align="inline-start">
                <InputGroupButton size="icon-sm" aria-label="Remove a copy" :disabled="plan.quantity <= 1" @click="quantity = String(plan.quantity - 1)">
                  <MinusIcon />
                </InputGroupButton>
              </InputGroupAddon>
              <InputGroupInput
                id="upgrade-quantity" v-model="quantity" type="number" inputmode="numeric" min="1" max="999"
                :aria-invalid="quantityInvalid || undefined" :aria-describedby="quantityInvalid ? 'upgrade-quantity-error' : undefined"
                @focus="$event.target.select()" @blur="normalizeQuantity"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-sm" aria-label="Add a copy" :disabled="plan.quantity >= 999" @click="quantity = String(plan.quantity + 1)">
                  <PlusIcon />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </div>
        <FieldError v-if="quantityInvalid" id="upgrade-quantity-error">Enter a whole number from 1 to 999.</FieldError>
        <div v-if="!selectedItem.transition" class="equipment-fields">
          <Field>
            <FieldLabel for="upgrade-current-level">Current level</FieldLabel>
            <Select v-model="currentLevel">
              <SelectTrigger id="upgrade-current-level"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem v-for="level in currentLevelOptions" :key="level.value" :value="level.value">{{ level.label }}</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel for="upgrade-target-level">Target level</FieldLabel>
            <Select v-model="targetLevel">
              <SelectTrigger id="upgrade-target-level"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem v-for="level in targetLevelOptions" :key="level.value" :value="level.value">{{ level.label }}</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field class="range-presets">
            <FieldLabel id="upgrade-quick-range-label">Quick targets</FieldLabel>
            <ToggleGroup
              type="single" :spacing="1" :model-value="activeRangePreset" class="lab-switch"
              aria-labelledby="upgrade-quick-range-label" @update:model-value="applyRangePreset"
            >
              <ToggleGroupItem value="next" title="Upgrade one level" :disabled="Number(currentLevel) === maxLevel">Next</ToggleGroupItem>
              <ToggleGroupItem value="to-max" :title="'Current level to +' + maxLevel" :disabled="Number(currentLevel) === maxLevel">To max</ToggleGroupItem>
              <ToggleGroupItem value="full" :title="'From +0 to +' + maxLevel">Full</ToggleGroupItem>
              <ToggleGroupItem v-if="finishes.length" value="finish">
                {{ finishes[0].transition[1] === 'Combined' ? 'Combine' : 'Ascend' }}
              </ToggleGroupItem>
            </ToggleGroup>
          </Field>
        </div>
        <div v-else class="recipe-transition">
          {{ plan.from }} <span>→</span> <SparklesIcon /> {{ plan.to }}
        </div>
        <p v-if="finish?.note" class="upgrade-explainer">{{ finish.note }}</p>
      </div>
      <UpgradeInventory />
    </Card>

    <a v-if="editing && !invalid && !costVisible" class="mobile-score" href="#upgrade-cost">
      {{ plan.to }} <strong>{{ price }} Ely</strong> · View path
    </a>

    <Card id="upgrade-cost" class="parade-card upgrade-answer" tabindex="-1">
      <div ref="costDetails" class="upgrade-total">
        <span class="title-spark" aria-hidden="true">✦</span>
        <span :key="face" class="priring" :data-face="face" aria-hidden="true"><span class="priring-face" /></span>
        <h2>Total upgrade fee</h2>
        <div class="upgrade-price" :style="{ '--figures': price.length + 2 }">
          <MotionValue as="strong" :motion-key="plan.requiredFeeMillions" class="upgrade-answer-value motion-tabular">{{ price }}</MotionValue>
          <span>Ely</span>
        </div>
        <div class="upgrade-goal">{{ plan.from }} → {{ plan.to }} <span>·</span> {{ plan.quantity }} {{ plan.quantity === 1 ? 'copy' : 'copies' }}</div>
        <p class="sr-only" role="status" aria-atomic="true">{{ answerStatus }}</p>
      </div>
      <UpgradeStepJourney />
      <CardFooter>
        <Button :disabled="invalid" @click="copyChecklist">
          <CheckIcon v-if="shareCopyStatus === 'checklist-copied'" data-icon="inline-start" />
          <CircleAlertIcon v-else-if="shareCopyStatus === 'checklist-failed'" data-icon="inline-start" />
          <ClipboardListIcon v-else data-icon="inline-start" />
          <span aria-live="polite">
            {{ shareCopyStatus === 'checklist-copied' ? 'Checklist copied' : shareCopyStatus === 'checklist-failed' ? 'Copy failed' : 'Copy checklist' }}
          </span>
        </Button>
      </CardFooter>
    </Card>
  </div>
  <MaterialDetails />
</template>

<style src="../workbench.css"></style>
