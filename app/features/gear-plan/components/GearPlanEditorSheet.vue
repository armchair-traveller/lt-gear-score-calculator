<script setup>
import {
  CheckIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  GaugeIcon,
  InfoIcon,
  LinkIcon,
  TargetIcon,
  Trash2Icon,
  TrendingUpIcon,
} from '@lucide/vue'
import {
  getGearPlanLineStatusClass,
  getGearPlanOpportunityTextClass,
} from '@/features/gear-plan/status-styles.js'

const emit = defineEmits(['request-delete'])

const {
  editorOpen,
  editorStatType,
  editorStatInput,
  editorPickerOpen,
  gearShareCopyStatus,
  isSharedPreview,
  selectedSlot,
  editorVariants,
  selectEditorVariant,
  editorStatOptions,
  editorResult,
  isEditorStatSelectedOnOtherLine,
  selectEditorStat,
  setEditorPickerOpen,
  setEditorInput,
  getEditorMaxValue,
  getEditorLineMaxSummaryText,
  isEditorInputOverMax,
  saveEditor,
  copySelectedGearLink,
  getLineStatusLabel,
  getStatStep,
} = useGearPlanContext()

// A saved variant can replace the ranking row that opened this sheet.
let opener
watch(editorOpen, (open) => {
  if (open) opener = document.activeElement
})

function restoreSlotFocus(event) {
  const target = opener?.isConnected && opener !== document.body
    ? opener
    : document.getElementById(`planner-slot-${selectedSlot.value?.position}`)
  if (target) {
    event.preventDefault()
    target.focus()
  }
}

function getBreakdownScale(value) {
  if (!editorResult.value.opportunityDI) {
    return 0
  }

  return Math.max(0, Math.min(value / editorResult.value.opportunityDI, 1))
}
</script>

<template>
  <Sheet v-model:open="editorOpen">
    <SheetContent
      side="right"
      @close-auto-focus="restoreSlotFocus"
      class="gap-0 p-0 data-[side=right]:!w-full sm:data-[side=right]:!max-w-none md:data-[side=right]:!w-[640px]"
    >
      <template v-if="selectedSlot">
        <form class="contents" @submit.prevent="saveEditor">
          <SheetHeader class="border-b bg-surface-raised px-5 py-4 pr-14">
          <div class="flex min-w-0 items-center gap-3">
            <span class="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-warning-border bg-warning-surface">
              <img class="gear-sprite size-10" :src="selectedSlot.image" alt="">
            </span>
            <div class="min-w-0">
              <SheetTitle class="truncate">{{ selectedSlot.pieceType }} {{ selectedSlot.gearType }}</SheetTitle>
              <SheetDescription>
                Enter the values of your fully upgraded piece.
              </SheetDescription>
            </div>
          </div>
          </SheetHeader>

          <div class="min-h-0 flex-1 overflow-y-auto bg-surface">
            <div class="grid gap-5 p-4 sm:p-5">
            <div
              v-if="isSharedPreview"
              class="rounded-lg border border-info-border bg-info-surface p-3 text-sm text-info-foreground"
            >
              Shared planner preview is read-only.
            </div>

            <ToggleGroup
              v-if="!isSharedPreview && editorVariants.length > 1"
              type="single"
              variant="outline"
              :spacing="1"
              class="flex-wrap"
              :aria-label="`${selectedSlot.position} type`"
              :model-value="selectedSlot.id"
              @update:model-value="selectEditorVariant"
            >
              <ToggleGroupItem
                v-for="variant in editorVariants"
                :key="variant.id"
                :value="variant.id"
              >
                {{ variant.variantLabel }}
              </ToggleGroupItem>
            </ToggleGroup>

            <div class="grid min-w-0 grid-cols-3 gap-2">
              <div class="parade-metric p-2 sm:p-3">
                <div class="flex items-center gap-2 text-xs text-muted-foreground">
                  <GaugeIcon class="hidden size-3.5 sm:inline" />
                  Current DI
                </div>
                <MotionValue
                  :motion-key="editorResult.currentDI.toFixed(2)"
                  as="div"
                  class="motion-tabular mt-1 text-base font-bold sm:text-xl"
                >
                  {{ editorResult.currentDI.toFixed(2) }}%
                </MotionValue>
              </div>
              <div class="parade-metric p-2 sm:p-3">
                <div class="flex items-center gap-2 text-xs text-muted-foreground">
                  <TargetIcon class="hidden size-3.5 sm:inline" />
                  Benchmark
                </div>
                <MotionValue
                  :motion-key="editorResult.benchmarkDI.toFixed(2)"
                  as="div"
                  class="motion-tabular mt-1 text-base font-bold sm:text-xl"
                >
                  {{ editorResult.benchmarkDI.toFixed(2) }}%
                </MotionValue>
              </div>
              <div class="rounded-2xl border border-warning-border bg-warning-surface p-2 sm:p-3">
                <div class="flex items-center gap-2 text-xs text-muted-foreground">
                  <TrendingUpIcon class="hidden size-3.5 sm:inline" />
                  Potential
                </div>
                <MotionValue
                  :motion-key="editorResult.opportunityDI.toFixed(2)"
                  as="div"
                  class="motion-tabular mt-1 text-base font-bold sm:text-xl"
                  :class="getGearPlanOpportunityTextClass(editorResult.opportunityDI)"
                >
                  {{ editorResult.opportunityDI.toFixed(2) }}%
                </MotionValue>
              </div>
            </div>

            <section class="grid gap-2">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <h3 class="text-sm font-semibold">Final enchant lines</h3>
                <div class="flex items-center gap-2">
                  <span class="motion-tabular text-xs text-muted-foreground">{{ editorResult.filledLineCount }} / 5 lines</span>
                  <Transition name="motion-swap" mode="out-in">
                    <Badge
                      :key="editorResult.lineStatus"
                      variant="outline"
                      :class="getGearPlanLineStatusClass(editorResult.lineStatus)"
                    >
                      <CheckCircle2Icon v-if="editorResult.lineStatus === 'penta'" class="hidden size-3.5 sm:inline" />
                      {{ getLineStatusLabel(editorResult) }}
                    </Badge>
                  </Transition>
                </div>
              </div>

              <GearStatLinesEditor
                :stat-types="editorStatType"
                :stat-inputs="editorStatInput"
                :stat-options="editorStatOptions"
                :picker-open="editorPickerOpen"
                :disabled="isSharedPreview"
                value-placeholder="Final value"
                :get-stat-step="getStatStep"
                :get-max-value="getEditorMaxValue"
                :get-line-max-summary-text="getEditorLineMaxSummaryText"
                :is-input-over-max="isEditorInputOverMax"
                :is-stat-selected-on-other-line="isEditorStatSelectedOnOtherLine"
                @select-stat="selectEditorStat"
                @update-input="setEditorInput"
                @update-picker-open="setEditorPickerOpen"
              />
            </section>

            <section class="grid gap-3">
              <h3 class="text-sm font-semibold">Potential breakdown</h3>
              <div class="grid gap-2">
                <div class="grid grid-cols-[120px_1fr_auto] items-center gap-3 text-sm">
                  <span class="text-muted-foreground">Roll values</span>
                  <div class="relative h-2 overflow-hidden rounded-sm bg-surface-inset">
                    <div
                      class="motion-bar absolute inset-0 bg-chart-2"
                      :style="{ transform: `scaleX(${getBreakdownScale(editorResult.rollGapDI)})` }"
                    />
                  </div>
                  <span class="motion-tabular font-medium">{{ editorResult.rollGapDI.toFixed(2) }}%</span>
                </div>
                <div class="grid grid-cols-[120px_1fr_auto] items-center gap-3 text-sm">
                  <span class="text-muted-foreground">Piece gap</span>
                  <div class="relative h-2 overflow-hidden rounded-sm bg-surface-inset">
                    <div
                      class="motion-bar absolute inset-0 bg-chart-1"
                      :style="{ transform: `scaleX(${getBreakdownScale(editorResult.pieceGapDI)})` }"
                    />
                  </div>
                  <span class="motion-tabular font-medium">{{ editorResult.pieceGapDI.toFixed(2) }}%</span>
                </div>
              </div>
              <p class="text-xs text-muted-foreground">
                Roll gap measures filled lines. Piece gap includes missing lines and non-optimal stats.
              </p>
            </section>

            <section class="grid gap-2">
              <h3 class="text-sm font-semibold">Optimal five-line benchmark</h3>
              <div class="flex flex-wrap gap-1.5">
                <Badge
                  v-for="stat in selectedSlot.item.Optimal"
                  :key="stat"
                  variant="secondary"
                >
                  {{ stat }}
                </Badge>
              </div>
              <p class="flex items-start gap-1.5 text-xs text-muted-foreground">
                <InfoIcon class="mt-0.5 size-3.5 shrink-0" />
                <span>The best stats may vary by class and build. Use this as a general damage benchmark.</span>
              </p>
            </section>
            </div>
          </div>

          <SheetFooter v-if="!isSharedPreview" class="border-t bg-surface-raised p-4 sm:flex-row sm:justify-between">
            <div v-if="selectedSlot.entry" class="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                class="text-destructive hover:text-destructive"
                @click="emit('request-delete')"
              >
                <Trash2Icon data-icon="inline-start" />
                Delete
              </Button>
              <Button
                type="button"
                variant="outline"
                :aria-label="gearShareCopyStatus === 'copied'
                  ? 'Gear link copied'
                  : gearShareCopyStatus === 'failed'
                    ? 'Could not copy gear link'
                    : 'Copy gear link'"
                @click="copySelectedGearLink"
              >
                <Transition name="motion-pop" mode="out-in">
                  <CheckIcon v-if="gearShareCopyStatus === 'copied'" key="copied" data-icon="inline-start" />
                  <CircleAlertIcon v-else-if="gearShareCopyStatus === 'failed'" key="failed" data-icon="inline-start" />
                  <LinkIcon v-else key="copy" data-icon="inline-start" />
                </Transition>
                <span>{{ gearShareCopyStatus === 'copied'
                  ? 'Copied'
                  : gearShareCopyStatus === 'failed'
                    ? 'Try again'
                    : 'Copy gear link' }}</span>
              </Button>
              <span class="sr-only" aria-live="polite">
                {{ gearShareCopyStatus === 'copied'
                  ? 'Gear link copied to clipboard.'
                  : gearShareCopyStatus === 'failed'
                    ? 'Could not copy gear link.'
                    : '' }}
              </span>
            </div>
            <Button
              type="submit"
              class="sm:ml-auto"
              :disabled="!editorResult.eligible"
              :aria-label="`Save ${selectedSlot.pieceType}`"
            >
              Save gear piece
            </Button>
          </SheetFooter>
        </form>
      </template>
    </SheetContent>
  </Sheet>
</template>
