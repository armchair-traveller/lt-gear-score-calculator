import assert from 'node:assert/strict'
import test from 'node:test'
import { tooltipItems } from '../app/features/gear-score/gear-image-catalog.js'
import { evaluateImportedGear } from '../app/features/gear-score/gear-evaluation.js'
import { getImportRollContext } from '../app/features/gear-score/gear-image-import-inputs.js'
import { createDraft, editLine, getReviewStats, reviewDraft, setLevel } from '../app/features/gear-score/screenshot/review.js'

const items = new Map(tooltipItems.map(item => [item.name, item]))
const maxDamage = { label: 'Dual Maximum Damage', percent: false, decimal: false, level: 2, value: 197 }

test('manual corrections offer only the stat options on the identified series', () => {
  const options = name => getReviewStats(createDraft({ item: items.get(name), lines: [maxDamage] }))
  assert.ok(options('Severance of the Silence').includes('Normal Added %'))
  assert.ok(!options("Kaulini's Silence").includes('Normal Added %'))
})

test('a missed row on a fixed-level item can be repaired or skipped without changing the source', () => {
  const tooltip = { item: items.get("Kaulini's Silence"), lines: [maxDamage, { uncertain: true }] }
  const draft = createDraft(tooltip)
  const row = draft.lines[1]
  assert.deepEqual(draft.levels, [2])
  assert.ok(reviewDraft(draft).issue)
  editLine(row, 'stat', 'Maximum Damage')
  editLine(row, 'value', '180')
  assert.equal(reviewDraft(draft).rows[1].issue, 'Duplicate stat')
  row.skipped = true
  assert.equal(reviewDraft(draft).result.lines.length, 1)
  assert.ok(reviewDraft(draft).summary)
  row.skipped = false
  editLine(row, 'stat', 'Critical Damage')
  editLine(row, 'value', '180.3')
  assert.match(reviewDraft(draft).rows[1].issue, /decimal/)
  editLine(row, 'value', '202')
  assert.match(reviewDraft(draft).rows[1].issue, /201/)
  editLine(row, 'value', '180')
  const review = reviewDraft(draft)
  assert.ok(review.summary)
  assert.deepEqual(review.rows.map(row => row.roll), [75, 89])
  assert.deepEqual(tooltip.lines[1], { uncertain: true })
})

test('title-less review requires explicit equipment confirmation and validates the printed roll', () => {
  const draft = createDraft({ lines: [{ ...maxDamage, rollPercent: 76 }] }, items.get("Kaulini's Silence"))
  assert.match(reviewDraft(draft).issue, /Confirm/)
  draft.confirmed = true
  assert.match(reviewDraft(draft).rows[0].issue, /76%/)
  editLine(draft.lines[0], 'value', '197')
  assert.ok(reviewDraft(draft).summary)
  draft.lines[0].skipped = true
  assert.match(reviewDraft(draft).issue, /at least one/)
})

test('the literal double Skill Lv.1 decimal placeholder reserves an editable slot with the correct roll pool', () => {
  const draft = createDraft({
    item: items.get('[Ascended] Mirror Ring'),
    lines: [
      { label: 'Skill Skill Cooldown Reduction', level: 1, value: 0.1, percent: true, decimal: true },
      { ...maxDamage, level: 5, value: 137 },
    ],
  })
  const review = reviewDraft(draft)
  assert.ok(review.rows[0].placeholder)
  assert.deepEqual(getImportRollContext(review.result).seededStats, ['Cooldown Reduction'])
  assert.deepEqual(evaluateImportedGear(review.result).statInputs.slice(0, 2), [0, 137])
  draft.lines[0].skipped = true
  assert.deepEqual(getImportRollContext(reviewDraft(draft).result).seededStats, [])
  draft.lines[0].skipped = false
  editLine(draft.lines[0], 'value', '7.1')
  assert.equal(reviewDraft(draft).rows[0].roll, 95)
  assert.ok(reviewDraft(draft).summary)
})

test('mixed levels survive review, and switching to one level revalidates all rows', () => {
  const item = items.get('[Ascended] Annihilation of Might')
  const draft = createDraft({
    item,
    lines: [
      { ...maxDamage, level: 4, value: 272 },
      { ...maxDamage, label: 'Attack / Elemental Intensity', percent: true, level: 3, value: 16 },
    ],
  })
  assert.equal(draft.split, true)
  assert.deepEqual(evaluateImportedGear(reviewDraft(draft).result).lineEnchantLevels, [4, 3, 4, 4, 4])
  setLevel(draft, 3)
  assert.ok(reviewDraft(draft).issue)
  setLevel(draft, 4)
  assert.deepEqual(reviewDraft(draft).rows.map(row => row.roll), [99, 88])
  assert.ok(reviewDraft(draft).summary)
})

test('an ambiguous Nova Stone line with no bracket needs confirmation', () => {
  const draft = createDraft({
    item: items.get("[Ascended] Kaulini's Spirit"),
    lines: [{ label: 'Strength / Magic', level: 2, percent: true, decimal: false, value: 13 }],
  })
  assert.match(reviewDraft(draft).rows[0].issue, /more than one/)
})
