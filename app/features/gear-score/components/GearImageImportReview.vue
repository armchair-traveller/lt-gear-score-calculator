<script setup>
import { CheckIcon, CircleAlertIcon, EyeIcon, EyeOffIcon, ImagePlusIcon } from '@lucide/vue'
import { computed, ref } from 'vue'
import { cn } from '@/lib/utils'
import { getGearCategories, getGearPieceNames } from '@/utils/gear.js'
import { tradeabilityLabels } from '../data.js'
import { getTooltipIconStyle } from '../gear-image-icons.js'
import { getMaxRollPercentClass, getTierClass } from '../helpers.js'
import { matchesEquipment } from '../screenshot/resolve.js'
import { createDraft, editLine, getReviewStats, reviewDraft, setLevel } from '../screenshot/review.js'

const props = defineProps({ tooltips: { type: Array, required: true } })
const emit = defineEmits(['apply', 'replace'])
const { gearType, pieceType, getItemImage } = useGearScoreCalculatorContext()
const selected = ref('0')
const icons = props.tooltips.map(tooltip => getTooltipIconStyle(tooltip.item?.name))
const drafts = ref(props.tooltips.map(tooltip => createDraft(tooltip, {
  gearType: gearType.value,
  pieceType: pieceType.value,
})))
const reviews = props.tooltips.map((_, index) => computed(() => reviewDraft(drafts.value[index])))
const review = computed(() => reviews[selected.value].value)
const draft = computed(() => drafts.value[selected.value])
const source = computed(() => props.tooltips[selected.value])
const gearCategories = computed(() => getGearCategories(source.value.item?.gearType))
const pieces = computed(() => getGearPieceNames(draft.value.gearType))
const stats = computed(() => getReviewStats(draft.value))
const previewWidth = computed(() => Math.max(...source.value.lines.map(({ row }) => row.right - row.left + 1)))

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
  <div class="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-1 sm:gap-4 sm:px-6">
    <ToggleGroup
      v-if="tooltips.length > 1"
      type="single"
      :model-value="selected"
      aria-label="Detected items"
      :spacing="2"
      class="w-full flex-wrap"
      @update:model-value="value => value && (selected = value)"
    >
      <ToggleGroupItem
        v-for="(tooltip, index) in tooltips"
        :key="index"
        :value="String(index)"
        class="h-auto min-h-11 min-w-0 flex-auto basis-full justify-start gap-2 rounded-2xl border px-3 py-2 aria-pressed:border-primary sm:basis-1/3 sm:gap-3 sm:py-3"
      >
        <span v-if="icons[index]" class="size-8 shrink-0" aria-hidden="true" :style="icons[index]" />
        <img v-else :src="getItemImage(drafts[index].pieceType, drafts[index].gearType)" alt="" class="gear-sprite size-8">
        <span class="min-w-0 flex-1 text-left text-balance whitespace-normal leading-tight" :title="tooltip.item?.name">
          {{ tooltip.item?.name || `Item ${index + 1}` }}
          <span v-if="drafts[index].tradeability" class="mt-1 block text-xs font-normal text-muted-foreground">
            {{ tradeabilityLabels[drafts[index].tradeability] }} rates
          </span>
        </span>
        <span v-if="reviews[index].value.summary" class="motion-tabular font-semibold">
          {{ reviews[index].value.summary.scoreText }}
        </span>
        <CircleAlertIcon v-else-if="reviews[index].value.issue" aria-label="Needs review" />
        <CheckIcon v-if="selected === String(index)" aria-hidden="true" />
      </ToggleGroupItem>
    </ToggleGroup>
    <div v-else-if="source.item" class="flex items-center gap-2">
      <span class="parade-item-well flex size-10 shrink-0 items-center justify-center rounded-xl">
        <span v-if="icons[selected]" class="size-8" aria-hidden="true" :style="icons[selected]" />
        <img v-else :src="getItemImage(draft.pieceType, draft.gearType)" alt="" class="gear-sprite size-8">
      </span>
      <div>
        <span class="text-base font-semibold">{{ source.item.name }}</span>
        <span v-if="draft.tradeability" class="block text-xs text-muted-foreground">
          {{ tradeabilityLabels[draft.tradeability] }} rates
        </span>
      </div>
    </div>

    <FieldGroup :key="selected" class="gap-3">
      <Field class="gap-2">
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
          <Button variant="outline" size="sm" @click="draft.confirmed = true">Confirm equipment</Button>
        </div>
      </Field>

      <div class="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] gap-4 text-sm font-medium text-muted-foreground md:grid">
        <span>Original enchant</span>
        <div class="grid grid-cols-[minmax(0,1fr)_6rem_3rem_2rem] gap-2">
          <span>{{ draft.split ? 'Level & stat' : 'Calculator stat' }}</span>
          <span class="pl-3">Value</span>
          <span class="text-center">Roll</span>
        </div>
      </div>

      <div class="divide-y border-t">
        <Field
          v-for="({ line, level, roll, max, issue, skipped, placeholder, other }, index) in review.rows"
          :key="index"
          :data-invalid="Boolean(issue)"
          class="gap-1 py-1.5 sm:py-2.5"
        >
          <div class="relative grid min-w-0 grid-cols-1 items-center gap-1.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] md:gap-4">
            <div :class="cn('flex min-h-7 items-center rounded-lg bg-white px-1 max-sm:mr-9 md:min-h-9 md:px-2', skipped && 'opacity-50')">
              <img
                :src="line.preview"
                :alt="`Screenshot row ${index + 1}`"
                class="max-h-5 max-w-full object-contain object-left"
                :style="{ width: `${(line.row.right - line.row.left + 1) * 100 / previewWidth}%` }"
              >
            </div>
            <div :class="cn(
              'grid min-w-0 grid-cols-[minmax(0,1fr)_4.75rem_2.75rem] items-center gap-1 sm:grid-cols-[minmax(0,1fr)_6rem_3rem_2rem] sm:gap-2',
              skipped && 'opacity-60',
            )">
              <div :class="cn('flex min-w-0 gap-1 max-[23rem]:col-span-full', draft.split && 'max-sm:col-span-full')">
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
                    :aria-invalid="Boolean(issue)"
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
                :aria-invalid="Boolean(issue)"
                inputmode="decimal"
                :class="cn('motion-tabular max-[23rem]:col-span-2', draft.split && 'max-sm:col-span-2')"
                @update:model-value="editLine(line, 'value', $event)"
              />
              <span class="motion-tabular text-center text-sm font-semibold" :class="getMaxRollPercentClass(roll)">
                {{ skipped || placeholder || roll == null ? '—' : `${roll}%` }}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                class="max-sm:absolute max-sm:-top-0.5 max-sm:right-0"
                :aria-label="`${skipped ? 'Include' : 'Skip'} row ${index + 1}`"
                :title="skipped ? 'Include line' : 'Skip line'"
                @click="line.skipped = !skipped"
              >
                <EyeOffIcon v-if="skipped" />
                <EyeIcon v-else />
              </Button>
            </div>
          </div>
          <div v-if="issue" class="flex items-center justify-end gap-2 text-sm" role="alert">
            {{ issue }}
            <Button
              v-if="line.stat && line.status === 'needs_review' && line.value > 0 && line.value <= max"
              size="xs"
              variant="outline"
              @click="editLine(line, 'value', line.value)"
            >Confirm</Button>
          </div>
          <span v-else-if="placeholder" class="text-right text-xs text-muted-foreground">Unenchanted · keeps its slot</span>
        </Field>
      </div>
    </FieldGroup>
  </div>
  <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t bg-surface px-4 py-3 sm:px-6 sm:py-4">
    <Button variant="outline" aria-label="Replace image" @click="emit('replace')">
      <ImagePlusIcon data-icon="inline-start" />
      <span class="hidden sm:inline">Replace image</span>
    </Button>
    <div class="flex items-center gap-2 text-sm sm:ml-auto sm:mr-2" :class="cn(review.issue && 'max-sm:order-first max-sm:w-full')" aria-live="polite">
      <span v-if="review.issue" class="text-warning-foreground">{{ review.issue }}</span>
      <span v-else-if="review.message">{{ review.message }}</span>
      <template v-else>
        <span class="text-muted-foreground max-[23rem]:sr-only">Score</span>
        <strong class="motion-tabular text-xl">{{ review.summary.scoreText }}</strong>
        <Badge variant="outline" :class="getTierClass(review.summary.tier)">{{ review.summary.tier }}</Badge>
      </template>
    </div>
    <Button :disabled="Boolean(review.issue)" @click="emit('apply', review.result)">
      <CheckIcon data-icon="inline-start" />
      <span class="hidden sm:inline">Apply to calculator</span><span class="sm:hidden">Apply</span>
    </Button>
  </div>
</template>
