<script setup>
import { BackpackIcon, Grid2X2Icon, ChevronDownIcon } from '@lucide/vue'
import { equipmentShortcuts, isWeaponProfile, weaponProfiles } from '@/utils/gear.js'

const {
  gearType, pieceType, selectedImage, pieceOptions, inputEnchantLevel, lineEnchantLevels,
  currentInputEnchantLevelOptions, gearCategories, gearSheetOpen, setGear,
  getItemImage, supportsInputEnchantLevel, setInputEnchantLevel, hasDraft,
} = useGearScoreCalculatorContext()

const expanded = ref(false)
const hasProfile = computed(() => isWeaponProfile(gearType.value, pieceType.value))
const pieces = computed(() => pieceOptions.value.filter(piece =>
  !isWeaponProfile(gearType.value, piece) || piece === 'Hybrid',
))
function choose(slot) {
  if (!selected(slot)) setGear(slot.category, slot.piece)
  expanded.value = false
}

function selected({ category, piece }) {
  return category === gearType.value &&
    (piece === pieceType.value || (hasProfile.value && isWeaponProfile(category, piece)))
}
</script>

<template>
  <Card class="parade-card equipment">
    <CardHeader>
      <CardTitle><h2><BackpackIcon /> Equipment</h2></CardTitle>
      <CardAction>
        <Button
          variant="ghost" aria-controls="gear-slots" :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          <img :src="selectedImage" alt="" class="size-8 object-contain">
          {{ hasProfile ? 'Weapon' : pieceType }}
          <ChevronDownIcon data-icon="inline-end" />
        </Button>
      </CardAction>
    </CardHeader>
    <CardContent>
      <div id="gear-slots" class="slot-grid" :data-expanded="expanded" role="group" aria-label="Quick gear selection">
        <Tooltip v-for="slot in equipmentShortcuts" :key="slot.category + slot.piece">
          <TooltipTrigger as-child>
            <Button
              variant="outline"
              :aria-label="slot.label"
              :data-draft="hasDraft(slot.category, slot.piece) || undefined"
              :aria-pressed="selected(slot)"
              @click="choose(slot)"
            >
              <img :src="getItemImage(selected(slot) ? pieceType : slot.piece, slot.category)" alt="">
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {{ slot.label }} · {{ slot.category }}
            <span v-if="hasDraft(slot.category, slot.piece)"> · Resume draft</span>
          </TooltipContent>
        </Tooltip>
        <Button variant="outline" aria-label="Open gear selector" @click="gearSheetOpen = true">
          <Grid2X2Icon data-icon="inline-start" /> All gear
        </Button>
      </div>

      <FieldGroup class="equipment-fields">
        <Field>
          <Label for="gear-type">Gear category</Label>
          <Select :model-value="gearType" @update:model-value="setGear($event, pieceType)">
            <SelectTrigger id="gear-type"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem v-for="category in gearCategories" :key="category" :value="category">
                  {{ category }}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field v-if="hasProfile">
          <Label for="piece-type">Damage profile</Label>
          <Select :model-value="pieceType" @update:model-value="setGear(gearType, $event)">
            <SelectTrigger id="piece-type"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem v-for="profile in weaponProfiles" :key="profile" :value="profile">{{ profile }}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field v-else-if="pieces.length > 1">
          <Label for="piece-type">Equipment slot</Label>
          <Select :model-value="pieceType" @update:model-value="setGear(gearType, $event)">
            <SelectTrigger id="piece-type"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem v-for="piece in pieces" :key="piece" :value="piece">
                  {{ isWeaponProfile(gearType, piece) ? 'Weapon' : piece }}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field v-if="supportsInputEnchantLevel()">
          <Label id="level-label">Current enchant level</Label>
          <ToggleGroup
            :model-value="lineEnchantLevels ? '' : inputEnchantLevel"
            class="lab-switch" :spacing="1" type="single" aria-labelledby="level-label"
            @update:model-value="value => value && setInputEnchantLevel(value)"
          >
            <ToggleGroupItem v-for="option in currentInputEnchantLevelOptions" :key="option.value" :value="option.value">
              Lv.{{ option.value }}
            </ToggleGroupItem>
          </ToggleGroup>
          <p v-if="lineEnchantLevels" class="text-sm text-muted-foreground">
            Mixed levels. Choose one to apply it to all lines.
          </p>
        </Field>
      </FieldGroup>
    </CardContent>
  </Card>
</template>
