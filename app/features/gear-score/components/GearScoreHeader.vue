<script setup>
import {
  ArrowLeftRightIcon,
  CheckIcon,
  Link2Icon,
  ScanLineIcon,
  ExternalLinkIcon,
  TablePropertiesIcon,
} from '@lucide/vue'

const {
  invalidInputs,
  gearSpreadsheetHref,
  damageCalculatorHref,
  damageComparisonHref,
  canCompareInDamageCalculator,
  damageComparisonUnavailableReason,
  disclaimerOpen,
  clipboardTooltip,
  generateURL,
} = useGearScoreCalculatorContext()

const imageImportOpen = ref(false)
const copyError = ref(false)
async function copyLink() {
  copyError.value = !await generateURL()
}

const appShell = useAppShellContext()
const unregisterHelpHandler = appShell.registerHelpHandler('calculator', () => {
  disclaimerOpen.value = true
})

onBeforeUnmount(unregisterHelpHandler)
</script>

<template>
  <Teleport to="#app-shell-utilities">
    <div class="contents">
      <Tooltip>
        <TooltipTrigger as-child>
          <Button variant="outline" class="link-button" :aria-label="clipboardTooltip ? 'Copied' : 'Copy link'" :disabled="invalidInputs" @click="copyLink">
            <Transition name="motion-pop" mode="out-in">
              <CheckIcon v-if="clipboardTooltip" key="copied" data-icon="inline-start" />
              <Link2Icon v-else key="share" data-icon="inline-start" />
            </Transition>
            <span>{{ clipboardTooltip ? 'Copied' : 'Copy link' }}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>{{ clipboardTooltip ? 'Link copied' : 'Copy calculator link' }}</TooltipContent>
      </Tooltip>
      <span class="sr-only" aria-live="polite">{{ clipboardTooltip ? 'Link copied' : '' }}</span>

      <Button class="import-button" @click="imageImportOpen = true">
        <ScanLineIcon data-icon="inline-start" />
        Import screenshot
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button variant="outline" size="icon" aria-label="Calculator resources">
            <TablePropertiesIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Resources</DropdownMenuLabel>
          <DropdownMenuGroup>
            <DropdownMenuItem v-if="gearSpreadsheetHref" as-child>
              <a :href="gearSpreadsheetHref" target="_blank" rel="noreferrer">
                <TablePropertiesIcon />
                Detailed spreadsheet
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem v-else disabled>
              <TablePropertiesIcon />
              Detailed spreadsheet unavailable
            </DropdownMenuItem>
            <DropdownMenuItem as-child>
              <a :href="damageCalculatorHref" target="_blank" rel="noreferrer">
                <ExternalLinkIcon />
                Damage calculator
              </a>
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Advanced</DropdownMenuLabel>
          <DropdownMenuGroup>
            <DropdownMenuItem v-if="canCompareInDamageCalculator" as-child>
              <a :href="damageComparisonHref" target="_blank" rel="noreferrer">
                <ArrowLeftRightIcon />
                Compare this gear
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem v-else disabled>
              <ArrowLeftRightIcon />
              {{ damageComparisonUnavailableReason }}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <span v-if="copyError" role="alert">Clipboard access failed.</span>
    </div>
  </Teleport>
  <GearImageImportDialog v-model:open="imageImportOpen" />
</template>
