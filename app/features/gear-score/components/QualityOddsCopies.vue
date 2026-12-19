<script setup>
import { computed, ref } from 'vue'
import { getChanceForCopies, getStartsForConfidence } from '../score-calculation.js'
import { formatProbability } from '../helpers.js'
import { formatCount } from '../quality-format.js'

const props = defineProps({ odds: { type: Object, required: true } })
const copies = ref('5')
const valid = computed(() => /^\d+$/.test(copies.value) && Number.isSafeInteger(Number(copies.value)) && Number(copies.value) > 0)
const chance = computed(() => getChanceForCopies(props.odds.totalChance, Number(copies.value)))
// Even thousands of attempts cannot guarantee a hit if a single copy can miss.
const chanceText = computed(() => chance.value === 1 && props.odds.totalChance < 1
  ? '>99.9%' : formatProbability(chance.value))
const goals = computed(() => [50, 90, 95].map(percent => ({
  percent, count: getStartsForConfidence(props.odds.totalChance, percent / 100),
})))
</script>

<template>
  <section class="space-y-2" aria-labelledby="quality-copies-title">
    <div class="flex flex-wrap items-baseline justify-between gap-1">
      <h3 id="quality-copies-title" class="font-bold">Chance with multiple copies</h3>
      <span class="text-[13px] text-muted-foreground">Each copy starts with the same entered rolls.</span>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-inset p-3">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <div class="space-y-1">
          <label class="block text-[13px] font-medium" for="quality-copies">Copies available</label>
          <Input
            id="quality-copies" v-model="copies" inputmode="numeric" class="h-9 border-border bg-card text-base font-semibold"
            :style="{ width: Math.max(6.5, String(copies).length * 0.75 + 2) + 'rem', maxWidth: '12rem' }"
            :aria-invalid="!valid" @focus="$event.target.select()"
          />
        </div>
        <div aria-live="polite" aria-atomic="true">
          <span class="block text-[13px]">At least one hit</span>
          <span class="block text-2xl leading-9 font-bold tracking-tight text-primary">{{ valid ? chanceText : '—' }}</span>
        </div>
      </div>
      <div class="w-full space-y-1.5 @min-[34rem]/quality:w-auto">
        <p class="text-[13px] font-medium">Copies needed for each chance</p>
        <div class="grid grid-cols-3 gap-1.5">
          <Button
            v-for="goal in goals" :key="goal.percent" type="button" variant="outline" size="sm"
            class="h-auto min-h-9 flex-wrap gap-x-2 gap-y-0 bg-card px-1.5 py-1 @min-[34rem]/quality:px-2.5"
            :disabled="!Number.isSafeInteger(goal.count)" :title="goal.count?.toLocaleString('en-US') + ' copies'"
            :aria-label="'Use ' + goal.count + ' copies for a ' + goal.percent + '% chance'"
            @click="copies = String(goal.count)"
          >
            <span class="text-[13px] text-muted-foreground">{{ goal.percent }}%</span>
            <strong>{{ goal.count != null && goal.count < 1e6 ? goal.count.toLocaleString('en-US') : formatCount(goal.count) }}</strong>
          </Button>
        </div>
      </div>
    </div>
    <p v-if="!valid" class="text-sm text-destructive" role="alert">Enter a whole number of copies greater than zero.</p>
  </section>
</template>
