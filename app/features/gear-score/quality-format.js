const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const compact = new Intl.NumberFormat('en-US', {
  notation: 'compact', maximumSignificantDigits: 3,
})

export function formatCount(value) {
  if (!Number.isFinite(value)) return '—'
  if (value >= 1e15) return value.toExponential(2)
  return value >= 10000 ? compact.format(value) : count.format(value)
}

function formatEly(value) {
  if (value >= 1e15) return value.toExponential(2)
  for (const [unit, suffix] of [[1e12, 't'], [1e9, 'b'], [1e6, 'm']]) {
    if (value >= unit) return formatCount(value / unit) + suffix
  }
  return formatCount(value)
}

export function formatMaterialCost(cost) {
  if (!cost || !Number.isFinite(cost.hammers)) return '—'
  const hammers = formatCount(cost.hammers)
  const text = hammers + (hammers === '1' ? ' hammer' : ' hammers')
  return cost.ely > 0 ? text + ' · ' + formatEly(cost.ely) + ' Ely' : text
}
