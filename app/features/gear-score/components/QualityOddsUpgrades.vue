<script setup>
import { ChevronDownIcon } from '@lucide/vue'
import { computed } from 'vue'
import { formatStatValue, getMaxRollPercentClass } from '../helpers.js'
import { formatMaterialCost } from '../quality-format.js'

const props = defineProps({
  odds: { type: Object, required: true },
  budget: { type: Object, required: true },
})
const { getProjectionEnchantLevel, statInput, results } = useGearScoreCalculatorContext()
const active = computed(() => props.odds.targetState === 'active')
const final = computed(() => getProjectionEnchantLevel())
const lines = computed(() => [...props.budget.entered, ...props.budget.pending])
const steps = computed(() => lines.value.reduce((acc, line) => acc + line.steps, 0))
const variable = computed(() => props.budget.pending.slice(0, -1).some(line => line.finishChance > 0))
const columns = 'grid grid-cols-2 gap-x-2 gap-y-0.5 @min-[39rem]/quality:grid-cols-[1.35fr_1.2fr_1fr_1.5fr] @min-[39rem]/quality:items-baseline'
</script>

<template>
  <section aria-labelledby="quality-upgrades" class="space-y-3 border-t pt-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 id="quality-upgrades" class="flex items-center gap-2 font-bold">
        <img src="@/assets/hammer.png" class="size-6 object-contain" alt="" />
        {{ active ? 'Budget to reach target' : 'Upgrades to Lv.' + final }}
      </h3>
      <span class="text-[13px] font-medium text-muted-foreground">
        {{ !steps ? 'Already at max level' : (variable ? 'Up to ' : '') + steps + (steps === 1 ? ' upgrade' : ' upgrades') + ' · 100% success' }}
      </span>
    </div>
    <p v-if="steps && !budget.fullCost" class="text-sm text-info-foreground">Choose the equipment series above to include level upgrade costs.</p>
    <dl v-else-if="steps" class="parade-goal-card space-y-2 rounded-2xl border border-border px-4 py-3 text-sm">
      <div v-if="active" class="flex flex-wrap items-baseline justify-between gap-x-3">
        <dt>Average roll costs per hit</dt>
        <dd>{{ formatMaterialCost(odds.materials.perTarget[odds.tradeability]) }}</dd>
      </div>
      <div class="flex flex-wrap items-baseline justify-between gap-x-3" :class="{ 'font-semibold': !active }">
        <dt>{{ variable ? 'Average upgrades on the kept copy' : 'Upgrades on one copy' }}</dt>
        <dd>{{ formatMaterialCost(budget.expectedCost) }}</dd>
      </div>
      <div v-if="active" class="flex flex-wrap items-baseline justify-between gap-x-3 border-t pt-2 font-bold">
        <dt>Average total</dt>
        <dd class="text-balance text-base">{{ formatMaterialCost(budget.totalCost) }}</dd>
      </div>
    </dl>
    <p v-if="steps && budget.fullCost" class="text-[13px] text-muted-foreground">
      <template v-if="variable">Only upgrade lines used to hit the target. </template>
      {{ active ? 'Excludes replacement copies and raising the enchant limit.' : 'Excludes raising the enchant limit.' }}
    </p>
    <Collapsible :key="String(active)" :default-open="!active">
      <CollapsibleTrigger class="group flex min-h-9 w-full items-center gap-2 rounded-lg text-sm font-semibold text-info-foreground hover:text-primary">
        Line values at Lv.{{ final }}
        <ChevronDownIcon class="ml-auto size-4 group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent class="divide-y divide-border/60 text-sm">
        <div :class="columns" class="hidden pb-2 text-[13px] text-muted-foreground @min-[39rem]/quality:grid" aria-hidden="true">
          <span>Line</span><span class="text-right">Current</span><span class="text-right">Lv.{{ final }}</span>
          <span class="text-right">Upgrade cost</span>
        </div>
        <div v-for="line in lines" :key="line.index" :class="columns" class="py-2">
          <div class="col-span-2 min-w-0 font-medium @min-[39rem]/quality:col-span-1">{{ line.stat }}</div>
          <div class="@min-[39rem]/quality:text-right">
            <template v-if="line.status === 'upgrade'">
              <span class="mr-1 text-[13px] text-muted-foreground">Lv.{{ line.level }}</span>
              {{ formatStatValue(Number(statInput[line.index]), line.stat) }}
              <span :class="getMaxRollPercentClass(results.individual[line.index]?.percent)">[{{ results.individual[line.index]?.percent }}%]</span>
            </template>
            <span v-else class="text-muted-foreground">Pending</span>
          </div>
          <div class="text-right">
            <span class="mr-1 text-[13px] text-muted-foreground @min-[39rem]/quality:sr-only">Lv.{{ final }}</span>
            <template v-if="line.status === 'upgrade'">
              <strong>{{ formatStatValue(line.projectedValue, line.stat) }}</strong>
              <span class="ml-1" :class="getMaxRollPercentClass(line.displayRollPercent)">[{{ line.displayRollPercent }}%]</span>
            </template>
            <span v-else>{{ line.range }}</span>
          </div>
          <div class="col-span-2 text-[13px] text-muted-foreground @min-[39rem]/quality:col-span-1 @min-[39rem]/quality:text-right">
            {{ !line.steps ? 'Max level' : line.cost ? formatMaterialCost(line.cost) : '+' + line.steps + (line.steps === 1 ? ' level' : ' levels') }}
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  </section>
</template>
