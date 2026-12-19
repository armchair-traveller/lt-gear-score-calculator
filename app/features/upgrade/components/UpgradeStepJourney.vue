<script setup>
import { ChevronDownIcon, ChevronUpIcon } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useUpgradePlannerContext } from '../context.js'
import UpgradeStepRow from './UpgradeStepRow.vue'
import MaterialIcon from './MaterialIcon.vue'

const { selectedItem, plan, formatNumber, formatFee, inspected } = useUpgradePlannerContext()
const expanded = ref(false)
const display = ref('step')
const total = computed(() => display.value === 'total')
const single = computed(() => plan.value.steps.length === 1)
const collapse = computed(() => plan.value.steps.length > 8)
const firstSteps = computed(() => collapse.value ? plan.value.steps.slice(0, 4) : plan.value.steps)
const middleSteps = computed(() => plan.value.steps.slice(4, -2))
const lastSteps = computed(() => plan.value.steps.slice(-2))
const large = computed(() => plan.value.supplies.some(row => row.needed >= 10000))
const compact = computed(() => large.value || plan.value.supplies.length === 4)
watch([selectedItem, () => plan.value.currentLevel, () => plan.value.targetLevel], () => { expanded.value = false })
</script>

<template>
  <div
    class="upgrade-journey" :data-compact="compact || undefined" :data-large="large || undefined"
    :data-count="plan.supplies.length" :data-final="!!plan.finish || undefined"
  >
    <div class="journey-heading">
      <h2>{{ single ? 'Per copy' : 'Upgrade path' }}</h2>
      <strong v-if="single">{{ plan.steps[0].step }}</strong>
      <ToggleGroup
        v-else type="single" :spacing="1" :model-value="display" class="lab-switch"
        aria-label="Cost display" @update:model-value="display = $event || display"
      >
        <ToggleGroupItem value="step">Per step</ToggleGroupItem>
        <ToggleGroupItem value="total">Totals</ToggleGroupItem>
      </ToggleGroup>
    </div>

    <div v-if="single" class="upgrade-recipe">
      <button
        v-for="resource in plan.supplies" :key="resource.name"
        type="button" aria-haspopup="dialog" @click="inspected = resource.name"
      >
        <MaterialIcon :name="resource.name" decorative />
        <span>{{ resource.name }}</span>
        <strong>{{ formatNumber(resource.needed / plan.quantity) }}</strong>
      </button>
      <div>
        <img src="@/data/material-icons/ely.webp" alt="">
        Ely fee <strong>{{ formatFee(plan.requiredFeeMillions / plan.quantity) }}</strong>
      </div>
    </div>

    <div v-else class="step-list" :style="{ '--supplies': plan.supplies.length }">
      <div class="upgrade-columns">
        <span>Level</span>
        <Tooltip v-for="resource in plan.supplies" :key="resource.name" :delay-duration="150">
          <TooltipTrigger as-child>
            <button
              type="button" :aria-label="'Inspect ' + resource.name" aria-haspopup="dialog"
              @click="inspected = resource.name"
            >
              <MaterialIcon :name="resource.name" decorative />
            </button>
          </TooltipTrigger>
          <TooltipContent>{{ resource.name }}</TooltipContent>
        </Tooltip>
        <img src="@/data/material-icons/ely.webp" alt="Ely">
      </div>
      <Collapsible v-model:open="expanded" class="upgrade-steps" role="group" aria-label="Upgrade steps">
        <UpgradeStepRow v-for="step in firstSteps" :key="step.step" :step="step" :total="total" />
        <template v-if="collapse">
          <CollapsibleTrigger as-child>
            <Button variant="ghost" class="upgrade-journey-toggle w-full">
              <ChevronUpIcon v-if="expanded" /><ChevronDownIcon v-else />
              {{ expanded ? 'Hide middle steps' : 'Show ' + middleSteps.length + ' middle steps' }}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <UpgradeStepRow v-for="step in middleSteps" :key="step.step" :step="step" :total="total" />
          </CollapsibleContent>
          <UpgradeStepRow v-for="step in lastSteps" :key="step.step" :step="step" :total="total" />
        </template>
      </Collapsible>
    </div>
  </div>
</template>
