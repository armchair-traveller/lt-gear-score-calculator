export const discordImageCapacity = 10
export const discordImageRefillMs = 6_000
const defaultMaxActiveJobs = 2

export function createDiscordJobLimiter({
  maxActiveJobs = defaultMaxActiveJobs,
} = {}) {
  const activeUsers = new Map()
  // Each screenshot pushes the time when the bucket will be full back by
  // one refill interval. This preserves partial refills between submissions.
  const fullAt = new Map()

  function available(userKey, now = Date.now()) {
    const pendingMs = Math.max(0, (fullAt.get(String(userKey || '')) ?? now) - now)
    return Math.max(0, discordImageCapacity - Math.ceil(pendingMs / discordImageRefillMs))
  }

  function check(userKey, now = Date.now(), count = 1) {
    if (!Number.isInteger(count) || count < 1 || count > discordImageCapacity) {
      return { ok: false, code: 'INVALID_COUNT', retryAfterSeconds: null }
    }

    const normalizedUserKey = String(userKey || '')
    pruneOldEntries(now)

    if (activeUsers.has(normalizedUserKey)) {
      return {
        ok: false,
        code: 'USER_ACTIVE',
        retryAfterSeconds: null,
      }
    }

    const nextFullAt = Math.max(now, fullAt.get(normalizedUserKey) ?? now) + count * discordImageRefillMs
    const waitMs = nextFullAt - now - discordImageCapacity * discordImageRefillMs
    if (waitMs > 0) {
      return {
        ok: false,
        code: 'COOLDOWN',
        remaining: available(normalizedUserKey, now),
        retryAfterSeconds: Math.ceil(waitMs / 1000),
      }
    }
    return { ok: true, nextFullAt, remaining: available(normalizedUserKey, now) }
  }

  function acquire(userKey, now = Date.now(), count = 1) {
    const result = check(userKey, now, count)
    if (!result.ok) return result
    const { nextFullAt } = result
    const normalizedUserKey = String(userKey || '')
    if (activeUsers.size >= maxActiveJobs) {
      return {
        ok: false,
        code: 'BUSY',
        retryAfterSeconds: null,
      }
    }

    const lease = {
      ok: true,
      release(unprocessed = 0) {
        if (activeUsers.get(normalizedUserKey) !== lease) {
          return
        }

        activeUsers.delete(normalizedUserKey)
        if (Number.isInteger(unprocessed) && unprocessed > 0 && unprocessed <= count) {
          fullAt.set(normalizedUserKey, nextFullAt - unprocessed * discordImageRefillMs)
        }
      },
    }
    activeUsers.set(normalizedUserKey, lease)
    fullAt.set(normalizedUserKey, nextFullAt)
    return lease
  }

  function pruneOldEntries(now) {
    for (const [userKey, timestamp] of fullAt) {
      if (timestamp <= now && !activeUsers.has(userKey)) {
        fullAt.delete(userKey)
      }
    }
  }

  function reset() {
    activeUsers.clear()
    fullAt.clear()
  }

  return {
    acquire,
    available,
    check,
    reset,
    get activeJobs() {
      return activeUsers.size
    },
  }
}

export const discordJobLimiter = createDiscordJobLimiter()
