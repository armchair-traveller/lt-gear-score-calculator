import equipment from '../../data/item-enhancement-materials.en.json' with { type: 'json' }
import catalog from '../../data/upgrade-materials.en.json' with { type: 'json' }

const itemNames = new Set([
  ...equipment.flatMap(item => [item.name, ...(item.aliases ?? [])]),
  ...Object.keys(catalog.materials),
].map(name => name.toLowerCase()))

const materials = new Map(Object.entries(catalog.materials).map(([name, entry]) => {
  const dungeon = catalog.dungeons[entry.dungeon]
  const source = dungeon.name + (entry.difficulty ? ' · Difficulty ' + entry.difficulty : '')
  const icon = new URL(`../../data/material-icons/${entry.id}.webp`, import.meta.url).href
  return [name, { ...entry, name, dungeon, source, icon }]
}))

export function getMaterial(name) {
  return materials.get(name)
}

export function getUpgradeSearchText(item) {
  const ingredients = (item.materials ?? []).map(getMaterial)
  return [
    item.name, ...(item.aliases ?? []),
    item.sealable ? 'Tradable when sealed' : 'Untradable',
    item.summary.farm, item.summary.quarter, item.summary.max,
    ...ingredients.flatMap(row => [
      row.name, row.source, row.difficulty ? 'Stage ' + row.difficulty : '', ...(row.dungeon.aliases ?? []),
    ]),
  ].join(' ')
}

export function matchesUpgradeSearch(text, search) {
  const haystack = text.toLowerCase()
  const query = search.trim().toLowerCase().replaceAll('tradeable', 'tradable')
  // Keep pasted item names together so a shared ingredient cannot match the series.
  if (itemNames.has(query)) return haystack.includes(query)
  const terms = query.split(/\s+/)
  return terms.every(term => term === 'tradable'
    ? haystack.includes(' tradable')
    : haystack.includes(term))
}
