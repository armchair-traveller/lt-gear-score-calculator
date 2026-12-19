import catalog from '../../data/gear-image-catalog.en.json' with { type: 'json' }

// Keep the catalog independent of the calculator so recognition can run in a worker.
export const tooltipItems = Object.entries(catalog.series).flatMap(([type, series]) =>
  Object.entries(series.names).flatMap(([maxLevel, names]) => names.map(([name]) => ({
    name,
    gearType: series.gearType,
    pieceType: series.pieceType,
    optionType: Number(type),
    maxLevel: Number(maxLevel),
  }))),
)

const itemsByName = new Map(tooltipItems.map(item => [item.name, item]))

function formatKey({ label, percent, decimal }) {
  return JSON.stringify([label, percent, decimal])
}

// The visual vocabulary for recognition, before a particular item is known.
export const tooltipOptions = Array.from(new Map(catalog.options.map(({ label, percent, decimal }) =>
  [formatKey({ label, percent, decimal }), { label, percent, decimal }],
)).values())

// rollMax holds the maximum value at each actual level. A zero means
// a Lv. 1 placeholder. Decimal stats use tenths. The printed level can differ
// from the mechanical level, so keep the original text's levels separately.
export function getTooltipOptions(gearType, pieceType, name) {
  const piece = gearType === '[sLv10] Weapons' && ['Direct', 'Summon'].includes(pieceType)
    ? 'Hybrid'
    : pieceType
  const item = itemsByName.get(name)
  const hasTitle = item && item.gearType === gearType && item.pieceType === piece
  const series = hasTitle
    ? [catalog.series[item.optionType]]
    : Object.values(catalog.series).filter(row => row.gearType === gearType && row.pieceType === piece)

  const options = new Map()
  for (const row of series) {
    for (const index of row.options) {
      const format = catalog.options[index]
      const key = formatKey(format)
      if (!options.has(key)) options.set(key, { ...format, rollMax: {}, displayLevels: {} })
      const option = options.get(key)
      for (const rawLevel of Object.keys(format.rollMax)) {
        const level = Number(rawLevel)
        if (hasTitle && level > item.maxLevel) continue
        option.rollMax[level] = format.rollMax[level]
        option.displayLevels[level] = format.displayLevels?.[level] ?? level
      }
    }
  }

  return Array.from(options.values(), option => ({
    ...option,
    levels: Object.keys(option.rollMax).map(Number),
  })).filter(option => option.levels.length)
}
