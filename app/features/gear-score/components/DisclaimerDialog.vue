<script setup>
import { ArrowUpRightIcon, BookOpenIcon, CheckIcon } from '@lucide/vue'

const { disclaimerOpen, damageCalculatorHref, acceptDisclaimer, getAsset } = useGearScoreCalculatorContext()

const tips = [
  ['Note_Minimum.png', 'Minimum Damage', 'Only helps while your minimum is below your maximum.'],
  ['Note_Back.png', 'Position and summons', 'Back Attack needs reliable positioning. Back Attack and Defense Penetration matter less for summon-heavy builds.'],
  ['Note_Attack.png', 'Class and build', 'The value of Attack/Intensity and Strength/Magic depends on your class and current stats.'],
]
</script>

<template>
  <Dialog v-model:open="disclaimerOpen">
    <DialogContent class="tool-dialog grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-lg">
      <DialogHeader>
        <DialogTitle><BookOpenIcon /> How scoring works</DialogTitle>
        <DialogDescription>Choose the enchant level shown on your item.</DialogDescription>
      </DialogHeader>
      <div class="tool-body guide">
        <dl class="tool-banner">
          <div>
            <dt>Gear score</dt>
            <dd>Compares this piece with the benchmark at its enchant level.</dd>
          </div>
          <div>
            <dt>Damage rating</dt>
            <dd>Estimates the contribution of your lines using base damage weights.</dd>
          </div>
        </dl>
        <h3>What changes the result?</h3>
        <div v-for="[image, title, text] in tips" :key="title" class="flex items-start gap-3">
          <img :src="getAsset(image)" alt="" class="size-9 shrink-0 object-contain">
          <div><strong>{{ title }}</strong><p>{{ text }}</p></div>
        </div>
        <p>Use the Damage Calculator to test your full build.</p>
      </div>
      <DialogFooter>
        <Button variant="outline" as-child>
          <a :href="damageCalculatorHref" target="_blank" rel="noreferrer">
            Damage Calculator <ArrowUpRightIcon data-icon="inline-end" />
          </a>
        </Button>
        <Button @click="acceptDisclaimer"><CheckIcon data-icon="inline-start" /> Got it</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.guide { display: flex; flex-direction: column; gap: 1rem; padding-bottom: 0 }
.guide dl { display: grid; align-items: start; grid-template-columns: repeat(auto-fit, minmax(10rem,1fr)) }
.guide dt, .guide h3 { font: 600 1.125rem var(--font-heading) }
.guide p, .guide dd { margin-top: .2rem; color: var(--muted-foreground) }
</style>
