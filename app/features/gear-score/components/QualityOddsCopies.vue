<script setup>
import { MinusIcon, PlusIcon } from '@lucide/vue'
import { computed, ref } from 'vue'
import { getChanceForCopies, getStartsForConfidence } from '../score-calculation.js'
import { formatProbability } from '../helpers.js'
import { formatCount } from '../quality-format.js'

const props = defineProps({ odds: { type: Object, required: true } })
const copies = ref('5')
const valid = computed(() => /^\d+$/.test(copies.value) && Number.isSafeInteger(Number(copies.value)) && Number(copies.value) > 0)
const chance = computed(() => valid.value ? getChanceForCopies(props.odds.totalChance, Number(copies.value)) : 0)
// Even thousands of attempts cannot guarantee a hit if a single copy can miss.
const chanceText = computed(() => chance.value === 1 && props.odds.totalChance < 1
  ? '>99.9%' : formatProbability(chance.value))
const goals = computed(() => [50, 90, 95].map(percent => ({
  percent, count: getStartsForConfidence(props.odds.totalChance, percent / 100),
})))
</script>

<template>
  <section class="flex flex-col gap-3" aria-labelledby="quality-copies-title">
    <h3 id="quality-copies-title" class="copies-heading">Chance with multiple copies</h3>
    <div class="copy-estimate">
      <Field class="gap-1" :data-invalid="!valid || undefined">
        <Label for="quality-copies">Copies available</Label>
        <InputGroup class="copy-counter">
          <InputGroupInput
            id="quality-copies" v-model="copies" inputmode="numeric" class="text-center"
            :aria-invalid="!valid" :aria-describedby="!valid ? 'copy-error' : undefined"
            @focus="$event.target.select()"
          />
          <InputGroupAddon>
            <InputGroupButton size="icon-sm" aria-label="One fewer copy" :disabled="!valid || Number(copies) <= 1" @click="copies = String(Number(copies) - 1)">
              <MinusIcon />
            </InputGroupButton>
          </InputGroupAddon>
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-sm" aria-label="One more copy" :disabled="!valid || Number(copies) >= Number.MAX_SAFE_INTEGER" @click="copies = String(Number(copies) + 1)">
              <PlusIcon />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </Field>
      <div class="min-w-0">
        <div class="flex flex-wrap items-center justify-between gap-x-2" aria-live="polite" aria-atomic="true">
          <span>At least one hit</span>
          <strong class="copy-chance">{{ valid ? chanceText : '—' }}</strong>
        </div>
        <Progress aria-label="Chance of at least one hit" :model-value="chance * 100" :get-value-label="() => valid ? chanceText : 'Unavailable'" />
      </div>
    </div>
    <p v-if="!valid" class="text-sm text-destructive" role="alert" id="copy-error">Enter a whole number of copies greater than zero.</p>
    <p class="text-sm text-muted-foreground">Each copy starts with the same entered rolls. Select a chance below to try the required number of copies.</p>
    <div class="grid grid-cols-3 gap-2">
      <Button
        v-for="goal in goals" :key="goal.percent" type="button" variant="outline" class="copy-goal"
        :disabled="!Number.isSafeInteger(goal.count)" :title="goal.count?.toLocaleString('en-US') + ' copies'"
        :aria-label="'Use ' + goal.count + ' copies for at least a ' + goal.percent + '% chance'"
        @click="copies = String(goal.count)"
      >
        <span>{{ goal.percent }}%</span>
        <strong>{{ goal.count != null && goal.count < 1e6 ? goal.count.toLocaleString('en-US') : formatCount(goal.count) }}</strong>
        <span>{{ goal.count === 1 ? 'copy' : 'copies' }}</span>
      </Button>
    </div>
  </section>
</template>

<style scoped>
.copies-heading { font: 600 1.24rem/1.2 var(--font-heading) }
.copy-estimate {
  display: grid;
  align-items: center;
  gap: .75rem 1.5rem;
  background: var(--info-surface);
  border: 1px solid var(--info-border);
  border-radius: 1rem;
  padding: 1rem;
}
.copy-counter {
  border-width: 1.5px;
  background: var(--card);
  height: 2.75rem;
  border-radius: .8rem;
}
.copy-counter:not(:has(:focus-visible,[aria-invalid=true])) { border-color: var(--border) }
.copy-counter :deep([data-slot=input-group-addon]) { margin: 0; padding: .2rem }
.copy-counter :deep(input) { padding-inline: 0; font-weight: 800; font-size: 1rem }
.copy-chance {
  font: 600 1.8rem/1.5 var(--font-heading);
  color: var(--info-foreground);
}
.copy-goal {
  display: flex;
  flex-direction: column;
  gap: .2rem;
  height: auto;
  min-width: 0;
  padding: .75rem .2rem;
  color: var(--muted-foreground);
  background: var(--card);
  border: 1.5px solid var(--border);
  border-radius: 1rem;
  font-size: .8rem;
}
.copy-goal strong { color: var(--foreground); font-size: clamp(.875rem, 4.8cqi, 1.18rem) }
.copy-goal:hover { background: var(--accent); border-color: var(--outline) }
@container quality (width >= 33rem) {
  .copy-estimate { grid-template-columns: 1fr 1.25fr }
  .copy-goal { flex-direction: row; gap: .45rem; padding-block: 1rem }
}
</style>
