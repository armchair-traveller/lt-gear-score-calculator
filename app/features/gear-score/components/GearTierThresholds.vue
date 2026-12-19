<script setup>
defineProps({
  rows: { type: Array, required: true },
  activeTier: { type: String, default: '' },
})
const { getTierClass } = useGearScoreCalculatorContext()
const columns = ['Single', 'Duo', 'Trio', 'Quad']
const column = ref('Trio')
</script>

<template>
  <div class="thresholds">
    <p class="text-sm text-muted-foreground">
      Overall tiers use the five-line threshold (Penta). Compare it with the same tier on fewer lines.
    </p>
    <ToggleGroup
      :model-value="column" :spacing="1" type="single" class="lab-switch"
      aria-label="Compare Penta with" @update:model-value="choice => choice && (column = choice)"
    >
      <ToggleGroupItem v-for="key in columns" :key="key" :value="key">{{ key }}</ToggleGroupItem>
    </ToggleGroup>
    <Table container-class="border" class="motion-tabular">
      <TableHeader>
        <TableRow>
          <TableHead>Tier</TableHead>
          <TableHead>Score</TableHead>
          <TableHead>Penta</TableHead>
          <TableHead v-for="key in columns" :key="key" :class="{ alternative: column !== key }">{{ key }}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="row in rows" :key="row.tier" :aria-current="row.tier === activeTier || undefined">
          <TableCell><Badge variant="outline" :class="getTierClass(row.tier)">{{ row.tier }}</Badge></TableCell>
          <TableCell>{{ row.Score.replaceAll(' - ', '–') }}</TableCell>
          <TableCell class="font-extrabold">{{ row.Penta }}</TableCell>
          <TableCell v-for="key in columns" :key="key" :class="{ alternative: column !== key }">{{ row[key] }}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </div>
</template>

<style scoped>
.thresholds { display: grid; gap: .75rem; container-type: inline-size; grid-template-columns: minmax(0,1fr) }
.thresholds tr[aria-current=true] { background: var(--tint) }
.thresholds :is(th,td) { text-align: center; padding: .45rem }
.lab-switch { display: none }
@container (width < 34rem) {
  .lab-switch { display: flex; width: 100% }
  .lab-switch button { flex: 1; padding-inline: .1rem; font-size: .8rem }
  .thresholds :is(th,td) { font-size: .8rem; padding-inline: .2rem }
  .thresholds .alternative { display: none }
}
</style>
