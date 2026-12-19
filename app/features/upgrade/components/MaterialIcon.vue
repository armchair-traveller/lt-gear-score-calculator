<script setup>
import { computed } from 'vue'
import { getMaterial } from '../materials.js'

const props = defineProps({
  name: { type: String, required: true },
  decorative: Boolean,
})
const item = computed(() => getMaterial(props.name))
</script>

<template>
  <img
    class="material-icon" :src="item.icon" :alt="decorative ? '' : name"
    :title="decorative ? undefined : name" width="128" height="128"
  >
</template>
