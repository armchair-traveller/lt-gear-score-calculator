<script setup>
useHead({
  title: 'LaTale Enchant Calculator',
})

const calculator = useGearScoreCalculator()
provideGearScoreCalculator(calculator)
</script>

<template>
  <div class="parade-route">
    <GearScoreHeader />

    <main
      id="main-content"
      data-route-main="/"
      tabindex="-1"
      class="parade-workspace calculator-layout"
    >
      <GearEquipmentPanel />
      <GearScoreInputPanel />
      <GearScoreResultsPanel />
    </main>

    <GearCatalogSheet />
    <SnapshotDialog />
    <DisclaimerDialog />
  </div>
</template>
