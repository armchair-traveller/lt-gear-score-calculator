<script setup>
import {
  CheckIcon,
  ChevronDownIcon,
  XIcon,
} from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import {
  formatMaxRollPercent,
  formatStatValue,
  getMaxRollPercent,
} from '@/features/gear-score/helpers.js'
import { getRollValueAtPercent, isValidRollValue } from '../score-calculation.js'

const props = defineProps({
  lineLevels: { type: Array, default: null },
  statTypes: { type: Array, required: true },
  statInputs: { type: Array, required: true },
  statOptions: { type: Array, required: true },
  pickerOpen: { type: Array, required: true },
  getStatStep: { type: Function, required: true },
  getMaxValue: { type: Function, required: true },
  getLineMaxSummaryText: { type: Function, required: true },
  isInputOverMax: { type: Function, required: true },
  isStatSelectedOnOtherLine: { type: Function, required: true },
  disabled: { type: Boolean, default: false },
  valuePlaceholder: { type: String, default: 'Value' },
  valueMode: { type: String, default: 'value' },
})

const emit = defineEmits([
  'select-stat',
  'update-input',
  'update-picker-open',
])

const percentInputs = ref([])
const focusedInputIndex = ref(null)
const isPercentMode = computed(() => props.valueMode === 'percent')

const rollPercents = computed(() => props.statTypes.map((stat, index) =>
  getMaxRollPercent(props.statInputs[index], props.getMaxValue(stat, index), stat),
))

function hasInputValue(index) {
  const value = props.statInputs[index]
  return value !== '' && value !== null && value !== undefined
}

function formatPercent(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) {
    return ''
  }

  const rounded = Math.round((number + Number.EPSILON) * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

function getPercentFromValue(index) {
  const value = Number(props.statInputs[index])
  const maxValue = Number(props.getMaxValue(props.statTypes[index], index))
  if (!Number.isFinite(value) || !Number.isFinite(maxValue) || maxValue <= 0 || !hasInputValue(index)) {
    return ''
  }

  return formatPercent(value / maxValue * 100)
}

function getValueFromPercent(index, value) {
  if (value === '' || value === null || value === undefined || String(value).trim() === '') {
    return ''
  }

  const percent = Number(value)
  const maxValue = Number(props.getMaxValue(props.statTypes[index], index))
  if (!Number.isFinite(percent) || !Number.isFinite(maxValue) || maxValue <= 0) {
    return ''
  }

  const step = Number(props.getStatStep(props.statTypes[index])) || 1
  return getRollValueAtPercent(percent, maxValue, step)
}

function syncPercentInputs(force = false) {
  const nextInputs = percentInputs.value.slice()

  for (let index = 0; index < props.statTypes.length; index++) {
    if (force || focusedInputIndex.value !== index) {
      nextInputs[index] = getPercentFromValue(index)
    }
  }

  percentInputs.value = nextInputs
}

function getInputModelValue(index) {
  return isPercentMode.value ? (percentInputs.value[index] ?? '') : props.statInputs[index]
}

function getInputStep(index) {
  return isPercentMode.value ? 0.1 : props.getStatStep(props.statTypes[index])
}

function getInputMax(index) {
  return isPercentMode.value ? 100 : props.getMaxValue(props.statTypes[index], index) ?? undefined
}

function updateInput(index, value) {
  if (!isPercentMode.value) {
    emit('update-input', index, value)
    return
  }

  percentInputs.value[index] = value
  emit('update-input', index, getValueFromPercent(index, value))
}

function clearInput(index) {
  if (isPercentMode.value) {
    percentInputs.value[index] = ''
  }

  emit('update-input', index, '')
}

function errorText(index) {
  if (Number(props.statInputs[index]) < 0) return 'Enter a positive value or leave this line blank.'
  if (props.isInputOverMax(index)) return 'Value is over the selected level maximum.'
  const stat = props.statTypes[index]
  if (!isValidRollValue(stat, props.statInputs[index])) {
    return props.getStatStep(stat) === 1 ? 'Enter a whole number.' : 'Use one decimal place at most.'
  }
  return ''
}

function focusInput(index) {
  focusedInputIndex.value = index
}

function blurInput(index) {
  if (focusedInputIndex.value === index) {
    focusedInputIndex.value = null
  }

  if (isPercentMode.value) {
    syncPercentInputs()
  }
}

watch(
  () => props.valueMode,
  (mode) => {
    if (mode === 'percent') {
      syncPercentInputs(true)
    }
  },
  { immediate: true },
)

watch(
  () => [
    ...props.statTypes,
    ...props.statInputs,
    ...props.statTypes.map((stat, index) => props.getMaxValue(stat, index)),
  ],
  () => {
    if (isPercentMode.value) {
      syncPercentInputs()
    }
  },
)
</script>

<template>
  <FieldGroup class="stat-lines">
    <template
      v-for="(_, index) in statTypes"
      :key="`stat-line-${index}`"
    >
      <Field
        class="stat-line"
        :data-invalid="!!errorText(index) || undefined"
        :data-disabled="disabled || undefined"
      >
        <div
          role="group"
          :aria-label="`Line ${index + 1}`"
          class="line-controls"
        >
          <Popover
            :open="pickerOpen[index] || false"
            @update:open="emit('update-picker-open', index, $event)"
          >
            <PopoverTrigger as-child>
              <Button
                :id="`stat-${index}`"
                variant="ghost"
                role="combobox"
                :disabled="disabled"
                :aria-label="`Line ${index + 1} stat`"
                :aria-expanded="pickerOpen[index] || false"
                class="stat-selector"
                :title="getLineMaxSummaryText(index)"
              >
                <span v-if="lineLevels">Lv.{{ lineLevels[index] }}</span>
                <span>{{ statTypes[index]?.replaceAll('/', '/\u200b') || 'Select stat…' }}</span>
                <ChevronDownIcon data-icon="inline-end" />
              </Button>
            </PopoverTrigger>
            <PopoverContent class="w-[max(16rem,var(--reka-popover-trigger-width))] gap-0 p-0" align="start">
              <Command :model-value="statTypes[index]" highlight-on-hover>
                <CommandInput placeholder="Search stat..." />
                <ScrollArea type="always" class="max-h-72">
                  <CommandList class="max-h-none overflow-visible pr-3">
                    <CommandEmpty>No stat found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        v-for="stat in statOptions"
                        :key="stat"
                        :value="stat"
                        :text-value="stat"
                        :disabled="isStatSelectedOnOtherLine(stat, index)"
                        @select="emit('select-stat', index, stat)"
                      >
                        <CheckIcon
                          :class="[
                            'size-4',
                            statTypes[index] === stat ? 'opacity-100' : 'opacity-0',
                          ]"
                        />
                        <span class="truncate">{{ stat }}</span>
                      </CommandItem>
                    </CommandGroup>
                  </CommandList>
                </ScrollArea>
              </Command>
            </PopoverContent>
          </Popover>

          <InputGroup>
            <InputGroupInput
              :id="`line-${index}-value`"
              :model-value="getInputModelValue(index)"
              type="number"
              :disabled="disabled"
              :step="getInputStep(index)"
              min="0"
              :max="getInputMax(index)"
              inputmode="decimal"
              :placeholder="valuePlaceholder"
              :aria-label="`Line ${index + 1} value`"
              :aria-invalid="!!errorText(index)"
              :title="getLineMaxSummaryText(index)"
              :aria-describedby="errorText(index) ? `line-${index}-value-error` : undefined"
              class="motion-tabular min-w-0"
              @focus="focusInput(index)"
              @blur="blurInput(index)"
              @update:model-value="updateInput(index, $event)"
            />
            <InputGroupAddon align="inline-end">
              <InputGroupText>
                {{ isPercentMode ? '%' : '/ ' + formatStatValue(getMaxValue(statTypes[index], index), statTypes[index]) }}
              </InputGroupText>
              <InputGroupButton
                v-if="hasInputValue(index) && !disabled"
                size="icon-xs"
                variant="ghost"
                :aria-label="`Clear line ${index + 1} value`"
                @click="clearInput(index)"
              >
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </div>
        <div class="roll" :data-high="rollPercents[index] >= 90">
          <Progress
            :aria-label="`Line ${index + 1} roll`"
            :model-value="rollPercents[index] ?? 0"
          />
          <span>{{ formatMaxRollPercent(rollPercents[index]) || '—' }}</span>
        </div>
        <p
          v-if="errorText(index)"
          :id="`line-${index}-value-error`"
          class="text-sm text-destructive"
          aria-live="polite"
        >
          {{ errorText(index) }}
        </p>
      </Field>
    </template>
  </FieldGroup>
</template>
