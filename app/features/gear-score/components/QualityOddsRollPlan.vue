<script setup>
import { ChevronDownIcon, ListOrderedIcon, SparklesIcon } from '@lucide/vue'
import { computed, nextTick, ref, watch } from 'vue'
import { getBaseEnchantLevel } from '@/utils/gear.js'
import { getBaseRollRange } from '../score-calculation.js'
import { formatProbability, formatRange } from '../helpers.js'
import { formatMaterialCost } from '../quality-format.js'
import { tradeabilityLabels } from '../data.js'

const props = defineProps({
  lines: { type: Array, required: true },
  active: Boolean,
})
const {
  gearType, currentItem, qualityContext, setQualitySeeded,
  currentOddsEnchantMethodOptions: methods, setQualityLineEnchantMethod,
  movePendingQualityOddsLine, optimizeQualityOddsOrder,
} = useGearScoreCalculatorContext()
const message = ref('')
const rows = computed(() => props.lines.map(line => {
  const context = qualityContext.value
  const info = currentItem.value?.Stats[line.stat]
  const range = info ? getBaseRollRange(info, line.stat, context) : []
  return {
    ...line,
    baseRange: formatRange(range[0], range[1], line.stat).replace(' ~ ', '–'),
    canSeed: !!info?.BaseRolls?.[context?.optionType]?.seeded,
    seeded: context?.seededStats?.includes(line.stat),
  }
}))
watch(() => props.lines, () => { message.value = '' })
async function optimize() {
  const { changed, beforeChance, afterChance } = optimizeQualityOddsOrder()
  await nextTick()
  const before = formatProbability(beforeChance)
  const after = formatProbability(afterChance)
  if (!changed) message.value = 'This order already gives the best chance for these methods.'
  else if (before === after) message.value = 'The chance improved slightly and still rounds to ' + after + '.'
  else message.value = 'Improved from ' + before + ' to ' + after + ' per copy.'
}
</script>

<template>
  <div v-if="lines.length === 1" class="flex flex-wrap items-center justify-between gap-2 text-sm">
    <span>Lv.{{ getBaseEnchantLevel(gearType) }} roll range <strong class="ml-1">{{ rows[0].baseRange }}</strong></span>
    <ToggleGroup
      v-if="rows[0].canSeed" aria-label="Starting line" type="single" :spacing="1" class="lab-switch"
      :model-value="rows[0].seeded ? 'seeded' : 'added'"
      @update:model-value="$event && setQualitySeeded(rows[0].stat, $event === 'seeded')"
    >
      <ToggleGroupItem value="added" size="sm">New line</ToggleGroupItem>
      <ToggleGroupItem value="seeded" size="sm">Untouched Lv.1</ToggleGroupItem>
    </ToggleGroup>
    <span v-else-if="!qualityContext" class="text-[13px] text-muted-foreground">Choose a series for its exact range.</span>
  </div>
  <Collapsible v-else :default-open="!active" class="roll-order rounded-2xl border border-border bg-card">
    <CollapsibleTrigger class="group flex w-full items-center gap-2 rounded-2xl px-3 py-3 text-left text-sm font-extrabold hover:bg-muted/40">
      <ListOrderedIcon class="size-5 shrink-0 text-primary" />
      Roll order & methods
      <span class="ml-auto text-right text-[13px] text-muted-foreground">
        {{ lines.length }} lines
      </span>
      <ChevronDownIcon class="size-4 shrink-0 group-data-[state=open]:rotate-180" />
    </CollapsibleTrigger>
    <CollapsibleContent class="px-3 pb-3 text-sm">
      <div v-if="active" class="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary p-2.5">
        <p class="text-[13px] text-secondary-foreground" role="status">{{ message || 'Find the order with the best chance per copy.' }}</p>
        <Button type="button" size="sm" @click="optimize"><SparklesIcon data-icon="inline-start" />Optimize order</Button>
      </div>
      <ol class="divide-y">
        <li
          v-for="(line, i) in rows" :key="line.index"
          class="flex flex-wrap items-center gap-x-3 gap-y-2.5 py-3 first:pt-1 last:pb-0"
        >
          <Select
            :model-value="String(i + 1)"
            @update:model-value="movePendingQualityOddsLine(line.index, Number($event) - i - 1)"
          >
            <SelectTrigger size="sm" class="position shrink-0" :aria-label="'Position for ' + line.stat"><SelectValue /></SelectTrigger>
            <SelectContent position="popper">
              <SelectGroup>
                <SelectItem v-for="n in lines.length" :key="n" :value="String(n)">{{ n }}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <div class="min-w-32 flex-1">
            <p class="font-extrabold">{{ line.stat }}</p>
            <p class="text-[13px] text-muted-foreground">Lv.{{ getBaseEnchantLevel(gearType) }} · {{ line.baseRange }}</p>
          </div>
          <Select v-if="line.canSeed" :model-value="line.seeded ? 'seeded' : 'added'" @update:model-value="setQualitySeeded(line.stat, $event === 'seeded')">
            <SelectTrigger size="sm" class="origin" :aria-label="'Starting line for ' + line.stat"><SelectValue /></SelectTrigger>
            <SelectContent position="popper">
              <SelectGroup>
                <SelectItem value="added">New line</SelectItem>
                <SelectItem value="seeded">Untouched Lv.1</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select v-if="methods.length > 1" :model-value="line.enchantMethod" @update:model-value="setQualityLineEnchantMethod(line.index, $event)">
            <SelectTrigger size="sm" class="method" :aria-label="'Method for ' + line.stat"><SelectValue /></SelectTrigger>
            <SelectContent position="popper">
              <SelectGroup>
                <SelectItem v-for="option in methods" :key="option.value" :value="option.value">{{ option.label }}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <div v-if="active" class="flex w-full flex-col gap-1 text-[13px] text-muted-foreground">
            <div class="roll-chances">
              <span>Reach roll <strong class="text-foreground">{{ line.attemptChanceText }}</strong></span>
              <span>Hit on this roll <strong class="text-foreground">{{ line.finishChanceText }}</strong></span>
              <span>Hit by this roll <strong class="text-foreground">{{ line.targetChanceAfterText }}</strong></span>
            </div>
            <div v-if="methods.length > 1" class="flex flex-wrap gap-x-3">
              <span v-for="(cost, key) in line.costsByTradeability" :key="key">
                {{ qualityContext ? '' : tradeabilityLabels[key] }} {{ formatMaterialCost(cost) }} per attempt
              </span>
            </div>
          </div>
        </li>
      </ol>
      <p v-if="!qualityContext || rows.some(row => row.canSeed)" class="mt-2 text-[13px] text-muted-foreground">
        {{ qualityContext ? 'Use Untouched Lv.1 for an option already on the item before its first enchant.' : 'Choose a series to distinguish newly added lines from untouched Lv.1 lines.' }}
      </p>
    </CollapsibleContent>
  </Collapsible>
</template>

<style scoped>
.roll-order :deep([data-slot=select-trigger]) {
  border: 1px solid var(--border);
  border-radius: .75rem;
  min-height: 2.25rem;
  padding-inline: .625rem;
  font-weight: 720;
}
.position { width: 3.5rem; background: var(--info-surface); color: var(--info-foreground) }
.origin { width: 10.2rem }
.method { width: 6.4rem }
.roll-chances {
  display: flex;
  gap: .25rem 1.6rem;
  flex-wrap: wrap;
}
@container quality (width < 33rem) {
  .roll-order li { column-gap: .45rem }
  .origin { flex: 1.6 0 53% }
  .method { flex: 1 0 38% }
  .roll-chances { display: grid; grid-template-columns: repeat(3, 1fr); column-gap: .25rem }
  .roll-chances span {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
}
</style>
