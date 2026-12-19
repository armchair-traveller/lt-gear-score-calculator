<script setup>
import {
  CheckCircle2Icon, ChevronDownIcon, CoinsIcon, HammerIcon, InfoIcon, LayersIcon,
  SparklesIcon, TargetIcon, TriangleAlertIcon,
} from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { getBaseEnchantLevel } from '@/utils/gear.js'
import { getQualityTargetPresetValues, tradeabilityLabels } from '../data.js'
import { getTooltipIconStyle } from '../gear-image-icons.js'
import { formatStatValue } from '../helpers.js'
import { getIncompatibleOddsStats, getQualityUpgradeBudget, isValidRollValue } from '../score-calculation.js'
import QualityOddsMethods from './QualityOddsMethods.vue'
import QualityOddsRollPlan from './QualityOddsRollPlan.vue'
import QualityOddsCopies from './QualityOddsCopies.vue'
import QualityOddsUpgrades from './QualityOddsUpgrades.vue'

const {
  gearType, currentItem, pieceType, selectedImage, results, statInput, statType, lineEnchantLevels,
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
const seriesField = ref(null)
const seriesOpen = ref(false)
function chooseSeries() {
  seriesField.value?.scrollIntoView({ block: 'nearest' })
  seriesOpen.value = true
}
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
  return isInputOverMax(index) || !isValidRollValue(stat, statInput.value[index])
}))
const budget = computed(() => getQualityUpgradeBudget({
  gearType: gearType.value, optionType: qualityContext.value?.optionType, odds: odds.value,
  inputEnchantLevel: getInputEnchantLevelNumber(), lineEnchantLevels: lineEnchantLevels.value,
}))
const active = computed(() => odds.value.targetState === 'active')
const currentTab = ref('methods')
const canTryCopies = computed(() => active.value && odds.value.totalChance < 1)
watch(canTryCopies, available => {
  if (!available && currentTab.value === 'copies') currentTab.value = 'methods'
})
const secured = computed(() => odds.value.targetState === 'secured')
const pending = computed(() => odds.value.lines.filter(line => line.status === 'new'))
const lastRoll = computed(() => pending.value.length === 1 ? pending.value[0] : null)
const maximum = computed(() => {
  const rounded = odds.value.plannedQualityMax.toFixed(2) + '%'
  return !odds.value.isTargetReachable && rounded === odds.value.targetQualityText ? '<' + rounded : rounded
})
// Targets accept hundredths. Never round the suggestion above the attainable ceiling.
const reachableTarget = computed(() => Math.min(100, Math.floor(odds.value.plannedQualityMax * 100 + 1e-9) / 100))
const projection = computed(() => {
  if (active.value) return odds.value.totalChanceText
  if (secured.value) return odds.value.qualityText === '—' ? '0.00%' : odds.value.qualityText
  return maximum.value
})
const outcomes = computed(() => [
  { label: 'Hit target', chance: odds.value.totalChance, value: odds.value.totalChanceText, color: 'bg-success' },
  { label: 'Kept below target', chance: odds.value.survivedMissChance, value: odds.value.survivedMissChanceText, color: 'bg-warning' },
  { label: 'Destroyed', chance: odds.value.destroyedChance, value: odds.value.destroyedChanceText, color: 'bg-destructive' },
])
</script>

<template>
  <div class="@container/quality motion-tabular flex min-w-0 flex-col gap-4">
    <FieldGroup class="odds-settings">
      <div ref="seriesField" class="flex min-w-0 items-center gap-3">
        <span class="odds-item" aria-hidden="true">
          <span v-if="icon" class="size-9" :style="icon" />
          <img v-else :src="selectedImage" alt="" class="size-10 object-contain">
        </span>
        <Field class="min-w-0 flex-1 gap-1">
          <span class="odds-label">{{ odds.rollItemName || 'Equipment series' }}</span>
          <Select
            v-if="series.length > 1" v-model:open="seriesOpen"
            :model-value="String(qualityContext?.optionType ?? 'all')"
            @update:model-value="setQualitySeries($event === 'all' ? null : Number($event))"
          >
            <SelectTrigger class="odds-control text-left whitespace-normal" aria-label="Equipment series">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start" class="max-w-[calc(100vw-2rem)]">
              <SelectGroup>
                <SelectItem value="all">Compare trade types</SelectItem>
                <SelectItem v-for="entry in series" :key="entry.id" :value="entry.id" :disabled="!!entry.conflicts.length">
                  {{ entry.label }}
                  <span v-if="entry.conflicts.length" class="text-xs">Unavailable for {{ entry.conflicts.join(', ') }}</span>
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <div v-else class="flex items-center gap-2 text-sm text-info-foreground">
            <CheckCircle2Icon class="size-4" />{{ series[0]?.label }}
          </div>
        </Field>
      </div>
      <Field class="target-field gap-1" :data-invalid="targetError || undefined">
        <Label class="odds-label" for="quality-target">
          <TargetIcon class="size-4 text-primary" /> Target at Lv.{{ finalLevel }}
        </Label>
        <div class="target-actions flex flex-wrap items-center gap-1.5">
          <InputGroup class="odds-control w-24">
            <InputGroupInput
              id="quality-target" v-model="targetDraft" inputmode="decimal"
              :aria-invalid="targetError" :aria-describedby="targetError ? 'quality-error' : undefined"
              @focus="$event.target.select()" @blur="saveTarget(targetDraft)"
              @keydown.enter.prevent="$event.target.blur()" @keydown.esc.prevent="restoreTarget()"
            />
            <InputGroupAddon align="inline-end"><InputGroupText>%</InputGroupText></InputGroupAddon>
          </InputGroup>
          <div class="target-presets flex flex-wrap gap-1.5">
            <Button
              v-for="preset in presets" :key="preset.label" size="sm" type="button"
              :variant="preset.value === qualityTargetPercent ? 'secondary' : 'outline'"
              class="odds-preset" :aria-pressed="preset.value === qualityTargetPercent"
              @click="saveTarget(preset.value)"
            >{{ preset.label }}</Button>
          </div>
        </div>
      </Field>
    </FieldGroup>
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
      <section class="forecast" aria-label="Quality projection">
        <div class="outlook">
          <div aria-live="polite" aria-atomic="true">
            <h3 class="flex items-center gap-1.5 text-sm font-extrabold">
              <SparklesIcon class="size-4" aria-hidden="true" />
              {{ active ? 'Chance per copy' : secured || !pending.length ? 'Quality at Lv.' + finalLevel : 'Best possible quality' }}
            </h3>
            <MotionValue as="div" :motion-key="projection" class="forecast-number">{{ projection }}</MotionValue>
          </div>
          <div v-if="active" class="flex flex-col gap-1">
            <h4 v-if="lastRoll">Lv.{{ baseLevel }} {{ lastRoll.stat }}</h4>
            <p v-if="lastRoll">
              <strong v-if="odds.totalChance === 1">Every roll reaches the target</strong>
              <template v-else>
                <strong>+{{ formatStatValue(lastRoll.requiredValue, lastRoll.stat) }} or higher</strong>
                <span v-if="lastRoll.requiredRollPercent"> · {{ lastRoll.requiredRollPercent }}% roll</span>
              </template>
            </p>
            <template v-else>
              <h4>{{ pending.length }} lines left to roll</h4>
              <p>First up · <strong>{{ pending[0].stat }}</strong> ({{ pending[0].enchantMethodLabel }})</p>
            </template>
            <div class="flex flex-wrap gap-x-4">
              <span v-if="odds.qualityText !== '—'">Current lines at Lv.{{ finalLevel }} <strong>{{ odds.qualityText }}</strong></span>
              <span>Best possible <strong>{{ maximum }}</strong></span>
            </div>
          </div>
          <div v-else-if="secured">
            <h4 class="flex items-center gap-2">
              <CheckCircle2Icon class="size-5" />{{ budget.entered.some(line => line.steps) ? 'On track after upgrades' : 'Target reached' }}
            </h4>
            <p>These lines cover your {{ odds.targetQualityText }} target at Lv.{{ finalLevel }}. No new rolls needed.</p>
          </div>
          <div v-else>
            <h4>Target out of reach</h4>
            <p v-if="pending.length">Even perfect rolls on these lines fall short of {{ odds.targetQualityText }}.</p>
            <p v-else>No damaging lines remain to roll. Final quality falls short of {{ odds.targetQualityText }}.</p>
            <Button v-if="reachableTarget > 0" type="button" size="sm" class="mt-2" @click="saveTarget(reachableTarget)">
              Set target to {{ reachableTarget }}%
            </Button>
          </div>
        </div>
        <div v-if="canTryCopies" class="outcomes">
          <div class="outcome-bar" aria-hidden="true">
            <span
              v-for="outcome in outcomes" :key="outcome.label" :class="outcome.color"
              class="motion-safe:transition-[width]" :style="{ width: (outcome.chance * 100) + '%' }"
            />
          </div>
          <ul class="flex flex-col gap-1.5 @min-[34rem]/quality:flex-row @min-[34rem]/quality:justify-between">
            <li v-for="outcome in outcomes" :key="outcome.label" class="flex items-center gap-1.5">
              <span class="size-2.5 rounded-full" :class="outcome.color" />
              {{ outcome.label }} <strong class="ml-auto">{{ outcome.value }}</strong>
            </li>
          </ul>
          <p class="text-[13px] text-muted-foreground">
            {{ odds.approximate ? 'Similar rolls are grouped.' : 'All roll values are weighted equally.' }}
            <template v-if="odds.destroyedChance > 0">Failure is modeled as item loss.</template>
          </p>
        </div>
      </section>

      <QualityOddsRollPlan
        v-if="pending.length && !secured" :key="pending.length === 1 ? 'single' : 'several'"
        :lines="pending" :active="active"
      />
      <Tabs v-if="active" v-model="currentTab" class="gap-4" :unmount-on-hide="false">
        <TabsList aria-label="Enchant planning" class="tool-tabs odds-tabs">
          <TabsTrigger value="methods"><HammerIcon /> Methods</TabsTrigger>
          <TabsTrigger v-if="canTryCopies" value="copies"><LayersIcon /> Copies</TabsTrigger>
          <TabsTrigger value="budget"><CoinsIcon /> Budget</TabsTrigger>
        </TabsList>
        <TabsContent value="methods"><QualityOddsMethods :odds="odds" /></TabsContent>
        <TabsContent v-if="canTryCopies" value="copies"><QualityOddsCopies :odds="odds" /></TabsContent>
        <TabsContent value="budget">
          <QualityOddsUpgrades :budget="budget" :odds="odds" @choose-series="chooseSeries" />
        </TabsContent>
      </Tabs>
      <QualityOddsUpgrades v-else-if="budget.entered.length || budget.pending.length" :budget="budget" :odds="odds" @choose-series="chooseSeries" />

      <Collapsible class="border-t pt-3">
        <CollapsibleTrigger class="group flex min-h-9 w-full items-center gap-2 rounded-lg text-left text-sm font-semibold text-info-foreground hover:text-primary">
          <InfoIcon class="size-4" /> How the estimate works
          <ChevronDownIcon class="ml-auto size-4 group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent class="flex flex-col gap-2 pt-2 text-sm leading-relaxed text-muted-foreground">
          <p>Quality compares your damage rating at Lv.{{ finalLevel }} with the fully upgraded benchmark for this piece. The main score uses only occupied lines for upgrade gains. The odds calculation uses the full benchmark, even while lines are blank. The SSS preset uses its tier threshold. Your target is saved for this piece on this device.</p>
          <p>Each copy starts with the same entered values. The estimate treats failed enchants as item losses. Stop when the projected quality hits the target or when perfect remaining rolls would fall short. Non-damaging lines are skipped.</p>
          <p>Each possible value in a roll range is assumed equally likely. Actual frequencies may differ. {{ odds.approximate ? 'This plan groups nearby values to estimate the odds of several rolls.' : '' }}</p>
          <p v-if="!qualityContext">Comparing trade types uses the full category range. Choose a series for its exact ranges, methods and fees.</p>
          <p>Sealable items use tradable prices even if the current copy cannot be traded. Costs use Platinum Hammers and Ely. Buying copies, recreating their starting rolls and raising the equipment’s enchant limit are excluded.</p>
        </CollapsibleContent>
      </Collapsible>
    </template>
  </div>
</template>

<style scoped>
.odds-settings {
  display: grid;
  align-items: end;
  grid-template-columns: minmax(0, 1fr);
  gap: .85rem;
}
.odds-item {
  display: grid;
  place-items: center;
  flex: none;
  width: 3.5rem;
  aspect-ratio: 1;
  background: var(--parade-item-well-bg);
  border: 2px solid var(--outline);
  border-radius: 1.05rem;
  box-shadow: 0 2px var(--outline);
}
.odds-label {
  font-size: .875rem;
  font-weight: 820;
  color: var(--muted-foreground);
}
.odds-control {
  min-height: 2.5rem;
  height: auto;
  border-radius: .875rem;
  background: var(--card);
  font-weight: 750;
}
.odds-control:not(:focus-visible):not(:has([aria-invalid=true], :focus-visible)) { border-color: var(--border) }
.odds-control :deep(input) { font-size: 1rem }
.odds-preset {
  border-radius: .75rem;
  padding-inline: .55rem;
  font-weight: 800;
  min-height: 2.25rem;
}
.odds-preset[aria-pressed=true] { border-color: var(--primary) }

.forecast {
  border: 2px solid var(--outline);
  box-shadow: 0 3px var(--outline);
  border-radius: 1.25rem;
  background: var(--paper);
  overflow: hidden;
  margin: .1rem 0 .25rem;
  font-size: .875rem;
}
.outlook {
  display: grid;
  align-items: center;
  gap: .75rem 1.75rem;
  padding: 1rem 1.15rem;
  color: var(--ink);
  background:
    radial-gradient(color-mix(in srgb, white 32%, transparent) 1px, transparent 1.5px) 0 0 / 14px 14px,
    linear-gradient(105deg, color-mix(in srgb, var(--sunny), white 18%), color-mix(in srgb, var(--sunny), white 62%));
}
.outlook h4 { font: 600 1.18rem/1.25 var(--font-heading) }
.forecast-number {
  font: 600 clamp(2rem, 7cqi, 3.1rem)/1.05 var(--font-heading);
  letter-spacing: -.03em;
  margin-top: .25rem;
}
.outcomes {
  display: grid;
  gap: .5rem;
  padding: 1rem 1.15rem .8rem;
  font-size: .84rem;
  border-top: 1.5px solid var(--outline);
}
.outcome-bar {
  height: .875rem;
  display: flex;
  border-radius: 999px;
  border: 1.5px solid var(--outline);
  overflow: hidden;
}
.odds-tabs :deep([data-slot=tabs-trigger]) { padding-inline: .4rem; min-width: 0 }
@container quality (width >= 40rem) {
  .odds-settings { grid-template-columns: minmax(0, 1fr) auto; gap: 1.5rem }
}
@container quality (width >= 34rem) {
  .outlook { grid-template-columns: minmax(14rem, .8fr) 1.2fr; padding: 1.2rem 1.35rem }
  .outcomes { padding-inline: 1.35rem }
}
@container quality (width < 23rem) {
  .target-field:has(.odds-preset + .odds-preset) {
    display: grid;
    grid-template-columns: minmax(0,1fr) 6rem;
    gap: .5rem;
  }
  .target-actions:has(.odds-preset + .odds-preset) { display: contents }
  .target-presets { grid-column: 1 / -1 }
  .odds-tabs :deep(svg) { display: none }
  .outlook, .outcomes { padding: .75rem .9rem; gap: .5rem }
}
</style>
