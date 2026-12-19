<script setup>
import { useMediaQuery } from '@vueuse/core'
import { CheckCircle2Icon } from '@lucide/vue'
import {
  gearPlanStatusClasses,
  getGearPlanOpportunityTextClass,
} from '@/features/gear-plan/status-styles.js'

const {
  rankedSlots,
  maxChartDI,
  editorOpen,
  selectedSlot,
  lastSavedSlotId,
  openEditor,
  getPrimaryReason,
  getLineStatusLabel,
} = useGearPlanContext()

const hoverCardsEnabled = useMediaQuery('(hover: hover) and (pointer: fine) and (min-width: 768px)')

function getWidth(value) {
  return `${Math.max(0, Math.min(value / maxChartDI.value * 100, 100))}%`
}

function getScale(value) {
  return Math.max(0, Math.min(value / maxChartDI.value, 1))
}
</script>

<template>
  <section class="@container/chart grid min-w-0 gap-3">
    <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      <span class="flex items-center gap-1.5">
        <span class="size-2.5 rounded-sm bg-chart-3" />
        Current DI
      </span>
      <span class="flex items-center gap-1.5">
        <span class="size-2.5 rounded-sm bg-chart-2" />
        Roll gap
      </span>
      <span class="flex items-center gap-1.5">
        <span class="size-2.5 rounded-sm bg-chart-1" />
        Piece gap
      </span>
    </div>

    <TransitionGroup
      name="motion-list"
      tag="div"
      class="min-w-0 overflow-hidden rounded-xl border bg-surface-inset"
      role="list"
      aria-label="Ranked gear upgrade opportunities"
    >
      <div
        v-for="(slot, index) in rankedSlots"
        :key="slot.id"
        class="border-b last:border-b-0"
        role="listitem"
      >
        <HoverCard
          :open="editorOpen || !hoverCardsEnabled ? false : undefined"
          :open-delay="250"
          :close-delay="100"
          :enable-touch="false"
        >
          <HoverCardTrigger as-child>
            <button
              type="button"
              :data-selected="editorOpen && selectedSlot?.id === slot.id"
              class="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-surface-raised p-3 text-left transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 data-[selected=true]:bg-info-surface @min-[40rem]/chart:grid-cols-[minmax(185px,220px)_minmax(180px,1fr)_130px]"
              :class="{ 'motion-feedback': lastSavedSlotId === slot.id }"
              @click="openEditor(slot.id)"
            >
              <div class="flex min-w-0 items-center gap-2">
                <span class="motion-tabular shrink-0 text-center text-xs font-semibold text-muted-foreground">
                  {{ index + 1 }}
                </span>
                <img class="gear-sprite size-9 rounded-md bg-surface-inset p-0.5" :src="slot.image" alt="">
                <div class="min-w-0">
                  <div class="truncate text-sm font-bold">{{ slot.pieceType }}</div>
                  <div class="text-xs text-muted-foreground">
                    {{ slot.gearType }} / {{ getLineStatusLabel(slot.result) }}
                  </div>
                </div>
              </div>

              <div class="col-span-2 row-start-2 min-w-0 @min-[40rem]/chart:col-span-1 @min-[40rem]/chart:row-start-auto">
                <div class="relative h-3 w-full overflow-hidden rounded-sm bg-surface-inset">
                  <span
                    aria-hidden="true"
                    class="motion-bar absolute inset-0 bg-chart-1"
                    :style="{ transform: `scaleX(${getScale(slot.result.currentDI + slot.result.rollGapDI + slot.result.pieceGapDI)})` }"
                  />
                  <span
                    aria-hidden="true"
                    class="motion-bar absolute inset-0 bg-chart-2"
                    :style="{ transform: `scaleX(${getScale(slot.result.currentDI + slot.result.rollGapDI)})` }"
                  />
                  <span
                    aria-hidden="true"
                    class="motion-bar absolute inset-0 bg-chart-3"
                    :style="{ transform: `scaleX(${getScale(slot.result.currentDI)})` }"
                  />
                  <div class="absolute inset-0 flex">
                    <Tooltip>
                      <TooltipTrigger as-child>
                        <span
                          class="h-full shrink-0"
                          :style="{ width: getWidth(slot.result.currentDI) }"
                        />
                      </TooltipTrigger>
                      <TooltipContent>{{ slot.result.currentDI.toFixed(2) }}% current DI</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger as-child>
                        <span
                          class="h-full shrink-0"
                          :style="{ width: getWidth(slot.result.rollGapDI) }"
                        />
                      </TooltipTrigger>
                      <TooltipContent>{{ slot.result.rollGapDI.toFixed(2) }}% roll-value gap</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger as-child>
                        <span
                          class="h-full shrink-0"
                          :style="{ width: getWidth(slot.result.pieceGapDI) }"
                        />
                      </TooltipTrigger>
                      <TooltipContent>{{ slot.result.pieceGapDI.toFixed(2) }}% piece gap</TooltipContent>
                    </Tooltip>
                  </div>
                </div>
                <div class="mt-1.5 text-sm text-muted-foreground">
                  {{ getPrimaryReason(slot) }}
                </div>
              </div>

              <span class="sr-only">
                Current {{ slot.result.currentDI.toFixed(2) }}% DI,
                roll-value gap {{ slot.result.rollGapDI.toFixed(2) }}%,
                piece gap {{ slot.result.pieceGapDI.toFixed(2) }}%.
              </span>

              <div class="flex items-center justify-between gap-3 sm:justify-end">
                <Badge
                  v-if="slot.result.opportunityDI <= 0.0001"
                  variant="outline"
                  :class="gearPlanStatusClasses.complete"
                >
                  <CheckCircle2Icon class="size-3.5" />
                  {{ slot.result.aboveBenchmark ? 'Above benchmark' : 'At benchmark' }}
                </Badge>
                <template v-else>
                  <div class="text-right">
                    <div
                      class="motion-tabular flex items-center justify-end gap-1 text-sm font-semibold"
                      :class="getGearPlanOpportunityTextClass(slot.result.opportunityDI)"
                    >
                      {{ slot.result.opportunityDI.toFixed(2) }}% DI
                    </div>
                    <div class="motion-tabular text-xs text-muted-foreground">{{ slot.result.qualityPercent.toFixed(0) }}% quality</div>
                  </div>
                </template>
              </div>
            </button>
          </HoverCardTrigger>
          <HoverCardContent
            side="bottom"
            align="end"
            :side-flip="false"
            :side-offset="8"
            :collision-padding="12"
            class="w-80 p-3"
          >
            <GearPlanSlotPreview :slot="slot" :show-summary="false" />
          </HoverCardContent>
        </HoverCard>
      </div>
    </TransitionGroup>
  </section>
</template>
