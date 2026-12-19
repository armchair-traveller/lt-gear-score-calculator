<script setup>
import { ClipboardPasteIcon, ImagePlusIcon, LoaderCircleIcon, ScanTextIcon, ShieldCheckIcon } from '@lucide/vue'
import { useEventListener } from '@vueuse/core'
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { cn } from '@/lib/utils'
import { readScreenshot } from '../screenshot/browser.js'

const open = defineModel('open', { type: Boolean, default: false })
const { applyGearImageImport, getItemImage } = useGearScoreCalculatorContext()
const picker = ref(null)
const canPaste = typeof navigator.clipboard?.read === 'function'
const pasteKey = navigator.platform.includes('Mac') ? '⌘V' : 'Ctrl+V'
const tooltips = shallowRef(null)
const error = ref('')
const busy = ref(false)
const dragging = ref(false)
let pending
let revision = 0

function reset() {
  revision++
  pending?.abort()
  pending = null
  busy.value = false
  dragging.value = false
  tooltips.value = null
  error.value = ''
}

watch(open, value => {
  if (!value) reset()
})
onBeforeUnmount(reset)

async function read(file) {
  if (!file) return
  reset()
  open.value = true
  const request = new AbortController()
  pending = request
  busy.value = true
  try {
    const result = await readScreenshot(file, request.signal)
    if (!request.signal.aborted) tooltips.value = result
  } catch (cause) {
    if (!request.signal.aborted) error.value = cause.message
  } finally {
    if (pending === request) {
      pending = null
      busy.value = false
    }
  }
}

async function pasteImage() {
  const current = ++revision
  try {
    const items = await navigator.clipboard.read()
    if (current !== revision) return
    for (const item of items) {
      const type = item.types.find(type => type.startsWith('image/'))
      if (type) {
        const file = await item.getType(type)
        if (current === revision) read(file)
        return
      }
    }
    error.value = 'Copy a screenshot first, then paste it here.'
  } catch {
    if (current === revision) error.value = 'Clipboard access is unavailable. Paste with your keyboard or choose a file.'
  }
}

function chooseFile(event) {
  read(event.target.files?.[0])
  event.target.value = ''
}

function handleTransfer(event) {
  dragging.value = false
  if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
  if (!open.value && document.querySelector('[role="dialog"]')) return
  const files = event.clipboardData?.files ?? event.dataTransfer?.files
  const file = Array.from(files ?? []).find(file => file.type.startsWith('image/'))
  if (!file) return
  event.preventDefault()
  read(file)
}

// Paste or drop directly on the calculator, including before opening the dialog.
useEventListener(document, 'paste', handleTransfer)
useEventListener(document, 'drop', handleTransfer)
useEventListener(document, 'dragover', event => {
  if (!event.dataTransfer?.types.includes('Files')) return
  event.preventDefault()
  dragging.value = true
})
useEventListener(document, 'dragleave', event => {
  if (!event.relatedTarget) dragging.value = false
})

function apply(result) {
  applyGearImageImport(result)
  open.value = false
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      :class="cn(
        'flex max-h-[95dvh] flex-col gap-0 overflow-hidden rounded-3xl p-0',
        tooltips ? 'sm:max-w-[min(55rem,calc(100%-2rem))]' : 'sm:max-w-lg',
        dragging && 'ring-2 ring-primary',
      )"
    >
      <input
        ref="picker"
        type="file"
        class="hidden"
        accept="image/png,image/jpeg,image/webp"
        aria-label="Equipment screenshot"
        @change="chooseFile"
      >
      <DialogHeader class="shrink-0 gap-2 px-4 pt-5 pr-14 pb-4 sm:px-6 sm:pt-6 sm:pr-16">
        <DialogTitle class="flex items-center gap-2">
          <ScanTextIcon class="size-5 text-primary" />
          <span class="text-xl font-semibold tracking-tight">{{ tooltips ? 'Review enchants' : 'Import screenshot' }}</span>
        </DialogTitle>
        <DialogDescription :class="tooltips && 'sr-only'">
          <span v-if="tooltips">Choose an item and check the values against the original text.</span>
          <span v-else class="text-base">Use a full screenshot or a cropped tooltip from the English client.</span>
        </DialogDescription>
      </DialogHeader>

      <LazyGearImageImportReview
        v-if="tooltips"
        :tooltips="tooltips"
        @replace="picker.click()"
        @apply="apply"
      />
      <div v-else class="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 pb-5 sm:px-6">
        <Empty :class="cn('parade-goal-card min-h-60 rounded-2xl border border-dashed border-primary/45 p-4 sm:p-6', dragging && 'ring-2 ring-primary')">
          <EmptyHeader aria-live="polite">
            <EmptyMedia v-if="busy" variant="icon"><LoaderCircleIcon class="animate-spin" /></EmptyMedia>
            <EmptyMedia v-else aria-hidden="true" class="relative mb-3 h-16 w-36">
              <span class="parade-item-well absolute left-0 flex size-12 -rotate-12 items-center justify-center rounded-xl">
                <img :src="getItemImage('Ring', '[sLv5] Accessories')" class="gear-sprite size-8" alt="">
              </span>
              <span class="parade-item-well absolute right-0 flex size-12 rotate-12 items-center justify-center rounded-xl">
                <img :src="getItemImage('Stone', '[sLv10] Weapons')" class="gear-sprite size-8" alt="">
              </span>
              <span class="parade-item-well absolute -top-0.5 flex size-14 items-center justify-center rounded-2xl">
                <img :src="getItemImage('Weapon', '[8000] Weapons')" class="gear-sprite size-8" alt="">
              </span>
            </EmptyMedia>
            <EmptyTitle>{{ busy ? 'Reading enchants…' : dragging ? 'Drop to read enchants' : 'Drop a screenshot here' }}</EmptyTitle>
            <EmptyDescription v-if="!busy">PNG, JPEG or WebP</EmptyDescription>
          </EmptyHeader>
          <EmptyContent v-if="!busy" class="flex-row flex-wrap justify-center gap-2">
            <Button size="lg" @click="picker.click()">
              <ImagePlusIcon data-icon="inline-start" />Choose file
            </Button>
            <Button v-if="canPaste" variant="outline" size="lg" @click="pasteImage">
              <ClipboardPasteIcon data-icon="inline-start" />Paste
              <kbd class="hidden rounded border bg-surface-inset px-1.5 font-sans text-xs text-muted-foreground sm:inline">{{ pasteKey }}</kbd>
            </Button>
            <span v-else class="text-sm text-muted-foreground">or press {{ pasteKey }}</span>
          </EmptyContent>
        </Empty>
        <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
        <p class="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
          <ShieldCheckIcon class="size-4" /> Your screenshot stays on this device.
        </p>
      </div>
    </DialogContent>
  </Dialog>
</template>
