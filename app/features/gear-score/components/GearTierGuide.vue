<script setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  watch,
} from 'vue'
import { CrownIcon } from '@lucide/vue'
import GearTierThresholds from './GearTierThresholds.vue'
import { getTierGuideDetails } from '@/features/gear-score/tier-guide.js'

const props = defineProps({
  idPrefix: {
    type: String,
    default: 'current',
  },
  stateLabel: {
    type: String,
    default: 'Current',
  },
  tier: {
    type: String,
    default: '',
  },
  scorePercent: {
    type: [String, Number],
    default: null,
  },
  align: {
    type: String,
    default: 'start',
  },
})

const {
  gearType,
  pieceType,
  results,
  tierGuideRows,
  selectedTierRows,
  getTierClass,
} = useGearScoreCalculatorContext()

const tierPreviewOpen = ref(false)
const tierGuideOpen = ref(false)
const tierGuideTab = ref('evaluation')
const tierTrigger = ref(null)
const suppressTierPreview = ref(false)
let previewSuppressionTimeout = null

const dialogId = computed(() => `${props.idPrefix}-tier-guide-dialog`)
const displayTier = computed(() => props.tier || results.value.tier || '—')
const displayTierLabel = computed(() =>
  String(displayTier.value).replaceAll(' ~ ', '–'),
)
const activeTier = computed(() => String(displayTier.value).split(/\s+/)[0])
const hasTierRange = computed(() => String(displayTier.value).includes('~'))
const markerLabel = computed(() => props.stateLabel === 'Current' ? 'Current' : 'Projected')
const tierAriaLabel = computed(() =>
  `${markerLabel.value} overall tier ${String(displayTier.value).replaceAll(' ~ ', ' to ')}. Open tier guide.`,
)

const displayScorePercent = computed(() =>
  formatPercent(props.scorePercent ?? results.value.percent).replaceAll(' ~ ', '–'),
)

const tierDetails = computed(() => getTierGuideDetails({
  tierRows: selectedTierRows.value,
  guideRows: tierGuideRows,
  currentTier: activeTier.value,
  currentPercent: Number.parseFloat(String(props.scorePercent ?? results.value.percent)),
}))

const pointsToNextText = computed(() => {
  const points = tierDetails.value.pointsToNextTier
  if (points === null) {
    return ''
  }

  return `${points} score ${points === 1 ? 'point' : 'points'} away`
})

const nextTierText = computed(() => {
  if (hasTierRange.value) {
    return 'The projected tier range reflects the possible fully upgraded roll values.'
  }

  const { currentTierRow, nextTierRow, nextTierThreshold } = tierDetails.value
  if (!currentTierRow) {
    return 'Tier progress unavailable'
  }

  if (!nextTierRow) {
    return 'Highest listed tier reached'
  }

  if (nextTierThreshold === null) {
    return `${nextTierRow.tier} threshold unavailable`
  }

  return `${nextTierRow.tier} starts at ${nextTierThreshold}% · ${pointsToNextText.value}`
})

function formatPercent(value) {
  const text = String(value ?? '').trim()
  if (!text) {
    return '—'
  }

  return text.includes('%') ? text : `${text}%`
}

function formatScoreBand(value) {
  return String(value ?? '—').replaceAll(' - ', '–')
}

function openTierGuide() {
  tierPreviewOpen.value = false
  tierGuideOpen.value = true
}

function handleTierPreviewOpen(open) {
  if (open && (tierGuideOpen.value || suppressTierPreview.value)) {
    return
  }

  tierPreviewOpen.value = open
}

watch(tierGuideOpen, async (isOpen, wasOpen) => {
  if (isOpen) {
    tierPreviewOpen.value = false
    return
  }

  if (wasOpen) {
    suppressTierPreview.value = true
    await nextTick()
    tierTrigger.value?.focus({ preventScroll: true })

    clearTimeout(previewSuppressionTimeout)
    previewSuppressionTimeout = setTimeout(() => {
      suppressTierPreview.value = false
    }, 350)
  }
})

onBeforeUnmount(() => {
  clearTimeout(previewSuppressionTimeout)
})
</script>

<template>
  <div class="inline-flex">
    <HoverCard
      :open="tierPreviewOpen"
      :open-delay="250"
      :close-delay="100"
      :enable-touch="false"
      @update:open="handleTierPreviewOpen"
    >
      <HoverCardTrigger as-child>
        <Button
          as-child
          variant="ghost"
          size="icon"
          class="h-11 w-auto min-w-11 rounded-full p-0 sm:h-8 sm:min-w-0 sm:px-1.5"
        >
          <button
            ref="tierTrigger"
            type="button"
            :aria-label="tierAriaLabel"
            aria-haspopup="dialog"
            :aria-expanded="tierGuideOpen"
            :aria-controls="dialogId"
            @click="openTierGuide"
          >
            <Badge
              variant="outline"
              class="h-6 px-2.5 font-semibold"
              :class="getTierClass(displayTier)"
            >
              {{ displayTierLabel }}
            </Badge>
          </button>
        </Button>
      </HoverCardTrigger>

      <HoverCardContent
        side="bottom"
        :align="align"
        :side-offset="8"
        :collision-padding="12"
        class="w-80 max-w-[calc(100vw-1.5rem)] p-3"
      >
        <div class="flex flex-col gap-3">
          <div>
            <div class="font-semibold">{{ markerLabel }} overall tier {{ displayTierLabel }}</div>
            <div class="motion-tabular text-xs text-muted-foreground">
              {{ displayScorePercent }} score
              <template v-if="tierDetails.currentTierRow && !hasTierRange">
                · {{ formatScoreBand(tierDetails.currentTierRow.Score) }} band
              </template>
            </div>
          </div>

          <Separator />

          <div>
            <div class="font-medium">
              {{ tierDetails.currentGuideRow?.comment || `${stateLabel} item tier` }}
            </div>
            <div class="mt-1 text-xs text-muted-foreground">{{ nextTierText }}</div>
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>

    <Dialog v-model:open="tierGuideOpen">
      <DialogContent
        :id="dialogId"
        class="tool-dialog grid-rows-[auto_minmax(0,1fr)] sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle><CrownIcon /> {{ stateLabel }} tier guide</DialogTitle>
          <DialogDescription>{{ pieceType }} · {{ gearType }}</DialogDescription>
        </DialogHeader>

        <div class="tool-body">
          <div class="tool-banner tier-progress">
            <span class="medal">{{ displayTierLabel }}</span>
            <div>
              <strong>{{ displayScorePercent }} score</strong>
              <span v-if="tierDetails.currentTierRow && !hasTierRange" class="tier-band">
                {{ formatScoreBand(tierDetails.currentTierRow.Score) }} band
              </span>
              <p>{{ nextTierText }}</p>
            </div>
          </div>

          <Tabs v-model="tierGuideTab" class="mt-4 min-w-0 gap-3">
            <TabsList class="tool-tabs" aria-label="Tier guide views">
              <TabsTrigger value="evaluation">Evaluation</TabsTrigger>
              <TabsTrigger value="equivalence">Equivalence</TabsTrigger>
            </TabsList>

            <TabsContent value="evaluation" class="motion-tab-panel m-0">
              <ul class="tier-list">
                <li
                  v-for="row in tierGuideRows" :key="row.tier"
                  :aria-current="tierDetails.currentGuideRow === row || undefined"
                >
                  <Badge as="span" variant="outline" :class="getTierClass(row.tier)">{{ formatScoreBand(row.tier) }}</Badge>
                  <div>
                    <strong>{{ row.comment }}</strong>
                    <p>{{ row.enchants }} · {{ row.cost }} Ely</p>
                  </div>
                  <span>{{ row.upgrade === 'Yes' ? 'Upgrade' : 'Hold' }}</span>
                </li>
              </ul>
              <p class="mt-3 text-sm text-muted-foreground">
                These are general guidelines. Your class, current gear and market prices can change the decision.
              </p>
            </TabsContent>
            <TabsContent value="equivalence" class="motion-tab-panel m-0">
              <GearTierThresholds :rows="selectedTierRows" :active-tier="activeTier" />
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  </div>
</template>

<style scoped>
.tier-progress { background: radial-gradient(var(--dot) 1px, transparent 1.5px) 0 0 / 18px 18px, var(--tint) }
.medal {
  background: var(--sunny); color: var(--ink); padding: .55rem .85rem; border-radius: 1rem;
  font: 600 1.8rem/1 var(--font-heading); border: 2px solid var(--outline); box-shadow: 0 3px var(--outline);
  transform: rotate(-4deg);
}
.tier-band { display: inline-block; margin-left: .45rem; color: var(--muted-foreground) }
.tier-list li {
  display: grid; align-items: center; grid-template-columns: 4rem minmax(0,1fr) auto;
  gap: .7rem; padding: .78rem; border-radius: .9rem; border: 1.5px solid transparent;
}
.tier-list li[aria-current] { background: var(--tint); border-color: var(--sunny) }
.tier-list [data-slot=badge] { font-size: .85rem; padding: .27rem; width: 100% }
.tier-list p { color: var(--muted-foreground); margin-top: .12rem }
.tier-list strong { font-size: .95rem }
.tier-list li > span:last-child { font-weight: 800 }
@media (width < 32rem) {
  .medal { font-size: 1.25rem; padding-inline: .6rem }
  .tier-band { display: block; margin-left: 0 }
  .tier-list li { grid-template-columns: 3.6rem 1fr; padding: .55rem .4rem; gap: .15rem .65rem }
  .tier-list li > div:not([data-slot]) { grid-area: 1 / 2 / 3 / 3 }
  .tier-list li > span:last-child { font-size: .76rem; text-align: center }
}
</style>
