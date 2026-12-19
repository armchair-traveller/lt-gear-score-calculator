<script setup>
import { computed } from 'vue'
import { calculateUpgradePlan, formatUpgradeNumber } from '../calculation.js'
import MaterialIcon from './MaterialIcon.vue'

const props = defineProps({
  item: { type: Object, required: true },
  compact: Boolean,
})
const recipe = computed(() => calculateUpgradePlan({ item: props.item }))
</script>

<template>
  <span v-if="recipe.supplies.length" class="upgrade-material-strip">
    <span
      v-for="supply in recipe.supplies" :key="supply.name"
      :title="supply.name + ' × ' + formatUpgradeNumber(supply.needed)"
    >
      <MaterialIcon :name="supply.name" />
      <template v-if="!compact">{{ formatUpgradeNumber(supply.needed) }}</template>
    </span>
  </span>
</template>
