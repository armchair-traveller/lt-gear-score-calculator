import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { getTooltipOptions, tooltipItems, tooltipOptions } from '../app/features/gear-score/gear-image-catalog.js'
import { getTooltipIconStyle } from '../app/features/gear-score/gear-image-icons.js'
import { optionColumns, titleColumns } from '../app/features/gear-score/screenshot/columns.js'
import { resolveTooltip } from '../app/features/gear-score/screenshot/resolve.js'
import { evaluateImportedGear } from '../app/features/gear-score/gear-evaluation.js'
import { decimalStats } from '../app/features/gear-score/data.js'
import { getFinalStatValue } from '../app/features/gear-score/score-calculation.js'
import gears, { getBaseEnchantLevel, getGearImageKey, getGearPieceNames } from '../app/utils/gear.js'
import catalog from '../app/data/gear-image-catalog.en.json' with { type: 'json' }

const titles = new Map(tooltipItems.map(item => [item.name, item]))
const profiles = new Map(tooltipItems.map(item => [[item.optionType, item.maxLevel].join('/'), item]))

function optionsFor(name) {
  const item = titles.get(name)
  assert.ok(item, name)
  return getTooltipOptions(item.gearType, item.pieceType, name)
}

test('the comparison tooltips have independent series, enhancements and enchant limits', () => {
  assert.deepEqual(titles.get("Kaulini's Silence"), {
    name: "Kaulini's Silence", gearType: '[sLv10] Weapons', pieceType: 'Hybrid', optionType: 226, maxLevel: 2,
  })
  assert.deepEqual(titles.get('[Ascended] Annihilation of Might'), {
    name: '[Ascended] Annihilation of Might', gearType: '[8000] Weapons', pieceType: 'Weapon', optionType: 187, maxLevel: 4,
  })
  assert.equal(titles.get("[Ascended] Kaulini's Silence").maxLevel, 5)
  const nova = optionsFor("Kaulini's Silence")
  assert.deepEqual(getTooltipOptions('[sLv10] Weapons', 'Summon', "Kaulini's Silence"), nova)
  assert.deepEqual(nova.filter(option => option.label === 'Attack / Elemental Intensity')
    .map(option => [option.stat, option.percent, option.rollMax[2]]), [
    ['Attack/Intensity %', true, 21],
    ['Attack/Intensity', false, 351],
  ])
  assert.ok(!nova.some(option => option.stat === 'Normal Added %'))
  assert.ok(optionsFor('Severance of the Silence').some(option => option.stat === 'Normal Added %'))
})

const iconSize = 128
const { columns, rows } = catalog.atlas

function iconStrip(row) {
  return new URL(`../app/data/gear-image-icons/${row}.webp`, import.meta.url)
}

test('title icons share artwork across enhancements and point to populated xBRZ cells', async () => {
  assert.equal(getTooltipIconStyle('unknown'), null)
  assert.deepEqual(getTooltipIconStyle("Kaulini's Silence"), getTooltipIconStyle("[Ascended] Kaulini's Silence"))
  assert.notDeepEqual(getTooltipIconStyle("Kaulini's Silence"), getTooltipIconStyle("[Ascended] Annihilation of Might"))
  const cells = new Set()
  for (const series of Object.values(catalog.series)) {
    for (const [name, index] of Object.values(series.names).flat()) {
      const style = getTooltipIconStyle(name)
      assert.ok(index >= 0 && index < rows * columns, name)
      assert.equal(style.backgroundImage, `url("${iconStrip(Math.floor(index / columns))}")`, name)
      assert.equal(style.backgroundSize, `${columns * 100}% 100%`, name)
      const left = Math.round((columns - 1) * iconSize * parseFloat(style.backgroundPosition) / 100)
      assert.equal(left, index % columns * iconSize, name)
      cells.add(index)
    }
  }
  for (let row = 0; row < rows; row++) {
    const { data, info } = await sharp(fileURLToPath(iconStrip(row)))
      .extractChannel('alpha').raw().toBuffer({ resolveWithObject: true })
    assert.deepEqual([info.width, info.height], [columns * iconSize, iconSize])
    for (let col = 0; col < columns; col++) {
      const index = row * columns + col
      if (!cells.has(index)) continue
      const populated = data.some((alpha, i) => alpha && Math.floor(i % info.width / iconSize) === col)
      assert.ok(populated, `Empty icon ${index}`)
    }
  }
})

test('each calculator slot matches a 4× icon for its equipment in the import catalog', async () => {
  for (const gearType of Object.keys(gears)) {
    for (const piece of getGearPieceNames(gearType)) {
      const key = getGearImageKey(gearType, piece)
      const file = fileURLToPath(new URL('../app/assets/' + key, import.meta.url))
      const image = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      assert.deepEqual([image.info.width, image.info.height], [iconSize, iconSize], key)
      const slot = ['Direct', 'Summon'].includes(piece) ? 'Hybrid' : piece
      const indexes = new Set(Object.values(catalog.series)
        .filter(row => row.gearType === gearType && row.pieceType === slot)
        .flatMap(row => Object.values(row.names).flat().map(([, index]) => index)))
      let match = false
      for (const index of indexes) {
        const strip = iconStrip(Math.floor(index / columns))
        const cell = await sharp(fileURLToPath(strip)).extract({
          left: index % columns * iconSize, top: 0, width: iconSize, height: iconSize,
        }).raw().toBuffer()
        // Encoders may discard RGB values under fully transparent pixels.
        match = cell.every((value, i) => value === image.data[i] || (i % 4 !== 3 && cell[i | 3] === 0))
        if (match) break
      }
      assert.ok(match, key)
    }
  }
})

test('the same calculator key can have different printed labels and units across sets', () => {
  const boss = name => optionsFor(name).find(option => option.stat === 'Boss Added')
  assert.equal(boss('Annihilation of Veneration').percent, false)
  assert.equal(boss('Severance of the Spirit').percent, true)
  const accuracy = name => optionsFor(name).find(option => option.stat === 'Accuracy')
  assert.equal(accuracy('Grendel Helmet').label, 'Dual Accuracy')
  assert.equal(accuracy('[Legendary] Grendel Helmet').label, 'Physical / Magic Accuracy')
  assert.equal(accuracy('[Legendary] Grendel Helmet').percent, true)

  const cooldown = name => optionsFor(name).find(option => option.stat === 'Cooldown Reduction' && option.levels.includes(2))
  assert.equal(cooldown('Mirror Ring').label, 'Skill Cooldown Reduction')
  assert.equal(cooldown('Belial Ring').label, 'Cooldown Reduction')
  assert.equal(cooldown('Mirror Ring').rollMax[2], 56)
})

test('literal level typos and placeholders stay distinct from real Lv. 1 rolls', () => {
  const stone = optionsFor("[Ascended] Kaulini's Spirit")
  const strength = stone.find(option => option.stat === 'Strength/Magic %')
  assert.equal(strength.displayLevels[5], 2)
  assert.equal(strength.rollMax[5], 17)
  assert.equal(strength.rollMax[1], 0)
  const luck = optionsFor('Icarus Gloves').find(option => option.label === 'Luck')
  assert.equal(luck.stat, 'Other (Non-damaging)')
  assert.equal(luck.rollMax[1], 0)
  assert.ok(luck.rollMax[2] > 0)
  assert.ok(optionsFor('Mutant Clawrence Badge 6 +30').every(option => option.rollMax[1] > 0))
})

test('every supported piece has recognizable titles and a matching option vocabulary', () => {
  assert.equal(titles.size, tooltipItems.length)
  for (const name of titles.keys()) {
    for (const char of name) assert.ok(titleColumns[char], name)
  }
  for (const { label } of tooltipOptions) {
    for (const char of label) assert.ok(optionColumns[char], label)
  }
  for (const gearType of Object.keys(gears)) {
    for (const piece of getGearPieceNames(gearType)) {
      const options = getTooltipOptions(gearType, piece)
      assert.ok(options.length, `${gearType} ${piece}`)
      for (const option of options) {
        assert.ok(gears[gearType][piece].Stats[option.stat], option.stat)
        assert.equal(option.decimal, decimalStats.includes(option.stat))
        assert.ok(tooltipOptions.some(format =>
          format.label === option.label && format.percent === option.percent && format.decimal === option.decimal))
      }
    }
  }
})

test('every series and enchant limit can produce a score from a recognized tooltip', () => {
  for (const item of profiles.values()) {
    const { name, maxLevel } = item
    const lines = optionsFor(name)
      .filter(option => option.rollMax[maxLevel] && option.stat !== 'Other (Non-damaging)')
      .slice(0, 5)
      .map(option => ({
        label: option.label,
        level: option.displayLevels[maxLevel],
        value: option.rollMax[maxLevel] / (option.decimal ? 10 : 1),
        decimal: option.decimal,
        percent: option.percent,
        rollPercent: 100,
      }))
    const result = evaluateImportedGear(resolveTooltip({ item, lines }))
    assert.equal(result.inputEnchantLevel, maxLevel, name)
    assert.ok(Number.isFinite(result.summary.score), name)
  }
})

test('all tooltip maxima match the calculator scoring ranges', () => {
  // Names with the same option type and enchant limit share a profile.
  for (const { name, gearType, pieceType, maxLevel } of profiles.values()) {
    const baseLevel = getBaseEnchantLevel(gearType)
    const options = optionsFor(name)
    assert.ok(options.length, name)
    for (const option of options) {
      for (const level of option.levels) {
        assert.ok(level <= maxLevel, name)
        if (level < baseLevel) {
          assert.equal(option.rollMax[level], 0)
          continue
        }
        if (option.stat === 'Other (Non-damaging)') continue
        const max = getFinalStatValue(gears[gearType][pieceType].Stats[option.stat], level - baseLevel)
        assert.equal(option.rollMax[level], Math.round(max * (option.decimal ? 10 : 1)), `${name} ${option.stat} Lv. ${level}`)
      }
    }
  }
})
