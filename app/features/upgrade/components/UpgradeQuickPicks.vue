<script setup>
import { SearchIcon } from '@lucide/vue'
import { computed } from 'vue'
import { useUpgradePlannerContext } from '@/features/upgrade/context.js'
import UpgradeMaterialStrip from './UpgradeMaterialStrip.vue'
import UpgradeItemIcon from './UpgradeItemIcon.vue'

const {
  selectedItem,
  recentItems,
  suggestedItems,
  openItemPicker,
  selectItem,
} = useUpgradePlannerContext()

const quickItems = computed(() => {
  const items = []
  for (const item of [...recentItems.value, ...suggestedItems.value]) {
    if (item.value === selectedItem.value?.value || items.some(entry => entry.value === item.value)) {
      continue
    }
    items.push(item)
  }
  return items.slice(0, 4)
})

const hasRecentAlternatives = computed(() =>
  recentItems.value.some(item => item.value !== selectedItem.value?.value),
)
</script>

<template>
  <section class="upgrade-quick-picks" aria-labelledby="upgrade-quick-picks-title">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 id="upgrade-quick-picks-title" class="mt-1 font-heading text-xl tracking-tight">
          {{ hasRecentAlternatives ? 'Recent and related items' : 'Related items' }}
        </h2>
      </div>
      <Button variant="outline" @click="openItemPicker">
        <SearchIcon data-icon="inline-start" />
        Browse all items
      </Button>
    </div>

    <div class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Button
        v-for="item in quickItems"
        :key="item.value"
        variant="outline"
        class="upgrade-pick-button h-auto min-w-0 justify-start"
        :aria-label="`Plan upgrades for ${item.name}`"
        @click="selectItem(item.value)"
      >
        <UpgradeItemIcon :item="item" />
        <span class="flex min-w-0 flex-1 flex-col gap-1 text-left">
          <strong class="whitespace-normal">{{ item.name }}</strong>
          <span class="truncate text-sm text-muted-foreground">
            {{ item.summary.farm }}
          </span>
          <UpgradeMaterialStrip :item="item" compact />
        </span>
      </Button>
    </div>
  </section>
</template>
