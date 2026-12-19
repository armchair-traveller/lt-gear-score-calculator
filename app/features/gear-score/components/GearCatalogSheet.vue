<script setup>
import { ArrowLeftIcon, ArrowRightIcon, BackpackIcon, ChevronRightIcon, SearchIcon, XIcon } from '@lucide/vue'
import GearTierThresholds from './GearTierThresholds.vue'
import { formatRange } from '@/features/gear-score/helpers.js'
import { getBaseEnchantLevel } from '@/utils/gear.js'

const {
  gearType,
  pieceType,
  highlightedPiece,
  gearSheetOpen,
  gearCategories,
  highlightedStats,
  highlightedItem,
  highlightedTierRows,
  highlightedTraitRows,
  getPieceNames,
  getItemImage,
  getAsset,
  setGear,
  getFinalUpgrade,
  hasDraft,
} = useGearScoreCalculatorContext()

function formatPotential(stat) {
  const ranges = highlightedItem.value.Stats[stat].Upgrades.map(([min, max]) => formatRange(min, max, stat))
  if (new Set(ranges).size === 1) return ranges[0]
  const base = getBaseEnchantLevel(highlightedPiece.value[0])
  return ranges.map((value, index) => `Lv.${base + index + 1} +${value}`).join(' · ')
}
const query = ref('')
const inspecting = ref(false)
const catalog = computed(() => {
  const terms = query.value.toLowerCase().trim().split(/\s+/)
  return gearCategories.value.map(category => ({
    category,
    pieces: getPieceNames(category).filter(piece =>
      terms.every(term => (category + ' ' + piece).toLowerCase().includes(term)),
    ),
  })).filter(group => group.pieces.length)
})
function preview(category, piece) {
  highlightedPiece.value = [category, piece]
}
function inspect(category, piece) {
  preview(category, piece)
  inspecting.value = true
  nextTick(() => document.getElementById('catalog-details')?.focus())
}
watch(gearSheetOpen, open => {
  if (!open) return
  query.value = ''
  inspecting.value = false
  preview(gearType.value, pieceType.value)
})
watch(catalog, groups => {
  if (groups.length && !groups.some(group =>
    group.category === highlightedPiece.value[0] && group.pieces.includes(highlightedPiece.value[1]),
  )) preview(groups[0].category, groups[0].pieces[0])
})
</script>

<template>
  <Sheet v-model:open="gearSheetOpen">
    <SheetContent side="right" class="tool-sheet catalog data-[side=right]:w-full sm:data-[side=right]:max-w-5xl">
      <SheetHeader>
        <SheetTitle><BackpackIcon /> Gear catalog</SheetTitle>
        <SheetDescription>Choose a piece or inspect its enchant options.</SheetDescription>
      </SheetHeader>

      <div class="catalog-body" :data-inspecting="inspecting">
        <section class="browse">
          <InputGroup>
            <InputGroupInput v-model="query" aria-label="Search gear" placeholder="Search gear or level" />
            <InputGroupAddon><SearchIcon /></InputGroupAddon>
            <InputGroupAddon v-if="query" align="inline-end">
              <InputGroupButton size="icon-sm" aria-label="Clear search" @click="query = ''"><XIcon /></InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          <div class="catalog-list">
            <Empty v-if="!catalog.length">
              <EmptyHeader>
                <EmptyTitle>No matching gear</EmptyTitle>
                <EmptyDescription>Try a slot like Boots or a level like 9999.</EmptyDescription>
              </EmptyHeader>
            </Empty>
            <div v-for="{ category, pieces } in catalog" :key="category">
              <h3>{{ category }}</h3>
              <div v-for="piece in pieces" :key="piece" class="gear-option">
                <Button
                  variant="outline" :aria-pressed="gearType === category && pieceType === piece"
                  :data-preview="category === highlightedPiece[0] && piece === highlightedPiece[1]"
                  @click="setGear(category, piece)" @focus="preview(category, piece)"
                  @mouseenter="preview(category, piece)"
                >
                  <img class="gear-sprite size-8" :src="getItemImage(piece, category)" alt="">
                  {{ piece }}
                  <span v-if="hasDraft(category, piece)">Draft</span>
                </Button>
                <Button
                  variant="ghost" size="icon-lg" :aria-label="'Inspect ' + piece + ' ' + category"
                  class="inspect" @click="inspect(category, piece)"
                >
                  <ChevronRightIcon />
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section v-if="catalog.length" id="catalog-details" tabindex="-1" class="inspect-panel">
          <Button variant="ghost" class="inspect self-start" @click="inspecting = false">
            <ArrowLeftIcon data-icon="inline-start" /> All gear
          </Button>
          <div class="tool-banner">
            <img class="size-12 shrink-0 object-contain" :src="getItemImage(highlightedPiece[1], highlightedPiece[0])" alt="">
            <div>
              <strong>{{ highlightedPiece[1] }} · {{ highlightedPiece[0] }}</strong>
              <p>Max rating {{ highlightedItem?.DI.toFixed(2) }}% · {{ getFinalUpgrade(highlightedPiece[0]) || 'No final upgrade' }}</p>
            </div>
          </div>
          <Button variant="default" class="inspect" @click="setGear(...highlightedPiece)">
            Use this piece <ArrowRightIcon data-icon="inline-end" />
          </Button>
          <Tabs default-value="enchants" class="min-w-0 gap-3">
            <TabsList class="tool-tabs" aria-label="Equipment details">
              <TabsTrigger value="enchants">Enchants</TabsTrigger>
              <TabsTrigger value="tiers">Tiers</TabsTrigger>
              <TabsTrigger value="traits">Traits</TabsTrigger>
            </TabsList>
            <TabsContent value="enchants" class="motion-tab-panel m-0">
              <Table container-class="border" class="option-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Stat</TableHead>
                    <TableHead>Max</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead v-if="getFinalUpgrade(highlightedPiece[0])">Potential</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="stat in highlightedStats" :key="stat">
                    <TableCell>{{ stat }}</TableCell>
                    <TableCell>{{ highlightedItem.Stats[stat].Value }}</TableCell>
                    <TableCell>{{ highlightedItem.Stats[stat].DI }}%</TableCell>
                    <TableCell v-if="getFinalUpgrade(highlightedPiece[0])">{{ formatPotential(stat) }}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TabsContent>
            <TabsContent value="tiers" class="motion-tab-panel m-0 min-w-0">
              <GearTierThresholds :rows="highlightedTierRows" />
            </TabsContent>
            <TabsContent value="traits" class="motion-tab-panel m-0">
              <div v-if="highlightedTraitRows.length" class="grid gap-2">
                <div
                  v-for="trait in highlightedTraitRows"
                  :key="trait.id"
                  class="flex gap-3 rounded-lg border bg-surface-inset p-3"
                >
                  <img class="size-8 shrink-0" :src="getAsset(trait.image)" alt="">
                  <div>
                    <div class="text-sm font-medium">{{ trait.label }}</div>
                    <div class="text-sm text-muted-foreground">{{ trait.text }}</div>
                  </div>
                </div>
              </div>
              <div v-else class="rounded-lg border border-dashed bg-surface-inset p-4 text-sm text-muted-foreground">
                No special traits listed for this piece.
              </div>
            </TabsContent>
          </Tabs>
        </section>
      </div>
    </SheetContent>
  </Sheet>
</template>

<style scoped>
.catalog-body {
  display: grid; grid-template-columns: 35% minmax(0,1fr); gap: 1.35rem;
  min-height: 0; padding: 0 var(--inset) 1.5rem;
}
.browse, .inspect-panel { display: flex; flex-direction: column; min-height: 0; gap: 1rem }
.browse > [data-slot=input-group] { height: 2.75rem; background: var(--card); flex: none }
.catalog-list, .inspect-panel { overflow-y: auto; overscroll-behavior: contain; padding: .2rem .4rem .4rem .2rem }
.inspect-panel > * { flex-shrink: 0 }
.catalog-list h3 { font: 600 1.05rem var(--font-heading); margin-bottom: .5rem }
.catalog-list > div + div { margin-top: 1.35rem }
.gear-option { display: flex; align-items: center; gap: .5rem }
.gear-option + .gear-option { margin-top: .38rem }
.gear-option button:first-child {
  justify-content: start; gap: .75rem; flex: 1; font-size: .95rem; font-weight: 800;
  height: 3.18rem; border-radius: .9rem; border: 1.5px solid var(--border); background: var(--card);
}
.gear-option [data-preview=true]:first-child { border-color: var(--roll); background: var(--info-surface) }
.gear-option [aria-pressed=true]:first-child { border: 2px solid var(--outline); color: var(--ink); background: var(--sunny) }
.gear-option span { margin-left: auto; color: var(--link); font-size: .8rem }
.option-table td { white-space: normal; overflow-wrap: anywhere }
.option-table td:first-child { font-weight: 800 }
.inspect { display: none }
@media (max-width: 52rem) {
  .catalog-body { grid-template-columns: minmax(0, 1fr) }
  [data-inspecting=false] .inspect-panel, [data-inspecting=true] .browse { display: none }
  .inspect { display: inline-flex }
  .inspect-panel .inspect { font-weight: 780; border-radius: .85rem; min-height: 2.6rem }
  .option-table :is(td,th) { font-size: .8rem; padding-inline: .34rem }
  .tool-tabs button { padding-inline: .2rem }
}
</style>
