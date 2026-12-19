<script setup>
import { CheckCircle2Icon, ChevronDownIcon, InfoIcon, TargetIcon, TriangleAlertIcon } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { getBaseEnchantLevel } from '@/utils/gear.js'
import { getQualityTargetPresetValues, tradeabilityLabels } from '../data.js'
import { getTooltipIconStyle } from '../gear-image-icons.js'
import { formatStatValue, getMaxRollPercentClass } from '../helpers.js'
import { getIncompatibleOddsStats, getQualityUpgradeBudget, getStatStep } from '../score-calculation.js'
import QualityOddsMethods from './QualityOddsMethods.vue'
import QualityOddsRollPlan from './QualityOddsRollPlan.vue'
import QualityOddsCopies from './QualityOddsCopies.vue'
import QualityOddsUpgrades from './QualityOddsUpgrades.vue'

const {
  gearType, currentItem, pieceType, results, statInput, statType, lineEnchantLevels,
  getInputEnchantLevelNumber, getProjectionEnchantLevel, isInputOverMax,
  qualityContext, qualitySeries, setQualitySeries,
  defaultQualityTargetPercent, qualityTargetPercent, setQualityTargetPercent,
} = useGearScoreCalculatorContext()

const odds = computed(() => results.value.qualityOdds)
const finalLevel = computed(() => getProjectionEnchantLevel())
const baseLevel = computed(() => getBaseEnchantLevel(gearType.value))
const series = computed(() => qualitySeries.value.map(({ optionType, profile }) => ({
  id: String(optionType),
  label: profile.series + ' · ' + tradeabilityLabels[profile.tradeability],
  conflicts: getIncompatibleOddsStats(currentItem.value, statType.value, optionType),
})))
const icon = computed(() => getTooltipIconStyle(odds.value.rollItemName))
const targetDraft = ref('')
const targetError = ref(false)
const presets = computed(() => [
  { label: 'SSS ' + defaultQualityTargetPercent.value + '%', value: defaultQualityTargetPercent.value },
  ...getQualityTargetPresetValues(gearType.value).map(value => ({ label: value + '%', value })),
])
function restoreTarget() {
  targetDraft.value = String(qualityTargetPercent.value)
  targetError.value = false
}
watch([qualityTargetPercent, gearType, pieceType], restoreTarget, { immediate: true })
function saveTarget(value) {
  const raw = String(value).trim().replace(',', '.')
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) || !setQualityTargetPercent(raw)) {
    targetError.value = true
    return
  }
  restoreTarget()
}

const invalidStats = computed(() => statType.value.filter((stat, index) => {
  if (!currentItem.value?.Stats[stat]?.DI) return false
  const value = Number(statInput.value[index] ?? 0)
  const units = value / getStatStep(stat)
  return isInputOverMax(index) || !Number.isFinite(value) || value < 0 || Math.abs(units - Math.round(units)) > 1e-7
}))
const budget = computed(() => getQualityUpgradeBudget({
  gearType: gearType.value, optionType: qualityContext.value?.optionType, odds: odds.value,
  inputEnchantLevel: getInputEnchantLevelNumber(), lineEnchantLevels: lineEnchantLevels.value,
}))
const active = computed(() => odds.value.targetState === 'active')
const secured = computed(() => odds.value.targetState === 'secured')
const pending = computed(() => odds.value.lines.filter(line => line.status === 'new'))
const lastRoll = computed(() => pending.value.length === 1 ? pending.value[0] : null)
const maximum = computed(() => {
  const rounded = odds.value.plannedQualityMax.toFixed(2) + '%'
  return !odds.value.isTargetReachable && rounded === odds.value.targetQualityText ? '<' + rounded : rounded
})
const reachableTarget = computed(() => Math.min(100, Math.floor(odds.value.plannedQualityMax + 1e-9)))
const outcomes = computed(() => [
  { label: 'Hit target', chance: odds.value.totalChance, value: odds.value.totalChanceText, color: 'bg-success' },
  { label: 'Kept below target', chance: odds.value.survivedMissChance, value: odds.value.survivedMissChanceText, color: 'bg-warning' },
  { label: 'Destroyed', chance: odds.value.destroyedChance, value: odds.value.destroyedChanceText, color: 'bg-destructive' },
])
</script>

<template>
  <div class="@container/quality motion-tabular min-w-0 space-y-5">
    <div class="grid items-end gap-3 @min-[40rem]/quality:grid-cols-[minmax(14rem,1fr)_auto] @min-[40rem]/quality:gap-6">
      <div class="min-w-0 space-y-1.5">
        <div class="flex min-w-0 items-center gap-2 text-sm font-semibold">
          <span v-if="icon" class="size-6 shrink-0" :style="icon" aria-hidden="true" />
          <span class="min-w-0 break-words">{{ odds.rollItemName || 'Equipment series' }}</span>
        </div>
        <Select
          v-if="series.length > 1"
          :model-value="String(qualityContext?.optionType ?? 'all')"
          @update:model-value="setQualitySeries($event === 'all' ? null : Number($event))"
        >
          <SelectTrigger class="w-full border-border bg-card whitespace-normal data-[size=default]:h-auto min-h-9 text-left" aria-label="Equipment series">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="start" class="max-w-[calc(100vw-2rem)]">
            <SelectItem value="all">Compare trade types</SelectItem>
            <SelectItem v-for="entry in series" :key="entry.id" :value="entry.id" :disabled="!!entry.conflicts.length">
              {{ entry.label }}
              <span v-if="entry.conflicts.length" class="text-xs">Unavailable for {{ entry.conflicts.join(', ') }}</span>
            </SelectItem>
          </SelectContent>
        </Select>
        <div v-else class="flex min-h-9 items-center gap-2 text-sm text-info-foreground">
          <CheckCircle2Icon class="size-4" />{{ series[0]?.label }}
        </div>
      </div>

      <div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 @min-[40rem]/quality:block @min-[40rem]/quality:space-y-1.5">
        <label class="flex items-center gap-1.5 text-sm font-semibold" for="quality-target">
          <TargetIcon class="size-4 text-primary" /> Target at Lv.{{ finalLevel }}
        </label>
        <div class="contents @min-[40rem]/quality:flex @min-[40rem]/quality:items-center @min-[40rem]/quality:gap-1.5">
          <InputGroup class="w-26 border-border bg-card">
            <InputGroupInput
              id="quality-target" v-model="targetDraft" inputmode="decimal" class="text-base font-semibold"
              :aria-invalid="targetError" :aria-describedby="targetError ? 'quality-error' : undefined"
              @focus="$event.target.select()" @blur="saveTarget(targetDraft)"
              @keydown.enter.prevent="$event.target.blur()" @keydown.esc.prevent="restoreTarget()"
            />
            <InputGroupAddon align="inline-end"><InputGroupText>%</InputGroupText></InputGroupAddon>
          </InputGroup>
          <div class="flex flex-wrap items-center gap-1">
            <Button
              v-for="preset in presets" :key="preset.label" size="sm" type="button"
              :variant="preset.value === qualityTargetPercent ? 'secondary' : 'ghost'"
              class="px-2" :aria-pressed="preset.value === qualityTargetPercent"
              @click="saveTarget(preset.value)"
            >{{ preset.label }}</Button>
          </div>
        </div>
      </div>
    </div>
    <p v-if="targetError" id="quality-error" role="alert" class="text-sm text-destructive">
      Enter 0 to 100%. The plan still uses {{ odds.targetQualityText }}.
    </p>

    <div v-if="invalidStats.length || odds.incompatibleStats.length" role="alert" class="flex items-start gap-3 rounded-2xl border border-warning-border bg-warning-surface p-4 text-sm text-warning-foreground">
      <TriangleAlertIcon class="size-5 shrink-0" />
      <p v-if="invalidStats.length">
        Check the values and enchant levels for {{ invalidStats.join(', ') }}. Leave unrolled lines blank.
      </p>
      <p v-else>This series cannot roll {{ odds.incompatibleStats.join(', ') }}. Choose another series or change the selected lines.</p>
    </div>
    <template v-else>
      <section class="parade-material-hero space-y-4 rounded-2xl border border-info-border p-4 @min-[36rem]/quality:p-5" aria-label="Quality projection">
        <div class="grid items-center gap-x-6 gap-y-3 @min-[34rem]/quality:grid-cols-[minmax(12rem,0.85fr)_1.4fr]">
          <div aria-live="polite" aria-atomic="true" class="min-w-0">
            <h3 class="text-sm font-semibold text-info-foreground">
              {{ active ? (odds.approximate ? 'Estimated chance per copy' : 'Chance per copy') : secured || !pending.length ? 'Quality at Lv.' + finalLevel : 'Best possible quality' }}
            </h3>
            <MotionValue
              as="div" :motion-key="active ? odds.totalChanceText : maximum"
              class="mt-1 text-[clamp(2rem,7cqi,3rem)] leading-none font-bold tracking-[-0.055em]"
              :class="{ '!text-3xl': active && odds.totalChanceText.length > 7 }"
            >
              {{ active ? odds.totalChanceText : secured ? (odds.qualityText === '—' ? '0.00%' : odds.qualityText) : maximum }}
            </MotionValue>
          </div>
          <div v-if="active" class="min-w-0 space-y-1 text-sm">
            <p v-if="lastRoll" class="font-semibold">
              Lv.{{ baseLevel }} {{ lastRoll.stat }}
            </p>
            <p v-if="lastRoll" class="flex flex-wrap items-baseline gap-x-2">
              <strong v-if="odds.totalChance === 1" class="text-lg tracking-tight">Every roll reaches the target</strong>
              <strong v-else class="text-xl tracking-tight">+{{ formatStatValue(lastRoll.requiredValue, lastRoll.stat) }} or higher</strong>
              <span v-if="odds.totalChance < 1" class="font-semibold" :class="getMaxRollPercentClass(lastRoll.requiredRollPercent)" title="Roll percentage shown for the minimum value">[{{ lastRoll.requiredRollPercent }}%]</span>
            </p>
            <p v-else class="text-base font-semibold">{{ pending.length }} lines left to roll</p>
            <div class="flex flex-wrap gap-x-4 gap-y-1">
              <span v-if="odds.qualityText !== '—'">Existing lines at Lv.{{ finalLevel }} <strong>{{ odds.qualityText }}</strong></span>
              <span>Best possible <strong>{{ maximum }}</strong></span>
            </div>
          </div>
          <div v-else-if="secured" class="space-y-1 text-sm">
            <h4 class="flex items-center gap-2 text-base font-bold text-success-foreground">
              <CheckCircle2Icon class="size-5" />{{ budget.entered.some(line => line.steps) ? 'On track after upgrades' : 'Target reached' }}
            </h4>
            <p>The entered lines cover your {{ odds.targetQualityText }} target at Lv.{{ finalLevel }}. No new rolls needed.</p>
          </div>
          <div v-else class="space-y-1 text-sm">
            <h4 class="text-base font-bold">Target out of reach</h4>
            <p v-if="pending.length">Even perfect rolls on these lines fall short of {{ odds.targetQualityText }}.</p>
            <p v-else>No damaging lines remain to roll. Final quality falls short of {{ odds.targetQualityText }}.</p>
            <Button v-if="reachableTarget > 0" type="button" size="sm" variant="outline" class="mt-1 bg-card" @click="saveTarget(reachableTarget)">
              Set target to {{ reachableTarget }}%
            </Button>
          </div>
        </div>
        <div v-if="active && odds.totalChance < 1" class="space-y-2">
          <div class="flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <span
              v-for="outcome in outcomes" :key="outcome.label" :class="outcome.color"
              class="motion-safe:transition-[width]" :style="{ width: (outcome.chance * 100) + '%' }"
            />
          </div>
          <ul class="flex flex-col gap-x-6 gap-y-1 text-[13px] @min-[32rem]/quality:flex-row @min-[32rem]/quality:justify-between">
            <li v-for="outcome in outcomes" :key="outcome.label" class="flex items-center gap-1.5">
              <span class="size-2 rounded-full" :class="outcome.color" />{{ outcome.label }}
              <strong class="ml-auto">{{ outcome.value }}</strong>
            </li>
          </ul>
        </div>
      </section>

      <QualityOddsRollPlan
        v-if="pending.length && !secured" :key="pending.length === 1 ? 'single' : 'several'"
        :lines="pending" :active="active"
      />
      <QualityOddsMethods v-if="active" :odds="odds" />
      <QualityOddsCopies v-if="active && odds.totalChance < 1" :odds="odds" />
      <QualityOddsUpgrades v-if="budget.entered.length || budget.pending.length" :budget="budget" :odds="odds" />

      <Collapsible class="border-t pt-3">
        <CollapsibleTrigger class="group flex min-h-9 w-full items-center gap-2 rounded-lg text-left text-sm font-semibold text-info-foreground hover:text-primary">
          <InfoIcon class="size-4" /> How the estimate works
          <ChevronDownIcon class="ml-auto size-4 group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent class="space-y-2 pt-2 text-sm leading-relaxed text-muted-foreground">
          <p>Quality compares your damage rating at Lv.{{ finalLevel }} with the fully upgraded benchmark for this piece. The main score uses only occupied lines for upgrade gains. The odds calculation uses the full benchmark, even while lines are blank. The SSS preset uses its tier threshold. Your target is saved for this piece on this device.</p>
          <p>Each copy starts with the same entered values. A failed enchant destroys it. Stop when the projected quality hits the target or when perfect remaining rolls would fall short. Non-damaging lines are skipped.</p>
          <p>Each possible value in a roll range is assumed equally likely. Actual frequencies may differ. {{ odds.approximate ? 'This plan groups nearby values to estimate the odds of several rolls.' : '' }}</p>
          <p v-if="!qualityContext">Comparing trade types uses the full category range. Choose a series for its exact ranges, methods and fees.</p>
          <p>Sealable items use tradable prices even if the current copy cannot be traded. Costs use Platinum Hammers and Ely. Buying copies, recreating their starting rolls and raising the equipment’s enchant limit are excluded.</p>
        </CollapsibleContent>
      </Collapsible>
    </template>
  </div>
</template>
