<script setup>
import { CircleAlertIcon, ClipboardPasteIcon, ImagePlusIcon, LoaderCircleIcon, ScanTextIcon, ShieldCheckIcon, SparkleIcon } from '@lucide/vue'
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
const batch = ref(0)
const replacing = ref(false)
const error = ref('')
const busy = ref(false)
const dragging = ref(false)
let pending
let revision = 0

function cancelRead() {
  revision++
  pending?.abort()
  pending = null
  busy.value = false
  dragging.value = false
  error.value = ''
}

function reset() {
  cancelRead()
  tooltips.value = null
}

watch(open, value => { if (!value) reset() })
onBeforeUnmount(reset)

async function read(file, replace = false) {
  if (!file) return
  cancelRead()
  open.value = true
  const request = new AbortController()
  pending = request
  busy.value = true
  try {
    const result = await readScreenshot(file, request.signal)
    if (request.signal.aborted) return
    // Preserve earlier corrections until a replacement actually succeeds.
    if (replace || !tooltips.value) {
      batch.value++
      tooltips.value = result
    } else {
      tooltips.value = [...tooltips.value, ...result]
    }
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

function pickFile(replace = false) {
  replacing.value = replace
  picker.value.click()
}

function chooseFile(event) {
  read(event.target.files?.[0], replacing.value)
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
        'tool-dialog flex max-h-[95dvh] flex-col gap-4 overflow-hidden p-0',
        tooltips ? 'sm:max-w-[min(58rem,calc(100%-2rem))]' : 'sm:max-w-lg',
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
      <DialogHeader class="shrink-0 gap-2">
        <DialogTitle>
          <ScanTextIcon /> {{ tooltips ? 'Review enchants' : 'Import screenshot' }}
        </DialogTitle>
        <DialogDescription :class="tooltips && 'sr-only'">
          <span v-if="tooltips">Compare items, check each line against the screenshot, then apply one item.</span>
          <span v-else>Include the item name and all “Lv.” lines from the English client. A full screenshot or a cropped tooltip works.</span>
        </DialogDescription>
      </DialogHeader>

      <p v-if="error" role="alert" class="scan-notice mx-5 sm:mx-6">
        <CircleAlertIcon /> {{ error }}
      </p>
      <p v-else-if="tooltips && (busy || dragging)" role="status" class="mx-5 flex items-center gap-2 font-bold sm:mx-6">
        <LoaderCircleIcon v-if="busy" class="animate-spin" />
        {{ busy ? 'Reading enchants…' : 'Drop to add this screenshot.' }}
      </p>

      <LazyGearImageImportReview
        v-if="tooltips"
        :key="batch"
        :tooltips="tooltips"
        :busy="busy"
        @add="pickFile()"
        @replace="pickFile(true)"
        @apply="apply"
      />
      <div v-else class="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 pb-5 sm:px-6">
        <Empty class="scan-drop" :data-dragging="dragging">
          <EmptyHeader aria-live="polite">
            <EmptyMedia v-if="busy" variant="icon"><LoaderCircleIcon class="animate-spin" /></EmptyMedia>
            <EmptyMedia v-else aria-hidden="true" class="scan-items">
              <SparkleIcon />
              <span>
                <img :src="getItemImage('Ring', '[sLv5] Accessories')" class="gear-sprite size-8" alt="">
              </span>
              <span class="scan-hero">
                <img :src="getItemImage('Weapon', '[8000] Weapons')" class="gear-sprite size-10" alt="">
              </span>
              <span>
                <img :src="getItemImage('Stone', '[sLv10] Weapons')" class="gear-sprite size-8" alt="">
              </span>
              <SparkleIcon />
            </EmptyMedia>
            <EmptyTitle>{{ busy ? 'Reading enchants…' : dragging ? 'Drop to read enchants' : 'Drop a screenshot here' }}</EmptyTitle>
            <EmptyDescription v-if="!busy">PNG, JPEG or WebP</EmptyDescription>
          </EmptyHeader>
          <EmptyContent v-if="!busy" class="flex-row flex-wrap justify-center gap-3">
            <Button size="lg" @click="pickFile()">
              <ImagePlusIcon data-icon="inline-start" />Choose file
            </Button>
            <Button v-if="canPaste" variant="outline" size="lg" @click="pasteImage">
              <ClipboardPasteIcon data-icon="inline-start" />Paste
              <kbd class="hidden rounded border bg-surface-inset px-1.5 font-sans text-xs text-muted-foreground sm:inline">{{ pasteKey }}</kbd>
            </Button>
            <span v-else class="text-sm text-muted-foreground">or press {{ pasteKey }}</span>
          </EmptyContent>
        </Empty>
        <p class="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
          <ShieldCheckIcon class="size-4 shrink-0" /> Your screenshot stays on this device.
        </p>
      </div>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.scan-notice {
  display: flex;
  gap: .5rem;
  align-items: flex-start;
  border: 1px solid var(--warning-border);
  color: var(--warning-foreground);
  background: var(--warning-surface);
  border-radius: .9rem;
  padding: .7rem .9rem;
}
.scan-notice svg { width: 1.1rem; height: 1.25rem; flex: none }
.scan-drop {
  min-height: 16rem;
  padding: 1.65rem .75rem;
  border-radius: 1.25rem;
  border: 2px dashed color-mix(in srgb, var(--primary) 50%, var(--border));
  background:
    radial-gradient(var(--dot) 1.25px, transparent 1.5px) 0 0 / 17px 17px,
    linear-gradient(165deg, var(--parade-yellow-soft), var(--secondary));
}
.scan-drop[data-dragging=true] { border-color: var(--link); background: var(--accent) }
.scan-drop [data-slot=empty-title] { font: 600 1.4rem/1.1 var(--font-heading) }
.scan-items {
  display: flex;
  align-items: center;
  margin: .65rem 0 1rem;
}
.scan-items span {
  display: grid;
  place-items: center;
  width: 3.25rem;
  aspect-ratio: 1;
  rotate: -14deg;
  border: 2px solid var(--ink);
  border-radius: 1rem;
  background: var(--paper);
  box-shadow: 0 3px var(--ink);
}
.scan-items .scan-hero {
  width: 4rem;
  margin-inline: -.25rem;
  border-radius: 1.2rem;
  rotate: 0deg;
  translate: 0 -.7rem;
  background: var(--sunny);
  z-index: 1;
}
.scan-items span:last-of-type { rotate: 14deg }
.scan-items svg { fill: var(--berry); stroke: var(--ink); margin-inline: .5rem; translate: 0 -.9rem }
.scan-items svg:last-child { fill: var(--sunny); translate: 0 .8rem }
.scan-drop [data-slot=button] {
  background-color: var(--card);
  border: 2px solid var(--outline);
  box-shadow: 0 3px var(--outline);
  font-weight: 850;
  border-radius: .875rem;
  padding-inline: .9rem;
}
.scan-drop [data-slot=button]:first-child { background-color: var(--berry); color: var(--ink) }
.scan-drop [data-slot=button]:hover { border-color: var(--link) }
@media (width < 25rem) {
  .scan-drop [data-slot=button] { padding-inline: .6rem }
  .scan-drop [data-slot=empty-content] { gap: .45rem }
}
</style>
