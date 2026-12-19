<script setup>
import { CircleCheckIcon, CircleIcon } from '@lucide/vue'
import { computed } from 'vue'
import { getQualityMethodComparisons } from '../score-calculation.js'
import { tradeabilityLabels } from '../data.js'
import { formatCount, formatMaterialCost } from '../quality-format.js'

const props = defineProps({ odds: { type: Object, required: true } })
const { setAllQualityLineEnchantMethods } = useGearScoreCalculatorContext()
const selected = computed(() => {
  const methods = new Set(props.odds.lines.filter(line => line.status === 'new').map(line => line.enchantMethod))
  return methods.size === 1 ? props.odds.methods.find(method => methods.has(method.value)) : null
})
const comparisons = computed(() => {
  const options = getQualityMethodComparisons(props.odds).map((row, index) => ({
    ...row, rate: props.odds.methods[index].successRate * 100 + '%',
  }))
  if (!selected.value) options.unshift({ ...props.odds, method: 'mixed', label: 'Mixed' })
  return options
})
const columns = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3 @min-[38rem]/quality:grid-cols-[1.2fr_0.8fr_0.8fr_2.5fr]'
</script>

<template>
  <section class="space-y-2" aria-labelledby="quality-methods">
    <div class="flex flex-wrap items-center justify-between gap-1">
      <h3 id="quality-methods" class="font-bold">{{ comparisons.length > 1 ? 'Compare methods' : 'Enchant method' }}</h3>
      <span class="text-[13px] text-muted-foreground">
        {{ comparisons.length === 1 ? 'Only method for this series' : 'Applies to all remaining rolls' }}
      </span>
    </div>
    <div :class="columns" class="hidden text-[13px] text-muted-foreground @min-[38rem]/quality:grid" aria-hidden="true">
      <span>Method · success</span><span class="text-right">Hit target</span><span class="text-right">Avg. copies</span>
      <span class="text-right">Avg. roll costs per hit</span>
    </div>
    <div role="group" aria-label="Method for all rolls" class="space-y-1.5">
      <component
        :is="comparisons.length === 1 || row.method === 'mixed' ? 'div' : 'button'"
        v-for="row in comparisons" :key="row.method"
        :type="comparisons.length > 1 && row.method !== 'mixed' ? 'button' : undefined"
        :aria-pressed="comparisons.length > 1 && row.method !== 'mixed' ? row.method === selected?.value : undefined"
        :class="[columns, row.method === (selected?.value ?? 'mixed')
          ? 'border-primary/60 bg-info-surface'
          : 'border-border/70 hover:border-primary/50 hover:bg-muted/50']"
        class="w-full rounded-xl border py-2.5 text-left text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        @click="row.method !== 'mixed' && comparisons.length > 1 && setAllQualityLineEnchantMethods(row.method)"
      >
        <span class="flex flex-wrap items-center gap-x-1.5">
          <template v-if="comparisons.length > 1">
            <CircleCheckIcon v-if="row.method === (selected?.value ?? 'mixed')" class="size-4 text-primary" aria-hidden="true" />
            <CircleIcon v-else class="size-4 text-muted-foreground/50" aria-hidden="true" />
          </template>
          <strong>{{ row.label }}</strong>
          <span v-if="row.rate" class="text-[13px] text-muted-foreground">
            {{ row.rate }}<span class="sr-only"> enchant success</span>
          </span>
        </span>
        <strong class="text-right">{{ row.totalChanceText }}<span class="@min-[38rem]/quality:sr-only"> hit</span></strong>
        <span class="col-span-2 text-left @min-[38rem]/quality:col-span-1 @min-[38rem]/quality:text-right">
          <span class="mr-1 text-[13px] text-muted-foreground @min-[38rem]/quality:sr-only">Avg. copies</span>{{ formatCount(row.expectedStarts) }}
        </span>
        <span class="col-span-2 @min-[38rem]/quality:col-span-1 @min-[38rem]/quality:text-right">
          <span class="mr-1 text-[13px] text-muted-foreground @min-[38rem]/quality:sr-only">Avg. roll costs per hit</span>
          <span v-for="(cost, key) in row.materials.perTarget" :key="key" :class="odds.tradeability ? 'inline-block' : 'block'">
            <span v-if="!odds.tradeability" class="mr-1.5 text-[13px] text-muted-foreground">{{ tradeabilityLabels[key] }}</span>
            <span class="font-medium">{{ formatMaterialCost(cost) }}</span>
          </span>
        </span>
      </component>
    </div>
    <div v-if="selected" class="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
      <span class="font-semibold text-foreground">{{ selected.label }} per attempt</span>
      <span v-for="(cost, key) in selected.costsByTradeability" :key="key">
        {{ odds.tradeability ? '' : tradeabilityLabels[key] }} {{ formatMaterialCost(cost) }}
      </span>
    </div>
    <p v-else class="text-[13px] text-muted-foreground">Using different methods by line. Pick one above to replace them all.</p>
  </section>
</template>
