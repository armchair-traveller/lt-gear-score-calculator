<script setup>
import { computed } from 'vue'
import { CheckIcon, CircleAlertIcon, InfoIcon, MapPinIcon, PackageOpenIcon, RotateCcwIcon, Undo2Icon } from '@lucide/vue'
import { useUpgradePlannerContext } from '../context.js'
import { getMaterial } from '../materials.js'
import MaterialIcon from './MaterialIcon.vue'

const {
  selectedItem, plan, inventory, inventoryInvalid, ownedMaterialsInvalid, quantityInvalid,
  setOwned, normalizeOwnedMaterials, inspected, formatNumber, formatFee, resetStock,
  undoStock, targetLevel,
} = useUpgradePlannerContext()
const invalid = computed(() => quantityInvalid.value || ownedMaterialsInvalid.value)
const canUseStock = computed(() => plan.value.reachableLevel > plan.value.currentLevel && !plan.value.covered)
const canReset = computed(() => inventory.value.some(amount => Number(amount)) || ownedMaterialsInvalid.value)
const next = computed(() => plan.value.nextStep)
</script>

<template>
  <section class="upgrade-inventory" aria-labelledby="materials-heading">
    <div class="stock-heading">
      <h2 id="materials-heading"><PackageOpenIcon /> Materials</h2>
      <Button v-if="undoStock" variant="ghost" size="sm" @click="resetStock">
        <Undo2Icon /> Undo reset
      </Button>
      <Button v-else variant="ghost" size="sm" :disabled="!canReset" @click="resetStock">
        <RotateCcwIcon /> Reset stock
      </Button>
    </div>
    <div class="stock-legend" aria-hidden="true">
      <span>Material &amp; source</span><span>Needed</span><span>Owned</span><span>To collect</span>
    </div>
    <div class="stock-fields">
      <div
        v-for="(resource, index) in plan.supplies"
        :key="resource.name" class="stock-line" :data-ready="!resource.remaining && !invalid || undefined"
      >
        <button
          type="button" class="stock-description" :aria-label="'Details for ' + resource.name"
          aria-haspopup="dialog" @click="inspected = resource.name"
        >
          <span class="material-art"><MaterialIcon :name="resource.name" decorative /></span>
          <span>
            <strong>{{ resource.name }} <InfoIcon /></strong>
            <span class="stock-source"><MapPinIcon />{{ getMaterial(resource.name).source }}</span>
          </span>
        </button>
        <span class="stock-number"><small>Needed</small>{{ formatNumber(resource.needed) }}</span>
        <label class="stock-owned">
          <small>Owned</small>
          <Input
            :id="'upgrade-owned-' + index" :model-value="inventory[index]"
            type="number" min="0" inputmode="numeric"
            :aria-label="resource.name + ' owned'"
            :aria-invalid="inventoryInvalid[index] || undefined"
            :aria-describedby="inventoryInvalid[index] ? 'upgrade-owned-error' : undefined"
            @update:model-value="setOwned(resource.name, $event)"
            @focus="$event.target.select()" @blur="normalizeOwnedMaterials(index)"
          />
        </label>
        <span class="stock-number stock-missing">
          <small>To collect</small>
          <span v-if="inventoryInvalid[index]">—</span>
          <span v-else-if="resource.remaining">{{ formatNumber(resource.remaining) }}</span>
          <span v-else class="stock-ready"><CheckIcon /> Ready</span>
        </span>
        <Progress
          :model-value="Math.min(100, resource.owned / resource.needed * 100)"
          :aria-label="resource.name + ' in stock'"
        />
      </div>
    </div>
    <FieldError v-if="ownedMaterialsInvalid" id="upgrade-owned-error">
      Enter a non-negative whole number within the supported range.
    </FieldError>
  </section>
  <div class="stock-next" :data-covered="plan.covered && !invalid || undefined">
    <strong v-if="invalid"><CircleAlertIcon /> Check your inputs.</strong>
    <template v-else-if="plan.covered">
      <strong><CheckIcon /> Materials ready for {{ plan.to }}</strong>
      <span v-if="plan.requiredFeeMillions">{{ formatFee(plan.requiredFeeMillions) }} Ely required</span>
      <span v-else>No Ely fee</span>
    </template>
    <template v-else-if="next">
      <div>
        <strong>{{ canUseStock ? 'Stock covers +' + plan.reachableLevel : 'Next upgrade' }}</strong>
        <p>To reach {{ next.label }}</p>
      </div>
      <div class="next-needs">
        <button
          v-for="resource in next.shortages" :key="resource.name" type="button"
          :aria-label="formatNumber(resource.remaining) + ' ' + resource.name + ' to collect'"
          aria-haspopup="dialog" @click="inspected = resource.name"
        >
          <MaterialIcon :name="resource.name" />{{ formatNumber(resource.remaining) }}
        </button>
        <span v-if="next.runningFeeMillions">{{ formatFee(next.runningFeeMillions) }} Ely total</span>
      </div>
      <Button v-if="canUseStock" size="sm" variant="outline" @click="targetLevel = String(plan.reachableLevel)">
        Target +{{ plan.reachableLevel }} instead
      </Button>
    </template>
  </div>
  <p v-if="selectedItem.note" class="upgrade-explainer">{{ selectedItem.note }}</p>
</template>
