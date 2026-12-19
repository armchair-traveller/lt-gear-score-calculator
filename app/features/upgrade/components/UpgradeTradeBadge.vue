<script setup>
defineProps({ sealable: Boolean })
</script>

<template>
  <Badge
    class="upgrade-trade" variant="outline" :data-sealable="sealable"
    :title="sealable ? 'Seal this item before trading it.' : undefined"
  >
    {{ sealable ? 'Tradable' : 'Untradable' }}
  </Badge>
</template>
