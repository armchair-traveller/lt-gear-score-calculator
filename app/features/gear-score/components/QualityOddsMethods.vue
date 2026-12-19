<script setup>
import { CircleCheckIcon, CircleIcon } from '@lucide/vue'
import { computed, ref } from 'vue'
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
const costPeriod = ref('perStart')
const costLabel = computed(() => costPeriod.value === 'perStart' ? 'Avg. cost per copy' : 'Avg. cost per hit')
</script>

<template>
  <section class="flex flex-col gap-2.5" aria-labelledby="quality-methods">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 id="quality-methods" class="method-heading">
        {{ comparisons.length > 1 ? 'Compare methods' : 'Enchant method' }}
      </h3>
      <div class="flex items-center gap-2">
        <span id="cost-view" class="text-sm font-bold text-muted-foreground">Roll costs</span>
        <ToggleGroup
          type="single" class="lab-switch" :spacing="1" aria-labelledby="cost-view"
          :model-value="costPeriod" @update:model-value="value => value && (costPeriod = value)"
        >
          <ToggleGroupItem value="perStart">Per copy</ToggleGroupItem>
          <ToggleGroupItem value="perTarget">Per hit</ToggleGroupItem>
        </ToggleGroup>
      </div>
    </div>
    <div class="method-grid hidden text-[13px] font-bold text-muted-foreground @min-[38rem]/quality:grid" aria-hidden="true">
      <span>Enchant success</span><span class="text-right">Hit target</span><span class="text-right">Copies / hit</span>
      <span class="text-right">{{ costLabel }}</span>
    </div>
    <div role="group" aria-label="Method for all remaining rolls" class="flex flex-col gap-2">
      <component
        :is="comparisons.length === 1 || row.method === 'mixed' ? 'div' : 'button'"
        v-for="row in comparisons" :key="row.method"
        :type="comparisons.length > 1 && row.method !== 'mixed' ? 'button' : undefined"
        :aria-pressed="comparisons.length > 1 && row.method !== 'mixed' ? row.method === selected?.value : undefined"
        :data-selected="row.method === (selected?.value ?? 'mixed')"
        class="method-grid method-row grid w-full text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        @click="row.method !== 'mixed' && comparisons.length > 1 && setAllQualityLineEnchantMethods(row.method)"
      >
        <span class="flex flex-wrap items-center gap-x-1.5">
          <template v-if="comparisons.length > 1">
            <CircleCheckIcon v-if="row.method === (selected?.value ?? 'mixed')" class="size-4 text-primary" aria-hidden="true" />
            <CircleIcon v-else class="size-4 text-muted-foreground" aria-hidden="true" />
          </template>
          <strong>{{ row.label }}</strong>
          <span v-if="row.rate" class="text-[13px] text-muted-foreground">
            {{ row.rate }}<span class="sr-only"> enchant success</span>
          </span>
        </span>
        <strong class="text-right">{{ row.totalChanceText }}<span class="@min-[38rem]/quality:sr-only"> hit</span></strong>
        <span class="col-span-2 flex justify-between gap-x-2 text-right @min-[38rem]/quality:col-span-1 @min-[38rem]/quality:block">
          <span class="text-[13px] text-muted-foreground @min-[38rem]/quality:sr-only">Avg. copies per hit</span>{{ formatCount(row.expectedStarts) }}
        </span>
        <span class="col-span-2 flex flex-wrap justify-between gap-x-2 @min-[38rem]/quality:col-span-1 @min-[38rem]/quality:block @min-[38rem]/quality:text-right">
          <span class="text-[13px] text-muted-foreground @min-[38rem]/quality:sr-only">{{ costLabel }}</span>
          <span
            v-for="(cost, key) in row.materials[costPeriod]" :key="key"
            class="flex flex-wrap justify-between gap-x-2 @min-[38rem]/quality:justify-end"
            :class="{ 'w-full': !odds.tradeability }"
          >
            <span v-if="!odds.tradeability" class="text-[13px] text-muted-foreground">{{ tradeabilityLabels[key] }}</span>
            <span class="font-bold">{{ formatMaterialCost(cost) }}</span>
          </span>
        </span>
      </component>
    </div>
    <div v-if="selected" class="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted-foreground">
      <span class="font-bold text-foreground">{{ selected.label }} per attempt</span>
      <span v-for="(cost, key) in selected.costsByTradeability" :key="key">
        {{ odds.tradeability ? '' : tradeabilityLabels[key] }} {{ formatMaterialCost(cost) }}
      </span>
    </div>
    <p v-else class="text-sm text-muted-foreground">Using different methods by line. Pick one above to replace them all.</p>
    <p class="text-[13px] text-muted-foreground">
      <template v-if="selected && comparisons.length > 1">Picking a method changes all remaining rolls. </template>
      <template v-if="costPeriod === 'perStart'">Stop when you hit the target, an enchant fails or the target falls out of reach.</template>
      <template v-else>Costs include rolls on copies that miss before your first hit.</template>
    </p>
  </section>
</template>

<style scoped>
.method-heading { font: 600 1.24rem/1.2 var(--font-heading) }
.method-grid {
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: .2rem .5rem;
  padding-inline: .85rem;
}
.method-row {
  padding-block: .625rem;
  background: var(--card);
  border: 1.5px solid var(--border);
  border-radius: .95rem;
}
button.method-row:hover { border-color: var(--primary) }
.method-row[data-selected=true] {
  background: var(--secondary);
  border-color: var(--outline);
  box-shadow: inset 0 0 0 .5px var(--outline), 0 2px var(--outline);
}
@container quality (width >= 38rem) {
  .method-grid { grid-template-columns: 1.4fr .85fr .85fr 2.6fr }
}
</style>
