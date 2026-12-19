<script setup>
import { RotateCcwIcon, SparklesIcon, Undo2Icon } from '@lucide/vue'

import GearStatPriorities from './GearStatPriorities.vue'

const {
  inputValueMode, lineEnchantLevels,
  statType, statInput, statPickerOpen, statOptions,
  isStatSelectedOnOtherLine, selectStatType, setInputValueMode,
  getStatStep, getInputMaxValue, clearStatInputs, fillExample,
  canUndoClear, undoClear, isInputOverMax, getLineMaxSummaryText,
} = useGearScoreCalculatorContext()
</script>

<template>
  <Card class="parade-card enchants">
    <CardHeader>
      <CardTitle><h2>Enchant lines</h2></CardTitle>
      <CardAction>
        <ToggleGroup
          :model-value="inputValueMode"
          class="lab-switch" type="single" :spacing="1" aria-label="Input format"
          @update:model-value="setInputValueMode"
        >
          <ToggleGroupItem value="value" aria-label="Actual values">Value</ToggleGroupItem>
          <ToggleGroupItem value="percent" aria-label="Percent of max">% of max</ToggleGroupItem>
        </ToggleGroup>
      </CardAction>
    </CardHeader>
    <CardContent>
      <GearStatLinesEditor
        :stat-types="statType"
        :stat-inputs="statInput"
        :stat-options="statOptions"
        :picker-open="statPickerOpen"
        :get-stat-step="getStatStep"
        :get-max-value="getInputMaxValue"
        :value-mode="inputValueMode"
        :line-levels="lineEnchantLevels"
        value-placeholder="—"
        :get-line-max-summary-text="getLineMaxSummaryText"
        :is-input-over-max="isInputOverMax"
        :is-stat-selected-on-other-line="isStatSelectedOnOtherLine"
        @select-stat="selectStatType"
        @update-input="(index, value) => statInput[index] = value"
        @update-picker-open="(index, value) => statPickerOpen[index] = value"
      />
    </CardContent>
    <CardFooter class="justify-between">
      <GearStatPriorities />
      <Button v-if="canUndoClear" variant="ghost" @click="undoClear">
        <Undo2Icon data-icon="inline-start" /> Undo clear
      </Button>
      <Button v-else-if="statInput.every(value => !Number(value))" variant="ghost" @click="fillExample">
        <SparklesIcon data-icon="inline-start" /> Try example
      </Button>
      <Button v-else variant="ghost" @click="clearStatInputs">
        <RotateCcwIcon data-icon="inline-start" /> Clear
      </Button>
    </CardFooter>
  </Card>
</template>
