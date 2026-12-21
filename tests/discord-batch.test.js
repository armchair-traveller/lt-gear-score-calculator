import assert from 'node:assert/strict'
import test from 'node:test'
import { evaluateImportedGear } from '../app/features/gear-score/gear-evaluation.js'
import { parseGearPlanShare } from '../app/features/gear-plan/plan-state.js'
import { buildDiscordBatch, getDiscordGearPosition } from '../server/utils/discord-batch.js'

function score(pieceType, lines, gearType = '[9999] Armor') {
  return evaluateImportedGear({
    gearType,
    pieceType,
    equipment: { source: 'image', status: 'resolved' },
    inputEnchantLevel: Math.max(...lines.map(([, , level = 2]) => level)),
    lines: lines.map(([stat, value, level = 2]) => ({ stat, value, level, status: 'matched' })),
  })
}

const helmet = score('Helmet', [
  ['Critical Damage', 90],
  ['Normal Amplification', 4.7, 5],
  ['Basic Stats', 10000, 3],
])
const gloves = score('Gloves', [
  ['Critical Damage', 40],
  ['Attack/Intensity %', 8],
  ['Boss Amplification', 2],
])

test('ten copies of one piece keep every upload, including exact ties, in a stable DI ranking', () => {
  const values = [35, 70, 85, 20, 85, 75, 75, 45, 92, 60]
  const results = values.map(value => ({
    evaluation: score('Helmet', [['Critical Damage', value]]),
  }))
  const batch = buildDiscordBatch(results)
  assert.deepEqual(batch.items.map(item => item.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  assert.deepEqual(batch.items.map(item => item.evaluation), results.map(result => result.evaluation))
  assert.equal(batch.comparisons.length, 1)
  assert.equal(batch.comparisons[0].position, 'Helmet')
  assert.deepEqual(batch.comparisons[0].items.map(item => item.number), [9, 3, 5, 6, 7, 2, 10, 8, 1, 4])
  assert.equal(batch.comparisons[0].projectedLeader, batch.items[8])
  assert.deepEqual(batch.priorities, [])
  assert.equal(batch.plannerPath, '')
})

test('two tooltips retain their labels and rank by current DI even when projected DI favors the other item', () => {
  const { comparisons } = buildDiscordBatch([
    { number: '1L', evaluation: score('Helmet', [['Critical Damage', 113]]) },
    { number: '1R', evaluation: score('Helmet', [['Critical Damage', 118, 5]]) },
  ])
  const [first, second] = comparisons[0].items
  assert.equal(first.number, '1R')
  assert.equal(second.number, '1L')
  assert.equal(comparisons[0].projectedLeader, second)
  assert.equal(first.evaluation.projection.rating, first.evaluation.summary.ratingText)
  assert.ok(parseFloat(second.evaluation.projection.rating) > parseFloat(first.evaluation.projection.rating))
})

test('a tie at the displayed precision does not name a projected winner', () => {
  const { comparisons } = buildDiscordBatch([10000, 10001].map(value => ({
    evaluation: score('Helmet', [['Basic Stats', value]]),
  })))
  const [{ items, projectedLeader }] = comparisons
  assert.equal(items[0].evaluation.projection.rating, items[1].evaluation.projection.rating)
  assert.equal(projectedLeader, null)
})

test('projected winner must clear overlapping and touching upgrade ranges', () => {
  const compare = (...values) => buildDiscordBatch(values.map(value => ({
    evaluation: score('Helmet', [['Critical Damage', value]], '[6000] Armor'),
  }))).comparisons[0]

  // Two upgrades of 7–15 points give the first helmet a 54–70 range.
  assert.equal(compare(40, 55).projectedLeader, null)
  assert.equal(compare(40, 56).projectedLeader, null)
  assert.equal(compare(40, 57).projectedLeader.number, 2)
  assert.equal(compare(40, 57, 56).projectedLeader, null)
  assert.equal(compare(40, 57, 39).projectedLeader.number, 2)
})

test('groups mixed duplicates across series and weapon profiles without choosing a copy for the planner', () => {
  assert.equal(getDiscordGearPosition('[sLv10] Weapons', 'Direct'), 'Weapon')
  assert.equal(getDiscordGearPosition('[sLv10] Weapons', 'Summon'), 'Weapon')
  assert.equal(getDiscordGearPosition('[sLv10] Weapons', 'Stone'), 'Stone')
  const nova = score('Hybrid', [['Maximum Damage', 200]], '[sLv10] Weapons')
  const pleroma = score('Weapon', [['Maximum Damage', 114]], '[8000] Weapons')
  assert.ok(nova.summary.score > pleroma.summary.score)
  assert.ok(nova.summary.rating < pleroma.summary.rating)
  const { comparisons, priorities, plannerPath } = buildDiscordBatch([
    { evaluation: nova },
    { evaluation: helmet },
    { evaluation: pleroma },
    { evaluation: gloves },
    { evaluation: score('Helmet', [['Critical Damage', 45]], '[6000] Armor') },
  ])
  assert.deepEqual(comparisons.map(group => group.position), ['Weapon', 'Helmet'])
  assert.deepEqual(comparisons[0].items.map(item => item.number), [3, 1])
  assert.deepEqual(comparisons[1].items.map(item => item.number), [2, 5])
  assert.deepEqual(priorities.map(item => item.number), [4])
  assert.equal(plannerPath, '')
})

test('partial failures preserve original numbers, mixed enchant levels and projected planner priorities', () => {
  const error = new Error('Unreadable line')
  const { items, failures, comparisons, priorities, plannerPath } = buildDiscordBatch([
    { evaluation: helmet },
    { error, filename: 'bad.png' },
    { evaluation: gloves },
  ])
  assert.deepEqual(failures, [{ error, filename: 'bad.png', number: 2 }])
  assert.deepEqual(items.map(item => item.number), [1, 3])
  assert.deepEqual(comparisons, [])
  assert.deepEqual(priorities.map(item => item.number), [3, 1])
  assert.deepEqual(priorities.map(item => item.opportunityDI.toFixed(2)), ['6.41', '4.23'])

  const url = new URL(plannerPath, 'https://example.com')
  assert.equal(url.pathname, '/plan')
  const shared = parseGearPlanShare(url.searchParams.get('gp'))
  assert.equal(shared.error, '')
  assert.deepEqual(shared.plan.slots['[9999] Armor::Helmet'].statInput, [135, 4.7, 14600, 0, 0])
  assert.deepEqual(shared.plan.slots['[9999] Armor::Gloves'].statInput, [85, 11, 2.9, 0, 0])
})

test('unsupported planner positions and short pieces are scored without offering a partial planner link', () => {
  const { items, priorities, plannerPath } = buildDiscordBatch([
    { evaluation: gloves },
    { evaluation: score('Boots', [['Critical Damage', 80]]) },
    { evaluation: score('Helmet', [
      ['Critical Damage', 70],
      ['Normal Amplification', 3.2],
      ['Basic Stats', 11000],
    ], '[6000] Armor') },
  ])
  assert.equal(items.length, 3)
  assert.deepEqual(priorities.map(item => item.number), [1])
  assert.equal(plannerPath, '')
})

test('all failed reads have their own retry numbers and no scores or empty preview', () => {
  const batch = buildDiscordBatch([{ error: new Error('missing') }, { error: new Error('timeout') }])
  assert.deepEqual(batch.failures.map(item => item.number), [1, 2])
  assert.deepEqual(batch.items, [])
  assert.deepEqual(batch.comparisons, [])
  assert.deepEqual(batch.priorities, [])
  assert.equal(batch.plannerPath, '')
})
