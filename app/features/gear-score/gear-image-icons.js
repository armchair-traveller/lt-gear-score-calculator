import catalog from '../../data/gear-image-catalog.en.json' with { type: 'json' }

// Review and Quality Odds only need the row containing the displayed item.
// Keep artwork out of the recognition worker and Discord handler.
const { columns, rows } = catalog.atlas
const strips = Array.from({ length: rows }, (_, row) =>
  new URL(`../../data/gear-image-icons/${row}.webp`, import.meta.url).href)
const icons = new Map(Object.values(catalog.series).flatMap(series => Object.values(series.names).flat()))

export function getTooltipIconStyle(name) {
  const index = icons.get(name)
  if (index == null) return null
  const strip = strips[Math.floor(index / columns)]
  const x = (index % columns) / (columns - 1) * 100
  return {
    backgroundImage: `url("${strip}")`,
    backgroundPosition: `${x}% 0%`,
    backgroundSize: `${columns * 100}% 100%`,
    backgroundRepeat: 'no-repeat',
  }
}
