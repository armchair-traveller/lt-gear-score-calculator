<script setup>
import { BookOpenIcon, RotateCcwIcon, SparklesIcon } from '@lucide/vue'

const {
  gearType, pieceType, inputValueMode, lineEnchantLevels,
  statType, statInput, statPickerOpen, statOptions, currentRecommendations,
  isStatSelectedOnOtherLine, selectStatType, setInputValueMode,
  getStatStep, getInputMaxValue, clearStatInputs, fillExample,
  getSelectedRating, getMaxRating, isInputOverMax, getLineMaxSummaryText,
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
      <Dialog>
        <DialogTrigger as-child>
          <Button variant="link"><BookOpenIcon data-icon="inline-start" /> Stat priorities</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Stat priorities</DialogTitle>
            <DialogDescription>{{ pieceType }} · {{ gearType }}</DialogDescription>
          </DialogHeader>
          <dl v-if="currentRecommendations" class="flex flex-col gap-2">
            <dt class="font-bold">Main</dt>
            <dd>{{ currentRecommendations.main.join(' · ') }}</dd>
            <dt class="font-bold">Secondary</dt>
            <dd>{{ currentRecommendations.secondary.join(' · ') }}</dd>
          </dl>
          <Separator />
          <p>At maximum rolls, these stats give a {{ getSelectedRating().toFixed(2) }}% damage rating.
            The benchmark for this piece is {{ getMaxRating().toFixed(2) }}%.</p>
        </DialogContent>
      </Dialog>
      <Button v-if="statInput.every(value => !Number(value))" variant="ghost" @click="fillExample">
        <SparklesIcon data-icon="inline-start" /> Try example
      </Button>
      <Button v-else variant="ghost" @click="clearStatInputs">
        <RotateCcwIcon data-icon="inline-start" /> Clear
      </Button>
    </CardFooter>
  </Card>
</template>
