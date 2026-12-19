import assert from 'node:assert/strict'
import test from 'node:test'
import { optionColumns, titleColumns } from '../app/features/gear-score/screenshot/columns.js'
import { scan } from '../app/features/gear-score/screenshot/reader.js'
import { resolveTooltip } from '../app/features/gear-score/screenshot/resolve.js'

// Exercise the full detector on varied titles, punctuation and value formats
// without needing images of every item. Real captures cover scaling separately.
function renderTooltip(title, lines) {
  const width = 360
  const height = 110 + 15 * lines.length
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  function draw(text, y, font, color) {
    const columns = [...text].flatMap(char => font[char])
    const left = font === titleColumns ? Math.floor((width - columns.length) / 2) : 12
    columns.forEach((column, x) => {
      for (let bit = 0; bit < 11; bit++) {
        if (column & (1 << bit)) data.set(color, ((y + bit) * width + left + x) * 4)
      }
    })
  }
  draw(title, 12, titleColumns, [255, 117, 188])
  draw('Durability: 295', 42, optionColumns, [0, 0, 0])
  lines.forEach((line, i) => draw(line, 72 + i * 15, optionColumns, [35, 60, 255]))
  draw('Awakening:[1] Dual Damage +23', height - 30, optionColumns, [255, 45, 0])
  return { width, height, data }
}

const samples = {
  '[Ascended] Severance of the Spirit': [
    'Lv. 5 Boss Added Damage +62401% [100%]',
    'Lv. 5 Attack / Elemental Intensity +261 [100%]',
  ],
  '[Ascended] Mirror Ring': [
    'Lv. 5 Skill Cooldown Reduction +7.1% [95%]',
    'Lv. 1 Attack / Elemental Intensity +1%',
    'Lv. 5 Basic Stats +20111 [98%]',
  ],
  '[Legendary] Grendel Helmet': [
    'Lv. 5 Physical / Magic Accuracy +231% [100%]',
    'Lv. 5 Normal Damage Amplification +6.0% [100%]',
  ],
  'Combined Emeraldia Crystal': ['Lv. 4 Luck +20801 [100%]', 'Lv. 1 Dual Static Damage +1'],
  '[Ascended] Annihilation of Veneration': ['Lv. 4 Boss Added Damage +28601', 'Lv. 4 Strength / Magic +17401'],
  'Combined Ring of Tears': ['Lv. 4 Skill Cooldown Reduction +6.1%'],
  'Combined Helmet of the Garden': ['Lv. 4 Strength/Magic +26001', 'Lv. 4 Strength +21001'],
  'Lucent Twilight Tattoo': ['Lv. 3 Dual Minimum Damage +61'],
  'Lucent Crown Leuterysia': ['Lv. 3 Dual Maximum Damage +281'],
  'Mutant Clawrence Badge 6 +30': ['Lv. 1 Boss Damage Amplification +3.1% [77%]'],
  'Mutant Ent Badge': ['Lv. 1 Dual Static Damage +11111 [37%]'],
}

test('reads gear across families, keeping decimal places, trailing ones, units and optional rolls separate', () => {
  for (const [title, expected] of Object.entries(samples)) {
    const results = scan(renderTooltip(title, expected))
    assert.equal(results.length, 1, title)
    assert.equal(results[0].item?.name, title)
    const actual = results[0].lines.map(line => {
      assert.equal(line.uncertain, false, title)
      const number = line.value.toFixed(line.decimal ? 1 : 0)
      const roll = line.rollPercent == null ? '' : ` [${line.rollPercent}%]`
      return `Lv. ${line.level} ${line.label} +${number}${line.percent ? '%' : ''}${roll}`
    })
    assert.deepEqual(actual, expected, title)
    const { lines } = resolveTooltip(results[0])
    assert.ok(lines.every(line => line.stat && line.status !== 'needs_review'), title)
  }
})
