import assert from 'node:assert/strict'
import test from 'node:test'
import { createDiscordJobLimiter } from '../server/utils/discord-rate-limit.js'

test('ten singles can run back to back before the first six-second refill', () => {
  const limiter = createDiscordJobLimiter()
  for (let index = 0; index < 10; index++) {
    const lease = limiter.acquire('one', index * 100)
    assert.equal(lease.ok, true)
    lease.release()
  }
  assert.deepEqual(limiter.acquire('one', 1_000), {
    ok: false,
    code: 'COOLDOWN',
    remaining: 0,
    retryAfterSeconds: 5,
  })
  assert.equal(limiter.acquire('one', 5_999).retryAfterSeconds, 1)
  assert.equal(limiter.acquire('one', 6_000).ok, true)
})

test('batch admission is atomic and retries wait only for the missing credits', () => {
  const limiter = createDiscordJobLimiter()
  limiter.acquire('one', 0, 10).release()
  assert.equal(limiter.available('one', 0), 0)
  assert.deepEqual(limiter.acquire('one', 13_500, 4), {
    ok: false,
    code: 'COOLDOWN',
    remaining: 2,
    retryAfterSeconds: 11,
  })
  assert.equal(limiter.activeJobs, 0)
  assert.equal(limiter.available('one', 13_500), 2)
  assert.equal(limiter.acquire('one', 24_000, 4).ok, true)
  assert.equal(limiter.available('one', 24_000), 0)
})

test('singles and batches share a bucket, preserve partial refills and cap at ten', () => {
  const limiter = createDiscordJobLimiter()
  limiter.acquire('one', 0, 8).release()
  limiter.acquire('one', 5_999).release()
  assert.equal(limiter.available('one', 6_000), 2)
  limiter.acquire('one', 6_000, 2).release()
  assert.equal(limiter.available('one', 65_999), 9)
  assert.equal(limiter.available('one', 120_000), 10)
  limiter.acquire('one', 120_000, 10).release()
  assert.equal(limiter.available('one', 120_000), 0)
})

test('release refunds unstarted files at most once and preserves previous charges', () => {
  const limiter = createDiscordJobLimiter()
  limiter.acquire('one', 0).release()
  const batch = limiter.acquire('one', 0, 9)
  batch.release(3)
  assert.equal(limiter.available('one', 0), 3)
  const retry = limiter.acquire('one', 0, 3)
  batch.release(9)
  assert.equal(limiter.activeJobs, 1)
  assert.equal(limiter.available('one', 0), 0)
  retry.release(3)
  assert.equal(limiter.available('one', 0), 3)
})

test('impossible batch sizes do not affect capacity or create jobs', () => {
  const limiter = createDiscordJobLimiter()
  for (const count of [0, -1, 1.5, 11, NaN, '3']) {
    assert.equal(limiter.acquire('one', 0, count).code, 'INVALID_COUNT')
  }
  assert.equal(limiter.available('one', 0), 10)
  assert.equal(limiter.activeJobs, 0)
})
