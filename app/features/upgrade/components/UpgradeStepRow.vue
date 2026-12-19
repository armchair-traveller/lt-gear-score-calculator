<script setup>
import { CheckIcon, ChevronDownIcon } from '@lucide/vue'
import { useUpgradePlannerContext } from '../context.js'
import MaterialIcon from './MaterialIcon.vue'

defineProps({
  step: { type: Object, required: true },
  total: Boolean,
})
const { plan, formatFee, formatNumber, inspected, targetLevel } = useUpgradePlannerContext()
</script>

<template>
  <Collapsible class="step-info">
    <CollapsibleTrigger
      class="upgrade-step-row"
      :data-covered="step.affordable || undefined"
      :data-next="step === plan.nextStep || undefined"
      :aria-label="`${step.label} ${step.grade ?? ''}, ${plan.supplies.map((s,i) => formatNumber((total ? step.runningAmounts : step.amounts)[i]) + ' ' + s.name).join(', ')}. ${formatFee(total ? step.runningFeeMillions : step.feeMillions)} Ely. ${step.affordable ? 'Materials ready.' : 'More materials needed.'}`"
    >
      <span class="upgrade-step-node">
        <span>{{ step.label }}</span><small v-if="step.grade">{{ step.grade }}</small>
      </span>
      <span class="step-amounts">
        <span v-for="(amount, index) in (total ? step.runningAmounts : step.amounts)" :key="index" class="step-amount">
          <MaterialIcon :name="plan.supplies[index].name" decorative />
          {{ amount ? formatNumber(amount) : '–' }}
        </span>
      </span>
      <span class="step-fee">{{ formatFee(total ? step.runningFeeMillions : step.feeMillions) }}</span>
      <CheckIcon v-if="step.affordable" /><ChevronDownIcon v-else />
    </CollapsibleTrigger>
    <CollapsibleContent>
      <div class="step-ingredients">
        <strong>{{ step.grade }} {{ step.label }} · {{ formatFee(step.runningFeeMillions) }} Ely total</strong>
        <span v-if="step.affordable">All materials ready</span>
        <button
          v-for="resource in step.shortages" :key="resource.name" type="button"
          aria-haspopup="dialog" @click="inspected = resource.name"
        >
          <MaterialIcon :name="resource.name" decorative />
          <span>{{ resource.name }}</span>
          <b>{{ formatNumber(resource.remaining) }} more</b>
        </button>
        <Button
          v-if="step.level !== plan.targetLevel"
          variant="outline" size="sm" @click="targetLevel = String(step.level)"
        >Set target to {{ step.label }}</Button>
      </div>
    </CollapsibleContent>
  </Collapsible>
</template>
