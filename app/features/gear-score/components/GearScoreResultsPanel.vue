<script setup>
import {
  ArrowLeftRightIcon, BookmarkPlusIcon, CameraIcon, CheckIcon, ChevronRightIcon, CrownIcon,
  DicesIcon, HeartIcon, SparklesIcon, SparkleIcon, ChevronDownIcon,
} from '@lucide/vue'
import { useElementVisibility } from '@vueuse/core'
import GearLineBreakdown from './GearLineBreakdown.vue'

const {
  gearType, pieceType, resultMode, statType, results,
  supportsGearPlan, canSaveToGearPlan, gearPlanSaveSucceeded, totalProgress, potentialProgress,
  hasRolledValue, getInputEnchantLevelLabel, invalidInputs,
  getProjectionEnchantLevel, hasSnapshotProjection, setResultMode, getFinalUpgrade,
  openSnapshot, saveCurrentGearToPlan,
} = useGearScoreCalculatorContext()

const dial = ref(null)
const visible = useElementVisibility(dial)
const filled = computed(() => statType.value.map((_, index) => index).filter(hasRolledValue))
const ready = computed(() => !invalidInputs.value && filled.value.length > 0)
const isScore = computed(() => resultMode.value === 'score')
const metric = computed(() => isScore.value ? 'Gear score' : 'Damage rating')
const value = computed(() => isScore.value ? results.value.percent : results.value.DI)
const projection = computed(() => isScore.value ? results.value.potentialScore : results.value.potentialDI)
const finalLevel = computed(() => 'Lv.' + getProjectionEnchantLevel())
const preview = ref(false)
const canPreview = computed(() => ready.value && hasSnapshotProjection())
const progress = computed(() => preview.value ? potentialProgress.value : totalProgress.value)
const tier = computed(() => {
  if (!ready.value) return ''
  return preview.value ? results.value.potentialTier : results.value.tier
})
const projectedNumber = computed(() => String(projection.value).replaceAll('%', '').replaceAll(' ~ ', '–'))
const dialNumber = computed(() => String(preview.value ? projectedNumber.value : value.value))
const dialTitle = computed(() => preview.value
  ? finalLevel.value + (isScore.value ? ' score' : ' rating')
  : metric.value,
)

watch(results, () => { preview.value = false })

const reminder = computed(() => {
  if (invalidInputs.value) return 'Check the highlighted values.'
  if (!ready.value) return 'Enter a value or import a screenshot.'
  if (supportsGearPlan.value && filled.value.length < 3) {
    return filled.value.length === 1 ? 'Add two lines to save to your plan.' : 'Add one line to save to your plan.'
  }
  return ''
})

// React to milestones once, after a multi-digit edit has settled.
const face = computed(() => {
  if (invalidInputs.value) return 'dizzy'
  if (gearPlanSaveSucceeded.value) return 'hearts'
  if (tier.value === 'SSS') return 'stars'
  if (['SS', 'S'].includes(tier.value)) return 'cheer'
  return tier.value ? 'smile' : 'rest'
})
const expression = ref(face.value)
const complete = computed(() => ready.value && filled.value.length === statType.value.length)
const reaction = ref('')
watch([face, complete, preview], ([next, full, projected], [previous, wasFull, wasProjected], onCleanup) => {
  reaction.value = ''
  let end
  const timer = setTimeout(() => {
    expression.value = next
    if (next === 'hearts') reaction.value = 'save'
    else if (next === 'dizzy') reaction.value = 'puzzled'
    else if (projected) reaction.value = 'peek'
    else if (!wasProjected && previous !== 'hearts' && (full && !wasFull || next === 'stars')) {
      reaction.value = 'finish'
    }
    end = setTimeout(() => { reaction.value = '' }, 1000)
  }, next === 'hearts' || projected || !ready.value && !invalidInputs.value ? 0 : 450)
  onCleanup(() => {
    clearTimeout(timer)
    clearTimeout(end)
  })
})

</script>

<template>
  <a v-if="ready && !visible" class="mobile-score" href="#item-result">
    <CrownIcon /> {{ dialTitle }} <strong>{{ dialNumber }}% · {{ tier }}</strong>
    <ChevronDownIcon />
  </a>
  <Card id="item-result" class="parade-card score-card" tabindex="-1">
    <CardHeader>
      <CardTitle>
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button variant="ghost" aria-label="Score or damage rating" class="metric-switch">
              <CrownIcon data-icon="inline-start" /> {{ dialTitle }}
              <ChevronDownIcon data-icon="inline-end" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Display and snapshot</DropdownMenuLabel>
            <DropdownMenuGroup>
              <DropdownMenuItem @select="setResultMode('score')">
                Gear score <CheckIcon v-if="isScore" />
              </DropdownMenuItem>
              <DropdownMenuItem @select="setResultMode('rating')">
                Damage rating <CheckIcon v-if="!isScore" />
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardTitle>
    </CardHeader>

    <CardContent>
      <div ref="dial" class="dial" :style="{ '--score-progress': (ready ? progress : 0) + '%' }">
        <div role="status" aria-atomic="true" class="dial-reading">
          <span class="sr-only">{{ dialTitle }}</span>
          <span v-if="ready && !isScore" class="dial-scale">
            {{ preview ? results.potentialScore.replaceAll(' ~ ', '–') : results.percent + '%' }} score
          </span>
          <span v-if="ready" :class="{ compact: dialNumber.length > 3, range: dialNumber.length > 6 }">
            {{ dialNumber }}<small>%</small>
          </span>
          <PriringIdle v-else-if="!invalidInputs" />
          <span v-else>—</span>
        </div>
        <GearTierGuide
          v-if="ready" :key="preview" class="dial-tier"
          :id-prefix="preview ? 'projected' : 'current'"
          :state-label="preview ? 'Projected' : 'Current'"
          :tier="tier" :score-percent="preview ? results.potentialScore : results.percent"
        />
        <span v-else class="dial-status">{{ invalidInputs ? 'Check input' : 'No rolls yet' }}</span>
        <span class="title-spark" aria-hidden="true">✦</span>
        <span
          v-if="ready || invalidInputs"
          class="priring"
          :data-face="expression"
          :data-reaction="reaction || undefined"
          aria-hidden="true"
        >
          <span class="priring-face" />
          <template v-if="reaction === 'finish' || reaction === 'save'">
            <component
              :is="reaction === 'save' ? HeartIcon : SparkleIcon"
              v-for="i in 3" :key="i" class="priring-confetti"
            />
          </template>
        </span>
      </div>

      <Button
        v-if="canPreview"
        variant="outline"
        class="projected"
        :aria-pressed="preview"
        aria-label="Preview upgraded rolls"
        @click="preview = !preview"
      >
        <ArrowLeftRightIcon data-icon="inline-start" />
        <span>{{ preview ? 'Now · ' + getInputEnchantLevelLabel() : finalLevel + ' ' + getFinalUpgrade(gearType) }}</span>
        <strong>{{ preview ? value : projectedNumber }}%</strong>
        <span class="tier-text">{{ preview ? results.tier : results.potentialTier.replaceAll(' ~ ', '–') }}</span>
      </Button>
      <div v-else class="projected">
        <SparklesIcon aria-hidden="true" />
        <span>{{ hasSnapshotProjection() ? finalLevel + ' ' + getFinalUpgrade(gearType) : 'Final level' }}</span>
        <strong>{{ ready ? 'Complete' : '—' }}</strong>
      </div>

      <p v-if="reminder" class="score-reminder" aria-live="polite">{{ reminder }}</p>
      <GearLineBreakdown v-if="ready" />

      <Sheet v-if="results.qualityOdds.available">
        <SheetTrigger as-child>
          <Button variant="ghost" class="result-link">
            <DicesIcon data-icon="inline-start" /> Quality odds <ChevronRightIcon data-icon="inline-end" />
          </Button>
        </SheetTrigger>
        <SheetContent class="tool-sheet data-[side=right]:w-full sm:data-[side=right]:max-w-3xl">
          <SheetHeader>
            <SheetTitle><DicesIcon /> Quality odds</SheetTitle>
            <SheetDescription>{{ pieceType }} · {{ gearType }}</SheetDescription>
          </SheetHeader>
          <div class="min-h-0 overflow-auto px-4 pb-8 sm:px-6">
            <GearScoreQualityOdds />
          </div>
        </SheetContent>
      </Sheet>
    </CardContent>

    <CardFooter>
      <Button :disabled="!ready" @click="openSnapshot($event.currentTarget)">
        <CameraIcon data-icon="inline-start" /> Snapshot
      </Button>
      <Button v-if="supportsGearPlan" variant="outline" :disabled="!canSaveToGearPlan" @click="saveCurrentGearToPlan">
        <CheckIcon v-if="gearPlanSaveSucceeded" data-icon="inline-start" />
        <BookmarkPlusIcon v-else data-icon="inline-start" />
        {{ gearPlanSaveSucceeded ? 'Saved' : 'Save to plan' }}
      </Button>
    </CardFooter>
  </Card>
</template>
