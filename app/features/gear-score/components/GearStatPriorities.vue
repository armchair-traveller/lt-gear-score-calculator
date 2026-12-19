<script setup>
import { ArrowUpRightIcon, BookOpenIcon, CheckIcon, PlusIcon } from '@lucide/vue'

const {
  gearType, pieceType, selectedImage, currentRecommendations, getSelectedRating, getMaxRating,
  statOptions, statType, statInput, selectStatType, hasRolledValue,
} = useGearScoreCalculatorContext()

const open = ref(false)
const options = computed(() => currentRecommendations.value ?? {
  available: statOptions.value.filter(stat => stat !== 'Other (Non-damaging)'),
})
const firstEmpty = computed(() => statInput.value.findIndex(value => value === '' || value == null))
const labels = { main: 'Main stats', secondary: 'Secondary stats', available: 'Available stats' }
function indexOf(stat) {
  return statType.value.indexOf(stat)
}
let target = null
function choose(stat) {
  let index = indexOf(stat)
  if (index < 0) {
    index = firstEmpty.value
    if (index < 0) return
    selectStatType(index, stat)
  }
  target = document.getElementById('line-' + index + '-value')
  open.value = false
}
function focusStat(event) {
  if (!target) return
  event.preventDefault()
  target.focus()
  target.select()
  target = null
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogTrigger as-child>
      <Button variant="link"><BookOpenIcon data-icon="inline-start" /> Stat priorities</Button>
    </DialogTrigger>
    <DialogContent class="tool-dialog grid-rows-[auto_minmax(0,1fr)] sm:max-w-lg" @close-auto-focus="focusStat">
      <DialogHeader>
        <DialogTitle><BookOpenIcon /> Stat priorities</DialogTitle>
        <DialogDescription>{{ pieceType }} · {{ gearType }}</DialogDescription>
      </DialogHeader>
      <div class="tool-body priorities">
        <div class="tool-banner">
          <img class="size-14 object-contain" :src="selectedImage" alt="">
          <div>
            <strong>{{ getSelectedRating().toFixed(2) }}% rating at max rolls</strong>
            <p>With your selected stats · {{ getMaxRating().toFixed(2) }}% benchmark</p>
          </div>
        </div>
        <p>
          <template v-if="firstEmpty >= 0">Pick a stat to jump to its line or add it to empty line {{ firstEmpty + 1 }}.</template>
          <template v-else>Pick a stat to edit it. Clear a line to add another stat.</template>
        </p>
        <section v-for="(stats, key) in options" :key="key">
          <h3>{{ labels[key] }}</h3>
          <div class="flex flex-wrap gap-2">
            <Button
              v-for="stat in stats" :key="stat" variant="outline"
              :disabled="!statOptions.includes(stat) || (indexOf(stat) < 0 && firstEmpty < 0)"
              :data-filled="indexOf(stat) >= 0 && hasRolledValue(indexOf(stat)) || undefined"
              @click="choose(stat)"
            >
              <CheckIcon v-if="indexOf(stat) >= 0 && hasRolledValue(indexOf(stat))" data-icon="inline-start" />
              <ArrowUpRightIcon v-else-if="indexOf(stat) >= 0" data-icon="inline-start" />
              <PlusIcon v-else data-icon="inline-start" />
              {{ stat }}
            </Button>
          </div>
        </section>
      </div>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.priorities { display: flex; gap: 1.05rem; flex-direction: column }
.priorities h3 { font: 600 1.12rem var(--font-heading); margin-bottom: .55rem }
.priorities button { font-weight: 750; border-radius: .8rem; white-space: normal; height: auto; padding-block: .53rem }
.priorities [data-filled] { background: var(--success-surface); border-color: var(--success-border); color: var(--success-foreground) }
</style>
