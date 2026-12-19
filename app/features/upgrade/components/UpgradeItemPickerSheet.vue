<script setup>
import {
  CheckIcon,
  MapPinIcon,
} from '@lucide/vue'
import { useUpgradePlannerContext } from '@/features/upgrade/context.js'
import { getUpgradeSearchText, matchesUpgradeSearch } from '../materials.js'
import UpgradeMaterialStrip from './UpgradeMaterialStrip.vue'
import UpgradeItemIcon from './UpgradeItemIcon.vue'
import UpgradeTradeBadge from './UpgradeTradeBadge.vue'

const {
  itemPickerOpen,
  selectedItem,
  availableItems,
  catalogGroups,
  selectItem,
  focusSelection,
} = useUpgradePlannerContext()
</script>

<template>
  <Sheet v-model:open="itemPickerOpen">
    <SheetContent
      side="right"
      @close-auto-focus="focusSelection"
      class="tool-sheet upgrade-catalog-sheet gap-0 p-0 data-[side=right]:!w-full sm:data-[side=right]:!max-w-[640px]"
    >
      <SheetHeader class="border-b px-5 py-5 pr-14">
        <SheetTitle>Choose an upgrade item</SheetTitle>
        <SheetDescription>
          Search {{ availableItems.length }} upgrades by item, material, trade status, location or quarter.
        </SheetDescription>
      </SheetHeader>

      <Command
        :model-value="selectedItem.value"
        :filter="matchesUpgradeSearch"
        class="min-h-0 flex-1 rounded-none p-3"
        aria-label="Upgrade item catalog"
      >
        <CommandInput
          aria-label="Search upgrade items"
          placeholder="Search items, materials or dungeons…"
        />
        <CommandList class="mt-2 max-h-none flex-1">
          <CommandEmpty>No upgrade items match that search.</CommandEmpty>

          <CommandGroup
            v-for="group in catalogGroups"
            :key="group.label"
            :heading="group.label"
          >
            <CommandItem
              v-for="item in group.items"
              :key="item.value"
              :value="item.value"
              :text-value="getUpgradeSearchText(item)"
              :disabled="item.disabled || !item.rows?.length"
              :data-current="selectedItem.value === item.value || undefined"
              class="mb-1 items-start py-3"
              @select="selectItem(item.value)"
            >
              <UpgradeItemIcon :item="item" />

              <span class="min-w-0 flex-1">
                <span class="flex items-start gap-2">
                  <strong class="min-w-0 flex-1 text-base leading-snug">
                    {{ item.name }}
                  </strong>
                  <CheckIcon
                    v-if="selectedItem.value === item.value"
                    class="mt-0.5 text-primary"
                  />
                </span>
                <span class="mt-1 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                  <MapPinIcon />
                  <span class="truncate">{{ item.summary.farm }}</span>
                </span>
                <span class="mt-2 flex flex-wrap gap-1.5">
                  <UpgradeTradeBadge v-if="!item.sealable" />
                  <Badge variant="secondary">
                    {{ item.transition?.join(' → ') || (item.disabled ? 'Unconfirmed' : `Max ${item.summary.max}`) }}
                  </Badge>
                </span>
                <UpgradeMaterialStrip :item="item" />
              </span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>

      <SheetFooter class="border-t px-5 py-3 text-xs text-muted-foreground">
        Counts are for one item. Ascension and conversion entries show only the final step.
      </SheetFooter>
    </SheetContent>
  </Sheet>
</template>
