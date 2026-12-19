<script setup>
import { ArrowRightIcon, ChevronRightIcon, ListTreeIcon, PencilIcon } from '@lucide/vue'
import { assignTraitNotesToLines } from '../stat-notes.js'

const {
  gearType, pieceType, statType, statInput, results, selectedTraitRows, hasRolledValue,
  resultMode, setResultMode, getLineScoreText, getInputEnchantLevelLabel,
  getProjectionEnchantLevel, hasSnapshotProjection, getTierClass,
  getPotentialLineTier, getPotentialLineText,
} = useGearScoreCalculatorContext()

const open = ref(false)
const filled = computed(() => statType.value.map((_, i) => i).filter(hasRolledValue))
const notes = computed(() => assignTraitNotesToLines({
  traits: selectedTraitRows.value, statTypes: statType.value, lineIndexes: filled.value,
}))
const isScore = computed(() => resultMode.value === 'score')
const projected = computed(() => hasSnapshotProjection())
const total = computed(() => isScore.value ? results.value.percent : results.value.DI)
const finalTotal = computed(() => isScore.value ? results.value.potentialScore : results.value.potentialDI)
const compact = value => String(value).replaceAll(' ~ ', '–')

function projectedValue(index) {
  const { potentialMin, potentialMax } = results.value.individual[index]
  return potentialMin === potentialMax ? potentialMin : potentialMin + '–' + potentialMax
}

let destination = null
function edit(index) {
  destination = document.getElementById('line-' + index + '-value')
  open.value = false
}
function focusLine(event) {
  if (!destination) return
  event.preventDefault()
  destination.focus()
  destination.select()
  destination = null
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogTrigger as-child>
      <Button variant="ghost" class="result-link">
        <ListTreeIcon data-icon="inline-start" /> Line breakdown <ChevronRightIcon data-icon="inline-end" />
      </Button>
    </DialogTrigger>
    <DialogContent
      class="tool-dialog grid-rows-[auto_minmax(0,1fr)] sm:max-w-xl"
      @close-auto-focus="focusLine"
    >
      <DialogHeader>
        <DialogTitle><ListTreeIcon /> Line breakdown</DialogTitle>
        <DialogDescription>{{ pieceType }} · {{ gearType }}</DialogDescription>
      </DialogHeader>
      <div class="tool-body">
        <ToggleGroup
          :model-value="resultMode" class="lab-switch w-full" type="single" :spacing="1"
          aria-label="Display metric" @update:model-value="setResultMode"
        >
          <ToggleGroupItem value="score">Gear score</ToggleGroupItem>
          <ToggleGroupItem value="rating">Damage rating</ToggleGroupItem>
        </ToggleGroup>
        <div class="tool-banner totals motion-tabular">
          <div><span>Now · {{ getInputEnchantLevelLabel() }}</span><strong>{{ total }}%</strong></div>
          <template v-if="projected">
            <ArrowRightIcon class="size-5 shrink-0" />
            <div><span>At Lv.{{ getProjectionEnchantLevel() }}</span><strong>{{ compact(finalTotal) }}</strong></div>
          </template>
        </div>
        <ul class="roll-preview motion-tabular">
          <li v-for="index in filled" :key="index">
            <div class="roll-title">
              <span>{{ index + 1 }}</span>
              <strong>{{ statType[index] }}</strong>
              <GearStatNoteDisclosure v-if="notes.has(index)" :stat="statType[index]" :notes="notes.get(index)" />
              <Button variant="ghost" size="icon-sm" class="ml-auto" :aria-label="'Edit line ' + (index + 1)" @click="edit(index)">
                <PencilIcon />
              </Button>
            </div>
            <div class="roll-values">
              <div>
                <span>{{ getInputEnchantLevelLabel(index) }}</span>
                <b>{{ statInput[index] }}</b>
                <Badge variant="outline" :class="getTierClass(results.individual[index].tier)">{{ results.individual[index].tier }}</Badge>
                <span>{{ getLineScoreText(index) }}</span>
              </div>
              <template v-if="projected">
                <ArrowRightIcon class="size-4 text-muted-foreground" />
                <div>
                  <span>Lv.{{ getProjectionEnchantLevel() }}</span>
                  <b>{{ projectedValue(index) }}</b>
                  <Badge variant="outline" :class="getTierClass(getPotentialLineTier(index))">{{ compact(getPotentialLineTier(index)) }}</Badge>
                  <span>{{ compact(getPotentialLineText(index)) }}</span>
                </div>
              </template>
            </div>
          </li>
        </ul>
        <p class="pt-3 text-sm text-muted-foreground">
          {{ isScore ? 'The score weights each line by its damage rating.' : 'Damage rating estimates each line’s contribution.' }}
          Only filled lines count. Your class and other gear can change their impact.
        </p>
      </div>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.lab-switch > button { flex: 1 }
.totals { justify-content: center; margin-block: .85rem .25rem; text-align: center }
.totals > div { flex: 1; min-width: 0 }
.totals span { font-size: .84rem; font-weight: 800 }
.totals strong { display: block; font-size: clamp(1.3rem, 4.8vw, 2rem); overflow-wrap: anywhere }
.totals > :nth-child(3) strong { color: var(--link) }
.roll-preview li { padding-block: .48rem .6rem; border-bottom: 1px dashed var(--border) }
.roll-title, .roll-values > div { display: flex; align-items: center; gap: .5rem }
.roll-title > span:first-child { width: 1.55rem; line-height: 1.55rem; text-align: center; border-radius: 50%; background: var(--secondary); color: var(--secondary-foreground); font-weight: 900 }
.roll-title strong { font-size: .98rem }
.roll-values { display: grid; grid-template-columns: minmax(0,1fr) auto minmax(0,1fr); align-items: center; gap: 1rem; margin-top: .15rem }
.roll-values > div { flex-wrap: wrap; gap: .18rem .4rem }
.roll-values b { font-size: 1.06rem; font-weight: 880 }
.roll-values span:not([data-slot]) { font-size: .8rem; color: var(--muted-foreground) }
.roll-values span:last-child { margin-left: auto; font-weight: 800 }
.roll-values > div:only-child { grid-column: 1 / -1 }
@media (width < 32rem) {
  .roll-values { gap: .5rem }
  .roll-values > div { display: grid; grid-template-columns: 1fr auto }
  .roll-values span:first-child { order: 2 }
  .roll-values span:last-child { order: 3 }
  .roll-values span:last-child, .roll-values b { overflow-wrap: anywhere }
  .roll-values [data-slot=badge] { justify-self: end }
}
</style>
