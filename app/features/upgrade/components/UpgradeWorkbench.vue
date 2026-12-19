<script setup>
import {
  ArrowRightIcon,
  CircleAlertIcon,
  CheckCircle2Icon,
  CheckIcon,
  CoinsIcon,
  Layers3Icon,
  MapPinIcon,
  PackageIcon,
  SearchIcon,
  Link2Icon,
  SparklesIcon,
} from '@lucide/vue'
import { computed } from 'vue'
import { useUpgradePlannerContext } from '@/features/upgrade/context.js'
import UpgradeStepJourney from '@/features/upgrade/components/UpgradeStepJourney.vue'

const {
  currentLevel,
  targetLevel,
  quantity,
  ownedMaterials,
  selectedItem,
  currentLevelOptions,
  targetLevelOptions,
  activeRangePreset,
  plan,
  shareCopied,
  shareCopyFailed,
  quantityInvalid,
  ownedMaterialsInvalid,
  openItemPicker,
  applyRangePreset,
  normalizeQuantity,
  normalizeOwnedMaterials,
  copyPlanLink,
  formatNumber,
  formatFee,
} = useUpgradePlannerContext()

const shareLabel = computed(() => {
  if (shareCopied.value) {
    return 'Link copied'
  }
  if (shareCopyFailed.value) {
    return 'Copy failed'
  }

  return 'Copy link'
})

const answerStatus = computed(() => {
  const route = `Upgrade plan from +${plan.value.currentLevel} to +${plan.value.targetLevel} for ${plan.value.quantity} ${plan.value.quantity === 1 ? 'item' : 'items'}.`
  if (plan.value.covered) {
    return `${route} Material covered with ${formatNumber(plan.value.extraMaterials)} left.`
  }

  return `${route} ${formatNumber(plan.value.remainingMaterials)} enhancement material still needed.`
})
</script>

<template>
  <Card class="parade-card upgrade-workbench !gap-0 overflow-hidden !py-0">
    <CardHeader class="upgrade-item-header">
      <div class="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex min-w-0 items-center gap-3">
          <span class="upgrade-item-seal" aria-hidden="true">
            <img class="gear-sprite size-9" src="@/assets/hammer.png" alt="">
          </span>
          <div class="min-w-0">
            <CardTitle>
              <h2 class="max-w-3xl font-heading text-xl leading-tight tracking-tight md:text-2xl">
                {{ selectedItem.name }}
              </h2>
            </CardTitle>
            <CardDescription class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span class="flex items-center gap-1.5">
                <MapPinIcon class="size-3.5" />
                {{ selectedItem.summary.farm }}
              </span>
              <span>{{ selectedItem.summary.quarter }}</span>
              <span>Max {{ selectedItem.summary.max }}</span>
            </CardDescription>
          </div>
        </div>

        <Button variant="outline" class="shrink-0" @click="openItemPicker">
          <SearchIcon data-icon="inline-start" />
          Change item
        </Button>
      </div>
    </CardHeader>

    <Separator />

    <CardContent class="grid min-w-0 p-0 lg:grid-cols-[minmax(20rem,35%)_minmax(0,1fr)]">
      <section class="upgrade-inspector" aria-labelledby="upgrade-inspector-title">
        <div>
          <h3 id="upgrade-inspector-title" class="font-heading text-2xl tracking-tight">
            Upgrade settings
          </h3>
        </div>

        <FieldGroup class="mt-6 gap-5">
          <div class="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel for="upgrade-current-level">Current level</FieldLabel>
              <Select v-model="currentLevel">
                <SelectTrigger id="upgrade-current-level" class="w-full">
                  <SelectValue placeholder="Current level" />
                </SelectTrigger>
                <SelectContent class="upgrade-select-content upgrade-theme">
                  <SelectGroup>
                    <SelectItem
                      v-for="level in currentLevelOptions"
                      :key="level.value"
                      :value="level.value"
                    >
                      {{ level.label }}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel for="upgrade-target-level">Target level</FieldLabel>
              <Select v-model="targetLevel">
                <SelectTrigger id="upgrade-target-level" class="w-full">
                  <SelectValue placeholder="Target level" />
                </SelectTrigger>
                <SelectContent class="upgrade-select-content upgrade-theme">
                  <SelectGroup>
                    <SelectItem
                      v-for="level in targetLevelOptions"
                      :key="level.value"
                      :value="level.value"
                    >
                      {{ level.label }}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field>
            <FieldLabel id="upgrade-quick-range-label">Presets</FieldLabel>
            <ToggleGroup
              type="single"
              :spacing="1"
              variant="outline"
              :model-value="activeRangePreset"
              class="grid w-full grid-cols-[1fr_1fr_1.4fr]"
              aria-labelledby="upgrade-quick-range-label"
              @update:model-value="applyRangePreset"
            >
              <ToggleGroupItem value="next" class="w-full">
                Next
              </ToggleGroupItem>
              <ToggleGroupItem value="to-max" class="w-full">
                To max
              </ToggleGroupItem>
              <ToggleGroupItem value="full" class="w-full">
                Base to max
              </ToggleGroupItem>
            </ToggleGroup>
          </Field>

          <div class="grid grid-cols-2 gap-3">
            <Field :data-invalid="quantityInvalid || undefined">
              <FieldLabel for="upgrade-quantity">Copies</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id="upgrade-quantity"
                  v-model="quantity"
                  type="number"
                  inputmode="numeric"
                  min="1"
                  max="999"
                  :aria-invalid="quantityInvalid || undefined"
                  :aria-describedby="quantityInvalid
                    ? 'upgrade-quantity-description upgrade-quantity-error'
                    : 'upgrade-quantity-description'"
                  @blur="normalizeQuantity"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText>{{ plan.quantity === 1 ? 'item' : 'items' }}</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
              <FieldDescription id="upgrade-quantity-description">
                Items to upgrade
              </FieldDescription>
              <FieldError v-if="quantityInvalid" id="upgrade-quantity-error">
                Enter a whole number from 1 to 999.
              </FieldError>
            </Field>

            <Field :data-invalid="ownedMaterialsInvalid || undefined">
              <FieldLabel for="upgrade-owned-materials">In stock</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id="upgrade-owned-materials"
                  v-model="ownedMaterials"
                  type="number"
                  inputmode="numeric"
                  min="0"
                  :aria-invalid="ownedMaterialsInvalid || undefined"
                  :aria-describedby="ownedMaterialsInvalid
                    ? 'upgrade-owned-description upgrade-owned-error'
                    : 'upgrade-owned-description'"
                  @blur="normalizeOwnedMaterials"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText>owned</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
              <FieldDescription id="upgrade-owned-description">
                Primary material
              </FieldDescription>
              <FieldError v-if="ownedMaterialsInvalid" id="upgrade-owned-error">
                Enter a non-negative whole number within the supported range.
              </FieldError>
            </Field>
          </div>
        </FieldGroup>

        <div class="upgrade-source-note">
          <MapPinIcon class="size-4 shrink-0" />
          <p>
            Collect materials in
            <strong>{{ selectedItem.summary.farm }}</strong>.
          </p>
        </div>
      </section>

      <section
        class="upgrade-answer min-w-0"
        :data-covered="plan.covered || undefined"
        aria-labelledby="upgrade-answer-title"
      >
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="text-sm font-bold">Upgrade cost</p>
            <h3 id="upgrade-answer-title" class="mt-1 flex items-center gap-2 text-xl font-bold tracking-tight">
              +{{ plan.currentLevel }}
              <ArrowRightIcon class="size-4 opacity-60" />
              +{{ plan.targetLevel }}
              <span class="text-sm font-medium opacity-60">
                × {{ plan.quantity }}
              </span>
            </h3>
          </div>

          <Button variant="secondary" size="sm" @click="copyPlanLink">
            <CheckIcon v-if="shareCopied" data-icon="inline-start" />
            <CircleAlertIcon v-else-if="shareCopyFailed" data-icon="inline-start" />
            <Link2Icon v-else data-icon="inline-start" />
            <span aria-live="polite">{{ shareLabel }}</span>
          </Button>
        </div>

        <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {{ answerStatus }}
        </p>

        <div class="upgrade-answer-primary mt-5">
          <Badge variant="secondary">
            <PackageIcon data-icon="inline-start" />
            {{ plan.covered ? 'Primary material' : 'Materials needed' }}
          </Badge>

          <MotionValue
            :motion-key="plan.covered ? 'covered' : plan.remainingMaterials"
            as="strong"
            class="upgrade-answer-value motion-tabular"
          >
            {{ plan.covered ? 'Covered' : formatNumber(plan.remainingMaterials) }}
          </MotionValue>
          <p>
            {{ plan.covered
              ? `${formatNumber(plan.extraMaterials)} left after upgrading`
              : `more to reach +${plan.targetLevel}` }}
          </p>
        </div>

        <div class="upgrade-coverage mt-5">
          <div class="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
            <span class="motion-tabular">
              {{ formatNumber(plan.ownedMaterials) }} owned
            </span>
            <span class="motion-tabular">
              {{ formatNumber(plan.requiredMaterials) }} required
            </span>
          </div>
          <Progress
            :model-value="plan.coveragePercent"
            class="upgrade-coverage-progress mt-2"
            :aria-label="`${Math.round(plan.coveragePercent)}% of primary material covered`"
          />
        </div>

        <div class="upgrade-answer-metrics">
          <div>
            <PackageIcon class="size-4" />
            <span>Required</span>
            <MotionValue
              :motion-key="plan.requiredMaterials"
              as="strong"
              class="motion-tabular"
            >
              {{ formatNumber(plan.requiredMaterials) }}
            </MotionValue>
          </div>
          <div>
            <CoinsIcon class="size-4" />
            <span>Ely fee</span>
            <MotionValue
              :motion-key="plan.requiredFeeMillions"
              as="strong"
              class="motion-tabular"
            >
              {{ formatFee(plan.requiredFeeMillions) }}
            </MotionValue>
          </div>
          <div>
            <Layers3Icon class="size-4" />
            <span>Can reach</span>
            <MotionValue
              :motion-key="plan.reachableLevel"
              as="strong"
              class="motion-tabular"
            >
              +{{ plan.reachableLevel }}
            </MotionValue>
          </div>
          <div>
            <SparklesIcon class="size-4" />
            <span>{{ plan.ascensionRequirement ? 'Extra stones' : 'Steps' }}</span>
            <MotionValue
              :motion-key="plan.ascensionRequirement?.total ?? plan.steps.length"
              as="strong"
              class="motion-tabular"
            >
              {{ plan.ascensionRequirement
                ? formatNumber(plan.ascensionRequirement.total)
                : plan.steps.length }}
            </MotionValue>
          </div>
        </div>

        <div v-if="plan.covered || (plan.ownedMaterials && plan.nextStep)" class="upgrade-answer-note">
          <CheckCircle2Icon v-if="plan.covered" class="size-4 shrink-0" />
          <SparklesIcon v-else class="size-4 shrink-0" />
          <p v-if="plan.covered">
            You have enough primary material. Check the Ely fee and any extra stones separately.
          </p>
          <p v-else>
            You have enough material for +{{ plan.reachableLevel }}.
            Collect {{ formatNumber(plan.nextStepShortage) }} more for +{{ plan.nextStep.level }}.
          </p>
        </div>

        <div v-if="plan.ascensionRequirement" class="upgrade-ascension">
          <SparklesIcon class="size-5 shrink-0" />
          <div class="min-w-0">
            <strong>{{ plan.ascensionRequirement.name }}</strong>
            <p class="motion-tabular">
              {{ formatNumber(plan.ascensionRequirement.total) }} required
              · {{ formatNumber(plan.ascensionRequirement.perItem) }} per item
            </p>
          </div>
        </div>
      </section>
    </CardContent>

    <Separator />
    <UpgradeStepJourney />
  </Card>
</template>
