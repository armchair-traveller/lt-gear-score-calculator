<script setup>
import { CheckIcon, ChevronUpIcon, CircleAlertIcon, EyeIcon, EyeOffIcon, ImagePlusIcon, ReplaceIcon, RotateCcwIcon } from '@lucide/vue'
import { computed, nextTick, ref, watch } from 'vue'
import { cn } from '@/lib/utils'
import { getGearCategories, getGearPieceNames } from '@/utils/gear.js'
import { tradeabilityLabels } from '../data.js'
import { getTooltipIconStyle } from '../gear-image-icons.js'
import { getTierClass } from '../helpers.js'
import { matchesEquipment } from '../screenshot/resolve.js'
import { createDraft, editLine, getReviewStats, reviewDraft, setLevel } from '../screenshot/review.js'

const props = defineProps({ tooltips: { type: Array, required: true }, busy: Boolean })
const emit = defineEmits(['apply', 'replace', 'add'])
const { gearType, pieceType, getItemImage } = useGearScoreCalculatorContext()
const hint = { gearType: gearType.value, pieceType: pieceType.value }
const panel = ref(null)
const selected = ref('0')
const drafts = ref([])
const reviews = []
const icons = []

// Each new screenshot can contain several items. Only initialize new cards,
// leaving edits on earlier ones intact until the dialog closes.
watch(() => props.tooltips, tooltips => {
  const firstNew = drafts.value.length
  for (const tooltip of tooltips.slice(firstNew)) {
    const index = drafts.value.length
    drafts.value.push(createDraft(tooltip, hint))
    icons.push(getTooltipIconStyle(tooltip.item?.name))
    reviews.push(computed(() => reviewDraft(drafts.value[index])))
  }
  selected.value = String(firstNew)
  if (firstNew) nextTick(() => {
    panel.value?.scrollTo(0, 0)
    panel.value?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  })
}, { immediate: true })

const review = computed(() => reviews[selected.value].value)
const draft = computed(() => drafts.value[selected.value])
const source = computed(() => props.tooltips[selected.value])
const gearCategories = computed(() => getGearCategories(source.value.item?.gearType))
const pieces = computed(() => getGearPieceNames(draft.value.gearType))
const stats = computed(() => getReviewStats(draft.value))
const previewWidth = computed(() => Math.max(...source.value.lines.map(({ row }) => row.right - row.left + 1)))
const original = computed(() => createDraft(source.value, hint))
const edited = computed(() => {
  const fields = ['gearType', 'pieceType', 'split', 'confirmed']
  const lineFields = ['stat', 'value', 'status', 'level', 'skipped']
  return fields.some(key => original.value[key] !== draft.value[key])
    || draft.value.lines.some((line, index) => lineFields.some(key => original.value.lines[index][key] !== line[key]))
})
const firstIssue = computed(() => review.value.rows.findIndex(row => row.issue))

function jumpToIssue() {
  const row = panel.value.querySelector('[data-invalid=true]')
  row?.scrollIntoView({ block: 'center' })
  row?.querySelector('[aria-invalid=true]:enabled, [data-confirm-equipment]')?.focus({ preventScroll: true })
}

function needsStat(index) {
  const { line, issue, other } = review.value.rows[index]
  return Boolean(issue) && (!line.stat || other || review.value.rows.slice(0, index)
    .some(row => !row.skipped && row.line.stat === line.stat))
}

function changeEquipment(category, piece) {
  const hint = { gearType: category, pieceType: piece || getGearPieceNames(category)[0] }
  const item = matchesEquipment(source.value.item, hint) ? source.value.item : null
  // Switching Direct/Hybrid/Summon changes weights only. Keep user corrections.
  if (item && draft.value.itemName === item.name) {
    draft.value.pieceType = hint.pieceType
  } else {
    drafts.value[selected.value] = { ...createDraft({ item, lines: source.value.lines }, hint), confirmed: true }
  }
}
</script>

<template>
  <div ref="panel" class="scan-review flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-1 sm:px-6" :inert="busy">
    <div class="flex items-center justify-between gap-2">
      <p class="text-sm font-bold text-muted-foreground" aria-live="polite">
        {{ tooltips.length === 1 ? '1 item found' : `${tooltips.length} items · Choose one` }}
      </p>
      <Button size="sm" variant="outline" @click="emit('add')">
        <ImagePlusIcon data-icon="inline-start" /> Add image
      </Button>
    </div>
    <ToggleGroup
      v-if="tooltips.length > 1"
      type="single"
      :model-value="selected"
      aria-label="Detected items"
      :spacing="2"
      class="scan-list w-full"
      @update:model-value="value => value && (selected = value)"
    >
      <ToggleGroupItem
        v-for="(tooltip, index) in tooltips"
        :key="index"
        :value="String(index)"
        class="scan-item"
      >
        <span class="scan-icon">
          <span v-if="icons[index]" class="size-8" aria-hidden="true" :style="icons[index]" />
          <img v-else :src="getItemImage(drafts[index].pieceType, drafts[index].gearType)" alt="" class="gear-sprite size-8">
          <CheckIcon v-if="selected === String(index)" aria-hidden="true" />
        </span>
        <span class="scan-label">
          {{ tooltip.item?.name || `Item ${index + 1}` }}
          <span class="scan-detail">
            <template v-if="drafts[index].tradeability === 'untradeable'">{{ tradeabilityLabels.untradeable }} · </template>
            <template v-if="reviews[index].value.summary">
              {{ reviews[index].value.summary.ratingText }} damage rating
            </template>
            <template v-else>{{ reviews[index].value.message || 'Needs review' }}</template>
          </span>
        </span>
        <span v-if="reviews[index].value.summary" class="scan-score">
          <span class="scan-detail">Score</span>{{ reviews[index].value.summary.scoreText }}
        </span>
        <CircleAlertIcon v-else-if="reviews[index].value.issue" aria-label="Needs review" />
      </ToggleGroupItem>
    </ToggleGroup>
    <div v-else class="scan-item">
      <span class="scan-icon">
        <span v-if="icons[selected]" class="size-8" aria-hidden="true" :style="icons[selected]" />
        <img v-else :src="getItemImage(draft.pieceType, draft.gearType)" alt="" class="gear-sprite size-8">
      </span>
      <div class="scan-label">
        {{ source.item?.name || 'Unknown item' }}
        <span v-if="draft.tradeability" class="scan-detail">
          {{ tradeabilityLabels[draft.tradeability] }} rates
        </span>
      </div>
      <span v-if="review.summary" class="scan-score">
        <span class="scan-detail">Damage rating</span>{{ review.summary.ratingText }}
      </span>
    </div>

    <FieldGroup :key="selected" class="gap-3">
      <Field class="gap-2" :data-invalid="!draft.confirmed">
        <div class="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-1.5 sm:grid-cols-[1.2fr_1fr_8rem] sm:gap-3">
          <Select :model-value="draft.gearType" @update:model-value="changeEquipment($event)">
            <SelectTrigger aria-label="Equipment tier" class="col-span-2 w-full sm:col-span-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem v-for="type in gearCategories" :key="type" :value="type">{{ type }}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select :model-value="draft.pieceType" @update:model-value="changeEquipment(draft.gearType, $event)">
            <SelectTrigger aria-label="Piece or scoring profile" class="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem v-for="piece in pieces" :key="piece" :value="piece">{{ piece }}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select
            :model-value="draft.split ? 'mixed' : review.result.inputEnchantLevel"
            :disabled="draft.levels.length === 1"
            @update:model-value="setLevel(draft, $event)"
          >
            <SelectTrigger aria-label="Enchant level" class="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem v-for="option in draft.levels" :key="option" :value="option">Lv. {{ option }}</SelectItem>
                <SelectItem value="mixed">Per line</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div v-if="!draft.confirmed" class="flex flex-wrap items-center gap-2 text-sm text-warning-foreground">
          <CircleAlertIcon class="size-4" />
          Title unreadable. Check the selected equipment.
          <Button data-confirm-equipment variant="outline" size="sm" @click="draft.confirmed = true">Confirm equipment</Button>
        </div>
      </Field>

      <div class="flex flex-wrap items-center justify-between gap-1">
        <h3 class="scan-section">{{ review.result.lines.length }} of {{ review.rows.length }} lines included</h3>
        <Button
          variant="ghost" size="sm" :disabled="!edited"
          @click="drafts[selected] = createDraft(source, hint)"
        >
          <RotateCcwIcon data-icon="inline-start" /> Restore scan
        </Button>
      </div>

      <div class="scan-table">
        <div class="scan-head hidden md:grid">
          <span>Original enchant</span>
          <div class="scan-fields">
            <span>{{ draft.split ? 'Level & stat' : 'Calculator stat' }}</span>
            <span>Value</span>
            <span>Roll</span>
          </div>
        </div>
        <Field
          v-for="({ line, level, roll, max, issue, skipped, placeholder, other }, index) in review.rows"
          :key="index"
          :data-invalid="Boolean(issue)"
          class="scan-row gap-1"
        >
          <div class="scan-pair">
            <div :class="cn('scan-preview', skipped && 'opacity-50')">
              <img
                :src="line.preview"
                :alt="`Screenshot row ${index + 1}`"
                class="max-h-5 max-w-full object-contain object-left"
                :style="{ width: `${(line.row.right - line.row.left + 1) * 100 / previewWidth}%` }"
              >
            </div>
            <div class="scan-fields">
              <div :class="cn('flex min-w-0 gap-1 max-[23rem]:col-span-full', draft.split && 'max-md:col-span-full')">
                <Select v-if="draft.split" :model-value="level" :disabled="skipped || placeholder" @update:model-value="editLine(line, 'level', $event)">
                  <SelectTrigger :aria-label="`Row ${index + 1} level`" class="w-[4.5rem] shrink-0 px-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem v-for="option in draft.levels" :key="option" :value="option">Lv. {{ option }}</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <Select :model-value="line.stat" :disabled="skipped" @update:model-value="editLine(line, 'stat', $event)">
                  <SelectTrigger
                    :aria-label="`Row ${index + 1} stat`"
                    :aria-invalid="needsStat(index)"
                    :aria-describedby="issue ? `scan-issue-${index}` : undefined"
                    class="w-full flex-1 px-2.5 data-[size=default]:h-auto data-[size=default]:min-h-9"
                  >
                    <span class="min-w-0 text-left leading-tight whitespace-normal [overflow-wrap:anywhere]">
                      <SelectValue placeholder="Choose stat" />
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem v-for="stat in stats" :key="stat" :value="stat">{{ stat }}</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              <Input
                :model-value="other ? source.lines[index].value : line.value"
                :disabled="skipped || other"
                :aria-label="`Row ${index + 1} value`"
                :aria-invalid="Boolean(issue) && !needsStat(index)"
                :aria-describedby="issue ? `scan-issue-${index}` : undefined"
                inputmode="decimal"
                :class="cn('motion-tabular max-[23rem]:col-span-2', draft.split && 'max-md:col-span-2')"
                @focus="$event.target.select()"
                @update:model-value="editLine(line, 'value', $event)"
              />
              <span class="scan-roll motion-tabular">
                <template v-if="skipped || placeholder || roll == null || issue">—</template>
                <template v-else>
                  {{ roll }}%
                  <span class="roll" :data-high="roll >= 90"><Progress :model-value="roll" :aria-label="`Row ${index + 1} roll`" /></span>
                </template>
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                class="max-md:absolute max-md:-top-0.5 max-md:right-0"
                :aria-label="`${skipped ? 'Include' : 'Skip'} row ${index + 1}`"
                :title="skipped ? 'Include line' : 'Skip line'"
                @click="line.skipped = !skipped"
              >
                <EyeOffIcon v-if="skipped" />
                <EyeIcon v-else />
              </Button>
            </div>
          </div>
          <div v-if="issue" :id="`scan-issue-${index}`" class="flex items-center justify-end gap-2 text-sm" role="alert">
            {{ issue }}
            <Button
              v-if="line.stat && line.status === 'needs_review' && line.value > 0 && line.value <= max"
              size="xs"
              variant="outline"
              @click="editLine(line, 'value', line.value)"
            >Confirm</Button>
          </div>
          <span v-else-if="skipped" class="text-right text-xs text-muted-foreground">Skipped · excluded from score</span>
          <span v-else-if="placeholder" class="text-right text-xs text-muted-foreground">Unenchanted · keeps its slot</span>
        </Field>
      </div>
    </FieldGroup>
  </div>
  <DialogFooter class="scan-footer" :inert="busy">
    <Button variant="outline" :aria-label="tooltips.length > 1 ? 'Replace all images' : 'Replace image'" @click="emit('replace')">
      <ReplaceIcon data-icon="inline-start" />
      <span class="hidden sm:inline">{{ tooltips.length > 1 ? 'Replace all' : 'Replace image' }}</span>
    </Button>
    <div class="flex items-center gap-2 text-sm sm:ml-auto sm:mr-2" aria-live="polite">
      <Button v-if="!draft.confirmed || firstIssue >= 0" variant="ghost" size="sm" @click="jumpToIssue">
        <ChevronUpIcon data-icon="inline-start" />
        {{ !draft.confirmed ? 'Check equipment' : `Check line ${firstIssue + 1}` }}
      </Button>
      <span v-else-if="review.issue" class="text-warning-foreground">{{ review.issue }}</span>
      <span v-else-if="review.message">{{ review.message }}</span>
      <template v-else>
        <span class="text-muted-foreground max-[23rem]:sr-only">Score</span>
        <strong class="scan-score">{{ review.summary.scoreText }}</strong>
        <Badge variant="outline" :class="getTierClass(review.summary.tier)">{{ review.summary.tier }}</Badge>
      </template>
    </div>
    <Button variant="default" :disabled="Boolean(review.issue)" @click="emit('apply', review.result)">
      <CheckIcon data-icon="inline-start" />
      <span class="hidden sm:inline">Apply to calculator</span><span class="sm:hidden">Apply</span>
    </Button>
  </DialogFooter>
</template>

<style scoped>
.scan-review { overscroll-behavior: contain }
.scan-review > * { flex-shrink: 0 }
.scan-list {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  align-items: stretch;
  gap: .7rem;
  overflow: auto;
  max-height: 12rem;
  padding: .2rem .2rem .45rem;
}
.scan-review :deep(.scan-item) {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: .8rem;
  padding: .75rem;
  border-radius: 1.1rem;
  border: 2px solid var(--border);
  background: var(--card);
  height: auto;
  text-align: left;
  white-space: normal;
}
.scan-review :deep(.scan-item:hover) { border-color: var(--link) }
.scan-review :deep(.scan-item[aria-pressed=true]) {
  background: var(--tint);
  box-shadow: 0 3px var(--outline);
  border-color: var(--outline);
}
.scan-label { flex: 1; font-size: 1rem; font-weight: 850; line-height: 1.2; overflow-wrap: anywhere }
.scan-detail {
  display: block;
  font: 700 .8rem/1.3 var(--font-sans);
  color: var(--muted-foreground);
}
.scan-label .scan-detail { margin-top: .2rem }
.scan-icon {
  background: var(--muted);
  width: 2.9rem;
  height: 2.9rem;
  display: grid;
  place-items: center;
  border-radius: .85rem;
  position: relative;
  flex: none;
}
.scan-review :deep(.scan-item[aria-pressed=true] .scan-icon) { background: var(--card) }
.scan-icon svg {
  position: absolute;
  bottom: -.25rem;
  right: -.25rem;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 50%;
  color: var(--ink);
  background: var(--sunny);
  border: 1.5px solid var(--ink);
  padding: 1px;
  stroke-width: 3;
}
.scan-score {
  font: 600 1.4rem/1.12 var(--font-heading);
  text-align: right;
  letter-spacing: -.02em;
}
.scan-review [data-slot=select-trigger],
.scan-review [data-slot=input] {
  background: var(--card);
  color: var(--foreground);
  font-weight: 760;
  border: 1.5px solid var(--border);
  border-radius: .78rem;
  height: auto;
  min-height: 2.5rem;
}
.scan-review [data-slot=input] { text-align: center; font-size: 1rem; padding-inline: .25rem }
.scan-review [aria-invalid=true] { border-color: var(--destructive) }
.scan-review :is([data-slot=select-trigger], [data-slot=input]):enabled:is(:hover,:focus-visible) { border-color: var(--ring) }
.scan-section { font: 600 1.15rem/1.2 var(--font-heading) }
.scan-table {
  background: var(--surface-inset);
  border: 1.5px solid var(--border);
  border-radius: 1rem;
  overflow: hidden;
}
.scan-head, .scan-pair {
  grid-template-columns: minmax(0,1fr) minmax(0,1.45fr);
  gap: 1rem;
}
.scan-head { font-weight: 800; color: var(--muted-foreground); background: var(--muted) }
.scan-head, .scan-row { padding: .6rem .8rem }
.scan-row + .scan-row { border-top: 1px solid var(--border) }
.scan-row:focus-within { background: var(--info-surface) }
.scan-row[data-invalid=true] { background: var(--secondary) }
.scan-row [data-slot=button] { color: var(--foreground) }
.scan-pair { position: relative; display: grid; align-items: center }
.scan-fields {
  min-width: 0;
  display: grid;
  align-items: center;
  gap: .55rem;
  grid-template-columns: minmax(0,1fr) 5.6rem 3.2rem 2rem;
}
.scan-head .scan-fields > :not(:first-child) { text-align: center }
.scan-roll { display: grid; gap: .2rem; font-weight: 850; text-align: center }
.scan-roll .roll [data-slot=progress] { height: .4rem; background-color: var(--border) }
/* White preserves the original game tooltip's contrast in both themes. */
.scan-preview { display: flex; align-items: center; min-height: 2.5rem; background: white; padding: 0 .45rem; border-radius: .7rem }
.scan-footer { flex: none; flex-flow: row wrap; align-items: center; justify-content: space-between }
@media (width < 48rem) {
  .scan-pair { grid-template-columns: minmax(0,1fr); gap: .45rem }
  .scan-fields { grid-template-columns: minmax(0,1fr) 4.5rem 2.6rem; gap: .35rem }
  .scan-preview { margin-right: 2.6rem; min-height: 1.85rem }
  .scan-row { padding: .65rem }
}
@media (width < 40rem) {
  .scan-list { grid-template-columns: minmax(0,1fr); gap: .55rem }
  .scan-score { font-size: 1.2rem }
  .scan-label { font-size: .9rem }
  .scan-detail { font-size: .75rem }
  .scan-icon { width: 2.35rem; height: 2.35rem }
  .scan-review :deep(.scan-item) { gap: .65rem; padding: .55rem }
  .scan-section { font-size: 1rem }
  .scan-footer [data-slot=button] { padding-inline: .65rem }
}
@media (width < 23rem) {
  .scan-review { padding-inline: .75rem }
  .scan-footer [data-slot=button] { padding-inline: .45rem }
  .scan-footer [data-variant=ghost] { padding-inline: .1rem }
}
</style>
