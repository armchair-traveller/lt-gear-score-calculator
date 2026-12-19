import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, useState } from '#app'
import { getMaterial } from './materials.js'
import materials from '@/data/item-enhancement-materials.en.json'
import {
  calculateUpgradePlan,
  clampInteger,
  formatUpgradeChecklist,
  formatUpgradeFee,
  formatUpgradeNumber,
  readUpgradeStock,
  getAvailableUpgradeItems,
  getUpgradeCatalogGroups,
  normalizeUpgradeTargetLevel,
} from '@/features/upgrade/calculation.js'

const recentItemsStorageKey = 'ltUpgradeRecentItems'
const planKeys = ['item', 'from', 'to', 'qty', 'owned', 'stock', 'finish']

export function useUpgradePlanner() {
  const route = useRoute()
  const router = useRouter()
  const availableItems = getAvailableUpgradeItems(materials)
  const findItem = value => availableItems.find(item => item.value === value)
  const catalogGroups = getUpgradeCatalogGroups(materials)
  const latest = catalogGroups[0].items.find(item => item.finishes && !item.sealable)

  // A shared plan is a sandbox. Following its link never replaces the
  // numbers a player has entered in the ordinary workbench in this tab.
  const personalStock = useState('upgrade-material-stock', () => ({}))
  const lastPlan = useState('upgrade-last-plan', () => null)
  const stock = ref(personalStock.value)
  const itemValue = ref(availableItems[0].value)
  const currentLevel = ref('0')
  const targetLevel = ref('1')
  const quantity = ref('1')
  const undoStock = ref(null)
  const inspected = ref(null)
  const itemPickerOpen = ref(false)
  const selectionElement = ref(null)
  let changedInPicker = false
  const recentItemValues = ref([])
  const shareCopyStatus = ref('idle')
  const shareCopyTimeout = ref(null)

  const selectedItem = computed(() => findItem(itemValue.value))
  const maxLevel = computed(() => selectedItem.value.rows.length)
  const finishes = computed(() => (selectedItem.value.finishes ?? []).map(findItem))
  const finish = computed(() => finishes.value.find(item => item.value === targetLevel.value))
  const names = computed(() => (finish.value ?? selectedItem.value).materials)
  const inventory = computed(() => names.value.map(name => stock.value[getMaterial(name).id] ?? '0'))
  const currentLevelNumber = computed(() => Number(currentLevel.value))
  const plan = computed(() => calculateUpgradePlan({
    item: selectedItem.value,
    finish: finish.value,
    currentLevel: currentLevel.value,
    targetLevel: targetLevel.value,
    quantity: quantity.value,
    inventory: inventory.value,
  }))

  function levelOption(level) {
    const grade = selectedItem.value.levelNames?.[level]
    return { value: String(level), label: '+' + level + (grade ? ' ' + grade : '') }
  }
  const currentLevelOptions = computed(() =>
    Array.from({ length: maxLevel.value + (finishes.value.length ? 1 : 0) }, (_, i) => levelOption(i)),
  )
  const targetLevelOptions = computed(() => [
    ...Array.from({ length: maxLevel.value - currentLevelNumber.value },
      (_, i) => levelOption(currentLevelNumber.value + i + 1)),
    ...finishes.value.map(item => ({ value: item.value, label: item.targetLabel ?? item.transition[1] })),
  ])
  const activeRangePreset = computed(() => {
    if (finish.value) return 'finish'
    if (currentLevelNumber.value === 0 && Number(targetLevel.value) === maxLevel.value) return 'full'
    if (Number(targetLevel.value) === currentLevelNumber.value + 1) return 'next'
    return Number(targetLevel.value) === maxLevel.value ? 'to-max' : ''
  })
  const quantityInvalid = computed(() => {
    const value = Number(quantity.value)
    return !Number.isInteger(value) || value < 1 || value > 999
  })
  const inventoryInvalid = computed(() => inventory.value.map(amount =>
    !Number.isSafeInteger(Number(amount)) || Number(amount) < 0,
  ))
  const ownedMaterialsInvalid = computed(() => inventoryInvalid.value.some(Boolean))
  const recentItems = computed(() => recentItemValues.value.map(findItem).filter(Boolean))
  const suggestedItems = computed(() => {
    const selected = selectedItem.value
    function relevance(item) {
      return item.materials.filter(name => names.value.includes(name)).length * 8
        + (item.summary.farm === selected.summary.farm ? 4 : 0)
        + (item.summary.quarter === selected.summary.quarter ? 2 : 0)
        + (item.rows.length === selected.rows.length ? 1 : 0)
    }
    return availableItems.filter(item => item !== selected)
      .sort((a, b) => relevance(b) - relevance(a) || a.name.localeCompare(b.name))
      .slice(0, 4)
  })

  function readRoute() {
    const query = key => getQueryValue(route.query[key])
    const shared = planKeys.some(key => key in route.query)
    const source = shared ? route.query : lastPlan.value ?? {}
    const item = findItem(getQueryValue(source.item)) ?? (shared ? null : latest) ?? availableItems[0]
    itemValue.value = item.value
    const final = finishes.value.find(entry => entry.value === getQueryValue(source.finish))
    const from = clampInteger(getQueryValue(source.from), 0, item.rows.length - (final ? 0 : 1))
    currentLevel.value = String(from)
    targetLevel.value = final?.value ?? String(normalizeUpgradeTargetLevel(
      getQueryValue(source.to) ?? item.rows.length, from, item.rows.length,
    ))
    quantity.value = String(clampInteger(getQueryValue(source.qty), 1, 999))
    stock.value = personalStock.value
    if (shared) {
      const amounts = readUpgradeStock(final ?? item, query('owned'), query('stock'))
      stock.value = Object.fromEntries(names.value.map((name, i) => [getMaterial(name).id, amounts[i]]))
    }
    undoStock.value = null
    inspected.value = null
  }
  readRoute()
  watch(planKeys.map(key => () => getQueryValue(route.query[key])), () => {
    if (route.path !== '/upgrade') return
    readRoute()
    rememberRecentItem(itemValue.value)
  })
  watch(currentLevelNumber, level => {
    if (!finish.value && Number(targetLevel.value) <= level) {
      targetLevel.value = targetLevelOptions.value[0].value
    }
  })
  watch([selectedItem, finish], () => {
    undoStock.value = null
    inspected.value = null
  })
  watch(plan, () => { shareCopyStatus.value = 'idle' })

  function rangeQuery() {
    return {
      item: itemValue.value,
      from: plan.value.currentLevel,
      to: plan.value.targetLevel,
      finish: finish.value?.value,
      qty: plan.value.quantity,
    }
  }
  onMounted(() => {
    recentItemValues.value = readRecentItemValues()
    rememberRecentItem(itemValue.value)
  })
  onBeforeUnmount(() => {
    if (stock.value === personalStock.value) lastPlan.value = rangeQuery()
    clearTimeout(shareCopyTimeout.value)
  })

  function openItemPicker() {
    changedInPicker = false
    itemPickerOpen.value = true
  }

  function focusSelection(event) {
    if (event && !changedInPicker) return
    event?.preventDefault()
    selectionElement.value?.focus({ preventScroll: true })
    if (selectionElement.value?.getBoundingClientRect().top < 0) {
      selectionElement.value.scrollIntoView({ block: 'start' })
    }
  }

  function selectItem(value) {
    const item = findItem(value)
    if (!item) return
    if (value !== itemValue.value) {
      itemValue.value = value
      currentLevel.value = '0'
      targetLevel.value = String(item.rows.length)
      changedInPicker = itemPickerOpen.value
      if (!changedInPicker) nextTick(focusSelection)
    }
    itemPickerOpen.value = false
    rememberRecentItem(value)
  }

  function applyRangePreset(value) {
    if (!value || (value === 'next' && currentLevelNumber.value === maxLevel.value)) return
    if (value === 'full') currentLevel.value = '0'
    if (value === 'finish') targetLevel.value = finishes.value[0].value
    else if (value === 'next') targetLevel.value = targetLevelOptions.value[0].value
    else if (currentLevelNumber.value < maxLevel.value) targetLevel.value = String(maxLevel.value)
  }

  function normalizeQuantity() {
    quantity.value = String(clampInteger(quantity.value, 1, 999))
  }

  function setOwned(name, value) {
    const id = getMaterial(name).id
    if (stock.value[id] === String(value)) return
    undoStock.value = null
    stock.value[id] = String(value)
  }

  function normalizeOwnedMaterials(index) {
    const resource = plan.value.supplies[index]
    setOwned(resource.name, resource.owned)
  }

  function resetStock() {
    const previous = undoStock.value
    const values = inventory.value
    names.value.forEach((name, index) => setOwned(name, previous ? previous[index] : 0))
    undoStock.value = previous ? null : values
  }

  function copyPlanLink() {
    const href = router.resolve({
      path: '/upgrade',
      query: {
        ...rangeQuery(),
        owned: plan.value.ownedMaterials || undefined,
        stock: plan.value.supplies.slice(1).some(r => r.owned)
          ? plan.value.supplies.map(r => r.owned).join('.')
          : undefined,
      },
    }).href
    return copyPlanText('link', new URL(href, window.location.origin).toString())
  }

  function copyChecklist() {
    return copyPlanText('checklist', formatUpgradeChecklist(selectedItem.value, plan.value))
  }

  async function copyPlanText(kind, text) {
    try {
      await writeClipboardText(text)
      setShareCopyStatus(kind + '-copied')
    }
    catch {
      setShareCopyStatus(kind + '-failed')
    }
  }

  function setShareCopyStatus(status) {
    shareCopyStatus.value = status
    if (shareCopyTimeout.value) {
      clearTimeout(shareCopyTimeout.value)
    }
    shareCopyTimeout.value = setTimeout(() => {
      shareCopyStatus.value = 'idle'
    }, 1800)
  }

  function rememberRecentItem(value) {
    if (!availableItems.some(item => item.value === value)) {
      return
    }

    recentItemValues.value = [
      value,
      ...recentItemValues.value.filter(itemValue => itemValue !== value),
    ].slice(0, 5)

    try {
      localStorage.setItem(recentItemsStorageKey, JSON.stringify(recentItemValues.value))
    }
    catch {
      // Recent items are a convenience; calculations do not depend on storage.
    }
  }

  return {
    itemValue,
    currentLevel,
    targetLevel,
    quantity,
    inventory,
    inventoryInvalid,
    itemPickerOpen,
    selectionElement,
    focusSelection,
    shareCopyStatus,
    quantityInvalid,
    ownedMaterialsInvalid,
    availableItems,
    selectedItem,
    maxLevel,
    currentLevelNumber,
    finish,
    finishes,
    inspected,
    setOwned,
    undoStock,
    resetStock,
    currentLevelOptions,
    targetLevelOptions,
    activeRangePreset,
    catalogGroups,
    recentItems,
    suggestedItems,
    plan,
    openItemPicker,
    selectItem,
    applyRangePreset,
    normalizeQuantity,
    normalizeOwnedMaterials,
    copyPlanLink,
    copyChecklist,
    formatNumber: formatUpgradeNumber,
    formatFee: formatUpgradeFee,
  }
}

function getQueryValue(value) {
  return Array.isArray(value) ? value[0] : value
}

function readRecentItemValues() {
  try {
    const parsed = JSON.parse(localStorage.getItem(recentItemsStorageKey) || '[]')
    return Array.isArray(parsed) ? parsed.filter(value => typeof value === 'string') : []
  }
  catch {
    return []
  }
}

async function writeClipboardText(value) {
  const copyTarget = document.createElement('textarea')
  copyTarget.value = value
  copyTarget.setAttribute('readonly', '')
  copyTarget.style.position = 'fixed'
  copyTarget.style.opacity = '0'
  document.body.append(copyTarget)
  copyTarget.select()
  let copied = false
  try {
    copied = document.execCommand('copy')
  }
  catch {
    // Some browsers throw here; the Clipboard API remains available as a fallback.
  }
  finally {
    copyTarget.remove()
  }

  if (copied) {
    return
  }

  if (navigator.clipboard?.writeText) {
    await Promise.race([
      navigator.clipboard.writeText(value),
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Clipboard access timed out.')), 1000)
      }),
    ])
    return
  }

  throw new Error('Clipboard access is unavailable.')
}
