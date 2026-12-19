<script setup>
import {
  CheckIcon,
  ChevronDownIcon,
  XIcon,
} from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import {
  formatMaxRollPercent,
  getMaxRollPercent,
  getMaxRollPercentClass,
} from '@/features/gear-score/helpers.js'

const props = defineProps({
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

function getStepPrecision(step) {
  const number = Number(step)
  if (!Number.isFinite(number) || number <= 0) {
    return 0
  }

  const text = number.toString().toLowerCase()
  if (!text.includes('e')) {
    return (text.split('.')[1] ?? '').length
  }

  const [coefficient, exponentText] = text.split('e')
  return Math.max(0, (coefficient.split('.')[1] ?? '').length - Number(exponentText))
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
  const precision = getStepPrecision(step)
  const rawValue = Math.round((percent * maxValue / 100) / step) * step

  return precision > 0
    ? Number(rawValue.toFixed(precision))
    : Math.round(rawValue)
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
  <FieldGroup class="gap-0">
    <template
      v-for="(_, index) in statTypes"
      :key="`stat-line-${index}`"
    >
      <Separator v-if="index > 0" />
      <Field
        class="gap-2 py-3"
        :data-invalid="isInputOverMax(index) || undefined"
        :data-disabled="disabled || undefined"
      >
        <div
          role="group"
          :aria-label="`Line ${index + 1}`"
          class="group/line @container/line grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2 sm:gap-3"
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
                class="h-12 w-full justify-between gap-1 rounded-l-3xl rounded-r-none pl-0 pr-1 focus-visible:ring-inset sm:gap-2 sm:pr-2"
              >
                <span class="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    class="hidden w-4 shrink-0 text-center text-xs text-muted-foreground @min-[21rem]/line:block"
                  >
                    {{ index + 1 }}
                  </span>
                  <span class="min-w-0 flex-1 text-left">
                    <span class="block truncate">
                      {{ statTypes[index] || 'Select stat...' }}
                    </span>
                    <span class="motion-tabular mt-1 flex flex-wrap items-center gap-x-1 text-xs leading-tight @max-[18rem]/line:text-[11px] font-normal text-muted-foreground">
                      <span class="truncate">{{ getLineMaxSummaryText(index) }}</span>
                      <span
                        v-if="rollPercents[index] !== null"
                        class="shrink-0 font-medium"
                        :class="getMaxRollPercentClass(rollPercents[index])"
                      >
                        [{{ formatMaxRollPercent(rollPercents[index]) }}]
                      </span>
                    </span>
                  </span>
                </span>
                <ChevronDownIcon data-icon="inline-end" class="opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent class="w-[var(--reka-popover-trigger-width)] gap-0 p-0" align="start">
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

          <div
            :class="[
              'h-12 rounded-l-none rounded-r-3xl border border-transparent bg-surface-inset transition-[color,box-shadow,background-color] focus-within:border-ring focus-within:ring-3 focus-within:ring-inset focus-within:ring-ring/30',
              isInputOverMax(index)
                ? 'border-destructive ring-3 ring-inset ring-destructive/30'
                : '',
            ]"
          >
            <InputGroup
              class="h-full rounded-none border-0 bg-transparent ring-0 has-[[data-slot=input-group-control]:focus-visible]:border-transparent has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-[[data-slot][aria-invalid=true]]:border-transparent has-[[data-slot][aria-invalid=true]]:ring-0"
            >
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
                :aria-invalid="isInputOverMax(index)"
                :aria-describedby="isInputOverMax(index) ? `line-${index}-value-error` : undefined"
                class="motion-tabular min-w-0"
                @focus="focusInput(index)"
                @blur="blurInput(index)"
                @update:model-value="updateInput(index, $event)"
              />
              <InputGroupAddon v-if="hasInputValue(index) || isPercentMode" align="inline-end" class="pr-3 text-xs">
                <Tooltip v-if="hasInputValue(index)">
                  <TooltipTrigger as-child>
                    <InputGroupButton
                      size="icon-xs"
                      variant="ghost"
                      :aria-label="`Clear line ${index + 1} value`"
                      class="shrink-0 opacity-80 transition-opacity hover:opacity-100 focus-visible:opacity-100 sm:opacity-0 sm:group-focus-within/line:opacity-100 sm:group-hover/line:opacity-100"
                      @click="clearInput(index)"
                    >
                      <XIcon />
                    </InputGroupButton>
                  </TooltipTrigger>
                  <TooltipContent>Clear value</TooltipContent>
                </Tooltip>
                <InputGroupText
                  v-if="isPercentMode"
                  class="text-xs font-semibold"
                >
                  %
                </InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </div>
        </div>
        <Transition name="motion-fade">
          <p
            v-if="isInputOverMax(index)"
            :id="`line-${index}-value-error`"
            class="text-xs text-destructive"
            aria-live="polite"
          >
            Value is over the selected level maximum.
          </p>
        </Transition>
      </Field>
    </template>
  </FieldGroup>
</template>
