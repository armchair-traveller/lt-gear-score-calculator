<script setup>
import {
  CameraIcon,
  CheckIcon,
  ClipboardIcon,
  DownloadIcon,
  ExpandIcon,
  LinkIcon,
  LoaderCircleIcon,
  MoreHorizontalIcon,
  RefreshCwIcon,
  Share2Icon,
} from '@lucide/vue'

const {
  gearType,
  pieceType,
  resultMode,
  statType,
  statInput,
  snapshotOpen,
  snapshotImageUrl,
  snapshotIsGenerating,
  snapshotError,
  snapshotCopySucceeded,
  snapshotDownloadSucceeded,
  snapshotShareSucceeded,
  snapshotCanShare,
  snapshotCanCopy,
  snapshotExportAction,
  results,
  hasSnapshotProjection,
  hasRolledValue,
  supportsInputEnchantLevel,
  getInputEnchantLevelLabel,
  lineEnchantLevels,
  refreshSnapshot,
  copySnapshot,
  downloadSnapshot,
  shareSnapshot,
  generateURL,
  getLineScoreText,
  getPotentialLineText,
} = useGearScoreCalculatorContext()

const snapshotLinkError = ref('')
const snapshotLinkCopied = ref(false)
let snapshotLinkCopiedTimeout = null

watch(snapshotOpen, (isOpen) => {
  if (isOpen) {
    snapshotLinkError.value = ''
    snapshotLinkCopied.value = false
    clearTimeout(snapshotLinkCopiedTimeout)
  }
})

onUnmounted(() => clearTimeout(snapshotLinkCopiedTimeout))

const filledLineIndexes = computed(() =>
  statType.value
    .map((_, index) => index)
    .filter((index) => hasRolledValue(index)),
)

const hasProjection = computed(() => hasSnapshotProjection())
const metricName = computed(() => resultMode.value === 'rating' ? 'rating' : 'score')
const itemName = computed(() =>
  gearType.value.toLowerCase().includes(pieceType.value.toLowerCase())
    ? gearType.value
    : `${gearType.value} · ${pieceType.value}`,
)

const snapshotAlt = computed(() => {
  const currentLevel = supportsInputEnchantLevel(gearType.value)
    ? ` at ${getInputEnchantLevelLabel()}`
    : ''
  const currentValue = resultMode.value === 'rating'
    ? `${results.value.DI}% rating`
    : `${results.value.percent}% score and tier ${results.value.tier}`

  if (!hasProjection.value) {
    return `${itemName.value} snapshot with a current ${currentValue}${currentLevel}.`
  }

  const projectedValue = resultMode.value === 'rating'
    ? `${results.value.potentialDI} rating`
    : `${results.value.potentialScore} score and tier ${results.value.potentialTier}`
  return `${itemName.value} snapshot comparing a current ${currentValue}${currentLevel} with an estimated ${projectedValue}.`
})

const actionStatus = computed(() => {
  if (snapshotShareSucceeded.value) {
    return 'Image shared.'
  }
  if (snapshotCopySucceeded.value) {
    return 'Image copied to clipboard.'
  }
  if (snapshotDownloadSucceeded.value) {
    return 'PNG saved.'
  }
  if (snapshotLinkCopied.value) {
    return 'Input link copied.'
  }
  return ''
})

function getProjectedLineValue(index) {
  const line = results.value.individual[index]
  return line.potentialMin === line.potentialMax
    ? line.potentialMin
    : `${line.potentialMin} to ${line.potentialMax}`
}

async function copyInputLink() {
  snapshotLinkError.value = ''
  snapshotLinkCopied.value = false
  const copiedState = await generateURL()
  if (!copiedState) {
    snapshotLinkError.value = 'Could not copy the input link. Check clipboard access and try again.'
    return
  }

  clearTimeout(snapshotLinkCopiedTimeout)
  snapshotLinkCopied.value = true
  snapshotLinkCopiedTimeout = setTimeout(() => {
    snapshotLinkCopied.value = false
  }, 1800)
}
</script>

<template>
  <Dialog v-model:open="snapshotOpen">
    <DialogContent
      class="tool-dialog snapshot-dialog grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-3xl"
    >
      <DialogHeader>
        <DialogTitle><CameraIcon /> Share snapshot</DialogTitle>
        <DialogDescription class="truncate">
          Item data · no account details
        </DialogDescription>
      </DialogHeader>

      <div class="snapshot-body min-h-0 min-w-0 overflow-y-auto">
        <div class="grid place-items-center">
          <Transition name="motion-fade" mode="out-in">
            <div
              v-if="snapshotIsGenerating"
              key="generating"
              class="flex min-h-56 flex-col items-center justify-center gap-2 text-center text-muted-foreground sm:min-h-[520px]"
              role="status"
              aria-live="polite"
            >
              <LoaderCircleIcon class="size-6 animate-spin" aria-hidden="true" />
              <p>Preparing snapshot…</p>
            </div>

            <a
              v-else-if="snapshotImageUrl"
              key="preview"
              class="relative mx-auto block max-w-full cursor-zoom-in rounded-lg focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
              :href="snapshotImageUrl"
              target="_blank"
              rel="noreferrer"
              aria-label="Open snapshot full size"
              title="Open snapshot full size"
            >
              <img
                class="max-h-[calc(100dvh-15rem)] w-auto max-w-full rounded-xl object-contain"
                :src="snapshotImageUrl"
                :alt="snapshotAlt"
                aria-describedby="snapshot-details"
              >
              <span
                class="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-surface-raised/90 text-muted-foreground shadow-sm sm:hidden"
                aria-hidden="true"
              >
                <ExpandIcon class="size-4" />
              </span>
            </a>

            <div
              v-else
              key="unavailable"
              class="flex min-h-56 max-w-sm flex-col items-center justify-center gap-3 text-center sm:min-h-[520px]"
              :role="snapshotError ? 'alert' : undefined"
            >
              <div>
                <p class="font-medium">Preview unavailable</p>
                <p class="mt-1 text-sm text-muted-foreground">
                  {{ snapshotError || 'Try preparing the snapshot again.' }}
                </p>
              </div>
              <Button variant="outline" size="sm" @click="refreshSnapshot">
                <RefreshCwIcon data-icon="inline-start" />
                Try again
              </Button>
            </div>
          </Transition>

          <div id="snapshot-details" class="sr-only">
            <ul>
              <li v-for="index in filledLineIndexes" :key="`snapshot-summary-${index}`">
                <template v-if="lineEnchantLevels">{{ getInputEnchantLevelLabel(index) }} </template>
                {{ statType[index] }}: roll {{ statInput[index] }}, current {{ metricName }} {{ getLineScoreText(index) }}<template v-if="hasProjection">,
                  estimated roll after upgrade {{ getProjectedLineValue(index) }},
                  estimated {{ metricName }} {{ getPotentialLineText(index) }}</template>.
              </li>
            </ul>
          </div>
        </div>
      </div>

      <DialogFooter class="flex-col sm:flex-row sm:items-center sm:justify-between">
        <Transition name="motion-fade" mode="out-in">
          <p
            v-if="snapshotLinkError || (snapshotError && snapshotImageUrl)"
            key="error"
            class="w-full text-sm text-destructive sm:min-w-0 sm:flex-1"
            role="alert"
          >
            {{ snapshotLinkError || snapshotError }}
          </p>
          <Button v-else key="link" variant="ghost" class="hidden sm:flex" @click="copyInputLink">
            <CheckIcon v-if="snapshotLinkCopied" data-icon="inline-start" />
            <LinkIcon v-else data-icon="inline-start" />
            {{ snapshotLinkCopied ? 'Input link copied' : 'Copy inputs link' }}
          </Button>
        </Transition>

        <ButtonGroup class="snapshot-actions w-full sm:w-auto" aria-label="Snapshot actions">
          <Button
            v-if="snapshotCanShare"
            class="min-w-[8.75rem] flex-1 sm:flex-none"
            :disabled="snapshotIsGenerating || !snapshotImageUrl || Boolean(snapshotExportAction)"
            @click="shareSnapshot"
          >
            <Transition name="motion-pop" mode="out-in">
              <LoaderCircleIcon v-if="snapshotExportAction === 'share'" key="loading" class="animate-spin" data-icon="inline-start" />
              <CheckIcon v-else-if="snapshotShareSucceeded" key="success" data-icon="inline-start" />
              <Share2Icon v-else key="idle" data-icon="inline-start" />
            </Transition>
            <span>{{ snapshotExportAction === 'share' ? 'Sharing…' : snapshotShareSucceeded ? 'Shared' : 'Share image' }}</span>
          </Button>

          <Button
            v-else-if="snapshotCanCopy"
            class="min-w-[8.25rem] flex-1 sm:flex-none"
            :disabled="snapshotIsGenerating || !snapshotImageUrl || Boolean(snapshotExportAction)"
            @click="copySnapshot"
          >
            <Transition name="motion-pop" mode="out-in">
              <LoaderCircleIcon v-if="snapshotExportAction === 'copy'" key="loading" class="animate-spin" data-icon="inline-start" />
              <CheckIcon v-else-if="snapshotCopySucceeded" key="success" data-icon="inline-start" />
              <ClipboardIcon v-else key="idle" data-icon="inline-start" />
            </Transition>
            <span>{{ snapshotExportAction === 'copy' ? 'Copying…' : snapshotCopySucceeded ? 'Copied' : 'Copy image' }}</span>
          </Button>

          <Button
            v-else
            class="min-w-[7.75rem] flex-1 sm:flex-none"
            :disabled="snapshotIsGenerating || !snapshotImageUrl || Boolean(snapshotExportAction)"
            @click="downloadSnapshot"
          >
            <Transition name="motion-pop" mode="out-in">
              <LoaderCircleIcon v-if="snapshotExportAction === 'download'" key="loading" class="animate-spin" data-icon="inline-start" />
              <CheckIcon v-else-if="snapshotDownloadSucceeded" key="success" data-icon="inline-start" />
              <DownloadIcon v-else key="idle" data-icon="inline-start" />
            </Transition>
            <span>{{ snapshotExportAction === 'download' ? 'Saving…' : snapshotDownloadSucceeded ? 'Saved' : 'Save PNG' }}</span>
          </Button>

          <Button
            v-if="snapshotCanShare || snapshotCanCopy"
            variant="outline"
            :disabled="snapshotIsGenerating || !snapshotImageUrl || Boolean(snapshotExportAction)"
            @click="downloadSnapshot"
          >
            <Transition name="motion-pop" mode="out-in">
              <LoaderCircleIcon v-if="snapshotExportAction === 'download'" key="loading" class="animate-spin" data-icon="inline-start" />
              <CheckIcon v-else-if="snapshotDownloadSucceeded" key="success" data-icon="inline-start" />
              <DownloadIcon v-else key="idle" data-icon="inline-start" />
            </Transition>
            <span>{{ snapshotExportAction === 'download' ? 'Saving…' : snapshotDownloadSucceeded ? 'Saved' : 'Save PNG' }}</span>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger as-child>
              <Button
                variant="outline"
                size="icon"
                :disabled="snapshotIsGenerating || !snapshotImageUrl || Boolean(snapshotExportAction)"
                aria-label="More snapshot actions"
              >
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuItem v-if="snapshotCanShare && snapshotCanCopy" @select="copySnapshot">
                  <ClipboardIcon />
                  Copy image
                </DropdownMenuItem>
                <DropdownMenuItem as-child>
                  <a :href="snapshotImageUrl" target="_blank" rel="noreferrer">
                    <ExpandIcon />
                    Open full size
                  </a>
                </DropdownMenuItem>
                <DropdownMenuItem class="sm:hidden" @select="copyInputLink">
                  <CheckIcon v-if="snapshotLinkCopied" />
                  <LinkIcon v-else />
                  {{ snapshotLinkCopied ? 'Input link copied' : 'Copy inputs link' }}
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>

        <p class="sr-only" aria-live="polite">{{ actionStatus }}</p>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>


<style scoped>
.snapshot-body {
  padding: .8rem var(--inset);
  border-block: 1px solid var(--border);
  background: radial-gradient(var(--dot) 1.2px, transparent 1.5px) 0 0 / 16px 16px, var(--surface-inset);
}
.snapshot-body img { box-shadow: 0 3px 12px #2a1b321f }
.snapshot-dialog .snapshot-actions { gap: .5rem }
@media (width < 40rem) {
  .snapshot-dialog .snapshot-actions > button:not([data-size=icon]) { flex: 1; min-width: 0; padding-inline: .3rem }
}
@media (height < 32rem) {
  .snapshot-body img { max-height: none }
}
</style>
