<script setup>
import { computed } from 'vue'
import { CheckIcon, MapPinIcon, UsersIcon } from '@lucide/vue'
import { getMaterial } from '../materials.js'
import { useUpgradePlannerContext } from '../context.js'
import MaterialIcon from './MaterialIcon.vue'
import UpgradeItemIcon from './UpgradeItemIcon.vue'

const { inspected, plan, formatNumber, availableItems, selectedItem, selectItem, setOwned } = useUpgradePlannerContext()
const material = computed(() => getMaterial(inspected.value))
const supply = computed(() => plan.value.supplies.find(entry => entry.name === inspected.value))
const related = computed(() => availableItems.filter(item =>
  item !== selectedItem.value && item.materials.includes(inspected.value),
))
const accuracy = computed(() => Object.entries(material.value.dungeon.accuracy)
  .filter(([difficulty]) => !material.value.difficulty || +difficulty === material.value.difficulty))
function markReady() {
  setOwned(inspected.value, supply.value.needed)
  inspected.value = null
}
function switchTo(item) {
  inspected.value = null
  selectItem(item.value)
}
</script>

<template>
  <Dialog :open="!!inspected" @update:open="open => { if (!open) inspected = null }">
    <DialogContent v-if="material && supply" class="material-detail tool-dialog">
      <DialogHeader>
        <div class="material-art"><MaterialIcon :name="material.name" decorative /></div>
        <DialogTitle>{{ material.name }}</DialogTitle>
        <DialogDescription>{{ material.description }}</DialogDescription>
      </DialogHeader>
      <div class="material-location">
        <strong><MapPinIcon /> {{ material.source }}</strong>
        <span><UsersIcon /> Up to {{ material.dungeon.partySize }} players</span>
        <p>Recommended accuracy</p>
        <dl>
          <div v-for="[level, value] of accuracy" :key="level">
            <dt>D{{ level }}</dt><dd>{{ value }}</dd>
          </div>
        </dl>
      </div>
      <div class="material-balance">
        <span><strong>{{ formatNumber(supply.owned) }}</strong> owned</span>
        <span><strong>{{ formatNumber(supply.needed) }}</strong> needed</span>
        <span v-if="supply.remaining > material.stackLimit">
          {{ Math.ceil(supply.remaining / material.stackLimit) }} stacks to collect
          (up to {{ formatNumber(material.stackLimit) }} each)
        </span>
        <Button v-if="supply.remaining" variant="outline" @click="markReady">
          <CheckIcon /> Set owned to {{ formatNumber(supply.needed) }}
        </Button>
      </div>
      <div v-if="related.length" class="material-related">
        <h3>Also used for</h3>
        <Button v-for="item in related" :key="item.value" variant="ghost" @click="switchTo(item)">
          <UpgradeItemIcon :item="item" />{{ item.name }}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
