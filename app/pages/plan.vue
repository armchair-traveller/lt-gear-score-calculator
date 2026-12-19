<script setup>
import { cn } from '@/lib/utils'
import { useMediaQuery } from '@vueuse/core'
import {
  BackpackIcon,
  BookOpenIcon,
  CalculatorIcon,
  CheckIcon,
  CircleAlertIcon,
  ClipboardIcon,
  CloudDownloadIcon,
  CloudIcon,
  CloudUploadIcon,
  CrownIcon,
  LaptopIcon,
  LoaderCircleIcon,
  MoreHorizontalIcon,
  RotateCcwIcon,
  ShieldAlertIcon,
  TrendingUpIcon,
} from '@lucide/vue'
import {
  gearPlanStatusClasses,
  getGearPlanOpportunityStatusClass,
} from '@/features/gear-plan/status-styles.js'

useHead({
  title: 'Gear Planner · LaTale Gear',
})

const gearPlan = useGearPlan()
provideGearPlan(gearPlan)
const planner = reactive(gearPlan)
const appShell = useAppShellContext()
const route = useRoute()
const {
  isSignedIn,
  isAccountUnavailable,
  signInWithDiscord,
  refreshSession,
} = useAuth()
const unregisterHelpHandler = appShell.registerHelpHandler('planner', () => {
  planner.plannerNotesOpen = true
})

onBeforeUnmount(unregisterHelpHandler)

const resetOpen = ref(false)
const deleteOpen = ref(false)
const conflictOpen = ref(false)
const sharedAdoptionOpen = ref(false)
const hoverCardsEnabled = useMediaQuery('(hover: hover) and (pointer: fine) and (min-width: 768px)')

const sharedEntryCount = computed(() =>
  Object.keys(planner.displayedPlan?.slots ?? {}).length,
)

const sharedAdoptionDescription = computed(() => {
  const destination = isSignedIn.value
    ? 'on this device and across your signed-in devices'
    : 'on this device'

  return `This replaces ${formatEntryCount(planner.entryCount)} in your current planner ${destination} with ${formatEntryCount(sharedEntryCount.value)} from the shared link.`
})

const shareButtonText = computed(() => {
  if (planner.sharePending) {
    return 'Creating link…'
  }
  if (planner.shareCopied) {
    return 'Copied'
  }
  if (planner.shareFailed) {
    return 'Try again'
  }
  return planner.shareUsesPublicBuild ? 'Share build' : 'Share plan'
})

const shareButtonAriaLabel = computed(() => {
  if (planner.sharePending) {
    return 'Creating public build link'
  }
  if (planner.shareCopied) {
    return 'Build link copied'
  }
  if (planner.shareFailed) {
    return 'Retry sharing build'
  }
  return planner.shareUsesPublicBuild
    ? 'Share live public build'
    : 'Copy planner snapshot link'
})

const topPriorityMotionKey = computed(() => {
  const slot = planner.topPriority
  if (!slot) {
    return `empty:${planner.eligibleSlots.length}`
  }

  return [
    slot.id,
    planner.sortMode,
    slot.result.opportunityDI.toFixed(2),
    slot.result.qualityPercent.toFixed(0),
  ].join(':')
})

watch(
  () => planner.syncStatus,
  (status) => {
    if (status === 'conflict') {
      conflictOpen.value = true
      return
    }

    conflictOpen.value = false
  },
  { immediate: true },
)

function startCloudSignIn() {
  void signInWithDiscord(route.fullPath)
}

function retryCloudSave() {
  if (isAccountUnavailable.value) {
    void refreshSession()
    return
  }

  planner.retry()
}

function keepDevicePlan() {
  planner.replaceCloudWithDevice()
  conflictOpen.value = false
}

function useCloudPlan() {
  planner.useCloudPlan()
  conflictOpen.value = false
}

function requestSharedAdoption() {
  if (Number(planner.entryCount) > 0) {
    sharedAdoptionOpen.value = true
    return
  }

  planner.useSharedPlan()
}

function confirmSharedAdoption() {
  if (planner.useSharedPlan()) {
    sharedAdoptionOpen.value = false
  }
}

function formatEntryCount(value) {
  const count = Math.max(0, Number(value) || 0)
  return `${count} gear ${count === 1 ? 'entry' : 'entries'}`
}

function formatSyncTimestamp(value) {
  if (!value) {
    return 'Update time unavailable'
  }

  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return 'Update time unavailable'
  }

  return `Updated ${new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)}`
}

function confirmReset() {
  if (planner.resetPlan()) {
    resetOpen.value = false
  }
}

function confirmDelete() {
  if (planner.deleteSelectedSlot()) {
    deleteOpen.value = false
  }
}
</script>

<template>
  <div class="parade-route">
    <Teleport to="#app-shell-utilities">
      <div class="contents">
          <GearPlanSyncControl
            :status="isAccountUnavailable ? 'paused' : planner.syncStatus"
            :pause-reason="isAccountUnavailable ? 'cloud' : planner.pauseReason"
            @open-conflict="conflictOpen = true"
            @retry="retryCloudSave"
            @sign-in="startCloudSignIn"
          />
          <Button
            variant="outline"
            size="sm"
            class="w-32 justify-center"
            :disabled="!planner.canCopyShareLink"
            :aria-label="shareButtonAriaLabel"
            @click="planner.copyShareLink"
          >
            <Transition name="motion-swap" mode="out-in">
              <span :key="shareButtonText" class="flex items-center gap-2">
                <LoaderCircleIcon v-if="planner.sharePending" class="animate-spin" data-icon="inline-start" />
                <CheckIcon v-else-if="planner.shareCopied" data-icon="inline-start" />
                <CircleAlertIcon v-else-if="planner.shareFailed" data-icon="inline-start" />
                <ClipboardIcon v-else-if="!planner.sharePending" data-icon="inline-start" />
                {{ shareButtonText }}
              </span>
            </Transition>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger as-child>
              <Button variant="outline" size="icon" aria-label="Planner actions">
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuItem
                  :disabled="!planner.eligibleSlots.length"
                  @select="planner.copySnapshotLink"
                >
                  <CheckIcon v-if="planner.snapshotCopied" />
                  <ClipboardIcon v-else />
                  {{ planner.snapshotCopied ? 'Snapshot link copied' : 'Copy snapshot link' }}
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  :disabled="planner.isSharedPreview || !planner.eligibleSlots.length"
                  variant="destructive"
                  @click="resetOpen = true"
                >
                  <RotateCcwIcon />
                  Reset planner
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
      </div>
    </Teleport>

    <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {{ planner.shareCopied
        ? (planner.shareUsesPublicBuild ? 'Public build link copied to clipboard.' : 'Planner snapshot link copied to clipboard.')
        : planner.shareFailed
          ? 'Could not copy the build link. Try again.'
          : '' }}
    </p>
    <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {{ planner.saveFeedbackMessage }}
    </p>

    <main
      id="main-content"
      data-route-main="/plan"
      tabindex="-1"
      class="parade-workspace grid gap-5"
    >
        <section
          v-if="planner.isSharedPreview"
          class="flex flex-col gap-3 rounded-lg border border-info-border bg-info-surface p-4 text-info-foreground sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex items-start gap-3">
            <ShieldAlertIcon class="mt-0.5 size-5 shrink-0" />
            <div>
              <div class="font-medium">Shared planner preview</div>
              <div class="text-sm opacity-80">Your planner has not been changed.</div>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <Button variant="outline" as-child>
              <NuxtLink to="/plan">
                My planner
              </NuxtLink>
            </Button>
            <Button @click="requestSharedAdoption">Use these entries</Button>
          </div>
        </section>

        <section
          v-if="planner.shareError"
          class="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-destructive sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex items-start gap-3">
            <ShieldAlertIcon class="mt-0.5 size-5 shrink-0" />
            <div>
              <div class="font-medium">Could not open shared planner</div>
              <div class="text-sm opacity-80">{{ planner.shareError }}</div>
            </div>
          </div>
          <Button variant="outline" class="self-start sm:self-auto" as-child>
            <NuxtLink to="/plan">
              My planner
            </NuxtLink>
          </Button>
        </section>

        <section
          v-if="planner.eligibleSlots.length"
          class="parade-card grid grid-cols-3 items-center gap-3 rounded-[22px] p-4 lg:grid-cols-[minmax(0,1fr)_repeat(3,minmax(140px,160px))]"
        >
          <div class="col-span-3 min-w-0 rounded-2xl bg-info-surface p-4 lg:col-span-1">
            <div class="text-sm font-semibold text-muted-foreground">Next upgrade</div>
            <div class="mt-2">
              <Transition name="motion-swap" mode="out-in">
                <div v-if="planner.topPriority" :key="topPriorityMotionKey">
                  <HoverCard
                    :open="planner.editorOpen || !hoverCardsEnabled ? false : undefined"
                    :open-delay="250"
                    :close-delay="100"
                    :enable-touch="false"
                  >
                    <HoverCardTrigger as-child>
                      <button
                        type="button"
                        class="mt-1 flex max-w-full items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                        :class="{ 'motion-feedback': planner.lastSavedSlotId === planner.topPriority.id }"
                        :aria-label="`View top priority: ${planner.topPriority.pieceType}`"
                        @click="planner.openEditor(planner.topPriority.id)"
                      >
                        <img class="gear-sprite size-14 rounded-lg bg-surface-inset p-1.5" :src="planner.topPriority.image" alt="">
                        <div class="min-w-0">
                          <div class="truncate text-2xl font-semibold">{{ planner.topPriority.pieceType }}</div>
                          <div class="truncate text-sm text-muted-foreground">{{ planner.topPriority.gearType }}</div>
                        </div>
                      </button>
                    </HoverCardTrigger>
                    <HoverCardContent
                      side="bottom"
                      align="start"
                      :side-offset="8"
                      :collision-padding="12"
                      class="w-80 p-3"
                    >
                      <GearPlanSlotPreview :slot="planner.topPriority" />
                    </HoverCardContent>
                  </HoverCard>
                  <div class="mt-2 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" :class="gearPlanStatusClasses.opportunity">
                      <TrendingUpIcon class="size-3.5" />
                      <span class="motion-tabular">{{ planner.topPriority.result.opportunityDI.toFixed(2) }}% DI potential</span>
                    </Badge>
                    <span class="text-sm text-muted-foreground">{{ planner.getPrimaryReason(planner.topPriority) }}</span>
                  </div>
                </div>
                <div v-else :key="topPriorityMotionKey">
                  <div class="mt-2 text-2xl font-bold">
                    Benchmarks reached
                  </div>
                  <div class="mt-1 text-sm text-muted-foreground">
                    All ranked pieces meet or exceed their benchmarks.
                  </div>
                </div>
              </Transition>
            </div>
          </div>

          <div class="min-w-0 text-center">
            <div class="text-sm font-semibold text-muted-foreground">Ranked</div>
            <div class="parade-metric-value motion-tabular text-lg md:text-2xl">
              <Transition name="motion-swap" mode="out-in">
                <span :key="planner.eligibleSlots.length" class="block">{{ planner.eligibleSlots.length }} / {{ planner.slotModels.length }}</span>
              </Transition>
            </div>
            <p class="mt-1 hidden text-sm text-muted-foreground sm:block">3+ enchant lines</p>
          </div>
          <div class="min-w-0 text-center">
            <div class="text-sm font-semibold text-muted-foreground">Quality</div>
            <div class="parade-metric-value motion-tabular text-lg md:text-2xl">
              <Transition name="motion-swap" mode="out-in">
                <span :key="planner.loadoutQualityPercent.toFixed(0)" class="block">{{ planner.loadoutQualityPercent.toFixed(0) }}%</span>
              </Transition>
            </div>
            <p class="mt-1 hidden text-sm text-muted-foreground sm:block">across ranked pieces</p>
          </div>
          <div class="min-w-0 text-center">
            <div class="text-sm font-semibold text-muted-foreground">Potential</div>
            <div class="parade-metric-value motion-tabular text-lg md:text-2xl">
              <Transition name="motion-swap" mode="out-in">
                <span :key="planner.totalOpportunityDI.toFixed(2)" class="block">{{ planner.totalOpportunityDI.toFixed(2) }}%</span>
              </Transition>
            </div>
            <p class="mt-1 hidden text-sm text-muted-foreground sm:block">possible DI gain</p>
          </div>
        </section>

        <div class="grid min-w-0 items-start gap-5 lg:grid-cols-[1fr_1.05fr]">
          <section class="parade-card @container/slots grid min-w-0 gap-5 rounded-[22px] p-4 sm:p-6">
            <div>
              <h2 class="flex items-center gap-2 font-heading text-2xl tracking-tight">
                <BackpackIcon />
                Gear slots
              </h2>
              <p class="mt-1 text-muted-foreground">
                {{ planner.isSharedPreview
                  ? 'Choose a slot to review its final values.'
                  : 'Select a slot and enter at least three final enchant values.' }}
              </p>
            </div>

            <div class="grid grid-cols-2 gap-2 @min-[29rem]/slots:grid-cols-3 @min-[44rem]/slots:grid-cols-4">
              <HoverCard
                v-for="slot in planner.slotModels"
                :key="slot.position"
                :open="!slot.result.eligible || planner.editorOpen || !hoverCardsEnabled ? false : undefined"
                :open-delay="250"
                :close-delay="100"
                :enable-touch="false"
              >
                <HoverCardTrigger as-child>
                  <Button
                    :id="`planner-slot-${slot.position}`"
                    variant="outline"
                    :class="cn(
                      'grid h-auto min-w-0 grid-cols-[auto_minmax(0,1fr)] justify-items-start gap-x-1 gap-y-1 rounded-xl border-2 px-1 py-2 text-left @min-[18rem]/slots:gap-x-2 @min-[18rem]/slots:px-2 @min-[33rem]/slots:p-3',
                      slot.entry && 'border-primary/40 bg-secondary/30',
                      planner.lastSavedSlotId === slot.id && 'motion-feedback',
                    )"
                    @click="planner.openEditor(slot.id)"
                  >
                    <img class="gear-sprite size-7 @min-[18rem]/slots:size-8 @min-[33rem]/slots:size-10" :src="slot.image" alt="">
                    <span class="min-w-0 max-w-full">
                      <strong class="block whitespace-normal leading-tight [overflow-wrap:anywhere]">{{ slot.position }}</strong>
                      <span class="block truncate text-xs text-muted-foreground">{{ slot.entry && slot.position !== slot.pieceType ? slot.pieceType : slot.gearType.split(' ')[0] }}</span>
                    </span>
                    <Badge
                      v-if="slot.result.eligible"
                      variant="outline"
                      :class="getGearPlanOpportunityStatusClass(slot.result.opportunityDI)"
                      class="col-span-2"
                    >
                      {{ slot.result.qualityPercent.toFixed(0) }}% quality
                    </Badge>
                    <Badge v-else-if="slot.entry" variant="outline" class="col-span-2">
                      Review values
                    </Badge>
                    <span v-if="slot.entry" class="sr-only">
                      {{ slot.pieceType }} · {{ planner.getLineStatusLabel(slot.result) }}
                      · {{ slot.result.opportunityDI.toFixed(2) }}% DI potential
                    </span>
                  </Button>
                </HoverCardTrigger>
                <HoverCardContent
                  v-if="slot.result.eligible"
                  side="bottom"
                  align="start"
                  :side-offset="8"
                  :collision-padding="12"
                  class="w-80 p-3"
                >
                  <GearPlanSlotPreview :slot="slot" />
                </HoverCardContent>
              </HoverCard>
            </div>
            <Button v-if="!planner.isSharedPreview" variant="outline" as-child>
              <NuxtLink to="/">
                <CalculatorIcon data-icon="inline-start" />
                Add from calculator
              </NuxtLink>
            </Button>
          </section>

          <section
            class="parade-card flex min-w-0 flex-col gap-5 rounded-[22px] p-4 sm:p-6"
            :class="{ 'max-lg:order-first': planner.eligibleSlots.length, 'self-stretch': !planner.eligibleSlots.length }"
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 class="flex items-center gap-2 font-heading text-2xl tracking-tight">
                <CrownIcon />
                Upgrade priority
              </h2>
              <ToggleGroup
                v-if="planner.eligibleSlots.length"
                type="single"
                variant="outline"
                :spacing="1"
                aria-label="Rank upgrade priority"
                :model-value="planner.sortMode"
                @update:model-value="planner.sortMode = $event || planner.sortMode"
              >
                <ToggleGroupItem value="impact">Impact</ToggleGroupItem>
                <ToggleGroupItem value="quality">Quality</ToggleGroupItem>
              </ToggleGroup>
            </div>
            <template v-if="planner.eligibleSlots.length">
              <p class="text-muted-foreground">
                {{ planner.sortMode === 'impact'
                  ? 'Highest potential damage gain first.'
                  : 'Lowest quality relative to each benchmark first.' }}
              </p>
              <GearPlanOpportunityChart />
            </template>
            <Empty v-else class="bg-warning-surface px-4 py-8">
              <EmptyHeader>
                <EmptyMedia>
                  <span class="priring-planner size-24" aria-hidden="true">
                    <img src="/smart_priring.png" alt="">
                  </span>
                </EmptyMedia>
                <EmptyTitle>Which piece should you upgrade?</EmptyTitle>
                <EmptyDescription>
                  Save your first piece to see how much damage you could gain. Add more gear to compare upgrades.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
            <Button variant="ghost" class="self-center" @click="planner.plannerNotesOpen = true">
              <BookOpenIcon data-icon="inline-start" />
              How ranking works
            </Button>
          </section>
        </div>
    </main>

    <GearPlanEditorSheet @request-delete="deleteOpen = true" />
    <GearPlanNotesDialog />

    <Dialog v-model:open="conflictOpen">
      <DialogContent class="max-h-[calc(100vh-2rem)] overflow-y-auto rounded-lg sm:max-w-2xl">
        <DialogHeader class="pr-8">
          <DialogTitle>Choose which planner to keep</DialogTitle>
          <DialogDescription>
            We found different planners on this device and in your cloud account. Nothing will be overwritten until you choose.
          </DialogDescription>
        </DialogHeader>

        <div class="grid gap-3 sm:grid-cols-2">
          <Card size="sm" class="flex h-full flex-col">
            <CardHeader>
              <CardTitle class="flex items-center gap-2">
                <LaptopIcon class="size-4" />
                This device
              </CardTitle>
              <CardDescription>Keep the planner currently open in this browser.</CardDescription>
            </CardHeader>
            <CardContent class="flex flex-1 flex-col gap-2">
              <Badge variant="secondary" class="self-start">
                {{ formatEntryCount(planner.conflict?.device?.entryCount) }}
              </Badge>
              <p class="text-sm text-muted-foreground">
                {{ formatSyncTimestamp(planner.conflict?.device?.updatedAt) }}
              </p>
            </CardContent>
            <CardFooter>
              <Button
                variant="outline"
                class="h-auto w-full whitespace-normal py-2 text-center"
                @click="keepDevicePlan"
              >
                <CloudUploadIcon data-icon="inline-start" />
                Replace cloud with this device
              </Button>
            </CardFooter>
          </Card>

          <Card size="sm" class="flex h-full flex-col">
            <CardHeader>
              <CardTitle class="flex items-center gap-2">
                <CloudIcon class="size-4" />
                Cloud copy
              </CardTitle>
              <CardDescription>Replace this browser's planner with the account copy.</CardDescription>
            </CardHeader>
            <CardContent class="flex flex-1 flex-col gap-2">
              <Badge variant="secondary" class="self-start">
                {{ formatEntryCount(planner.conflict?.cloud?.entryCount) }}
              </Badge>
              <p class="text-sm text-muted-foreground">
                {{ formatSyncTimestamp(planner.conflict?.cloud?.updatedAt) }}
              </p>
            </CardContent>
            <CardFooter>
              <Button
                variant="outline"
                class="h-auto w-full whitespace-normal py-2 text-center"
                @click="useCloudPlan"
              >
                <CloudDownloadIcon data-icon="inline-start" />
                Use cloud plan
              </Button>
            </CardFooter>
          </Card>
        </div>

        <DialogFooter>
          <Button variant="ghost" @click="conflictOpen = false">Decide later</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="sharedAdoptionOpen">
      <DialogContent class="rounded-lg sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Replace your planner with these entries?</DialogTitle>
          <DialogDescription>{{ sharedAdoptionDescription }}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" @click="sharedAdoptionOpen = false">Cancel</Button>
          <Button @click="confirmSharedAdoption">Replace planner</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="resetOpen">
        <DialogContent class="rounded-lg">
          <DialogHeader>
            <DialogTitle>Reset planner?</DialogTitle>
            <DialogDescription>
              {{ isSignedIn
                ? 'This permanently removes every gear entry from your planner across signed-in devices.'
                : 'This permanently removes every gear entry saved on this device.' }}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" @click="resetOpen = false">Cancel</Button>
            <Button variant="destructive" @click="confirmReset">Reset planner</Button>
          </DialogFooter>
        </DialogContent>
    </Dialog>

    <Dialog v-model:open="deleteOpen">
        <DialogContent class="rounded-lg">
          <DialogHeader>
            <DialogTitle>Delete this gear entry?</DialogTitle>
            <DialogDescription>
              {{ isSignedIn
                ? 'The slot will return to its empty state across signed-in devices.'
                : 'The slot will return to its empty state on this device.' }}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" @click="deleteOpen = false">Cancel</Button>
            <Button variant="destructive" @click="confirmDelete">Delete entry</Button>
          </DialogFooter>
        </DialogContent>
    </Dialog>
  </div>
</template>
