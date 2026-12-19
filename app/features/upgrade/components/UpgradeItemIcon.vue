<script setup>
import { computed } from 'vue'
import { LockKeyholeIcon } from '@lucide/vue'
import { getUpgradeIconStyle } from '../item-icons.js'

const props = defineProps({ item: { type: Object, required: true } })
const icon = computed(() => getUpgradeIconStyle(props.item.value))
</script>

<template>
  <span class="upgrade-item-icon relative" aria-hidden="true">
    <span :style="icon" />
    <LockKeyholeIcon
      v-if="item.disabled || !item.rows?.length"
      class="absolute -right-1 -bottom-1 size-5 rounded-full bg-foreground p-1 text-background"
    />
  </span>
</template>
