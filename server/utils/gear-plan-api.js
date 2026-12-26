import { assertBodySize, HTTPError } from 'nitro/h3'
import { and, eq } from 'drizzle-orm'
import {
  GearPlanValidationError,
  gearPlanValidationCode,
  gearPlanValidationMessage,
  parseGearPlanSnapshot,
  parseGearPlanStrict,
} from '../../app/features/gear-plan/plan-validation.js'
import { gearPlan } from '../db/gear-plan-schema.js'

export const gearPlanConflictCode = 'GEAR_PLAN_CONFLICT'
export const gearPlanUnavailableCode = 'GEAR_PLAN_UNAVAILABLE'
export const gearPlanBodyLimitBytes = 32 * 1024

export function setGearPlanCacheHeaders(event) {
  for (const headers of [event.res.headers, event.res.errHeaders]) {
    headers.set('cache-control', 'private, no-store')
    headers.set('pragma', 'no-cache')
  }
  event.res.errHeaders.set('referrer-policy', 'no-referrer')
  event.res.errHeaders.set('x-content-type-options', 'nosniff')
  event.res.errHeaders.set('x-frame-options', 'DENY')
}

export function normalizeGearPlanRouteError(error) {
  if (HTTPError.isError(error)) {
    return error
  }

  return new HTTPError('Cloud planner is temporarily unavailable.', {
    status: 503,
    data: {
      code: gearPlanUnavailableCode,
    },
  })
}

export async function requireGearPlanUserId(event, auth) {
  let result
  try {
    result = await auth.api.getSession({
      headers: event.req.headers,
      query: {
        disableCookieCache: true,
      },
      returnHeaders: true,
    })
  }
  catch {
    throw new HTTPError('Account data is temporarily unavailable.', {
      status: 503,
      data: {
        code: gearPlanUnavailableCode,
      },
    })
  }

  for (const cookie of result.headers.getSetCookie()) {
    event.res.headers.append('set-cookie', cookie)
    event.res.errHeaders.append('set-cookie', cookie)
  }

  const userId = result.response?.user?.id
  if (typeof userId !== 'string' || !userId) {
    throw new HTTPError('Sign in to use cloud planner storage.', { status: 401 })
  }

  return userId
}

export function requireGearPlanSameOrigin(event, auth, expectedOrigin) {
  const trustedOrigin = expectedOrigin || new URL(auth.options.baseURL).origin
  if (event.req.headers.get('origin') !== trustedOrigin) {
    throw new HTTPError('Cross-origin planner updates are not allowed.', { status: 403 })
  }
}

export async function readPlannerJson(event, maxBytes, label) {
  const contentType = event.req.headers.get('content-type') || ''
  if (contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    throw new HTTPError(`${label} must use application/json.`, { status: 415 })
  }

  assertBodySize(event, maxBytes)
  const rawBody = await event.req.text()
  if (!rawBody) {
    throw new HTTPError(`${label} body is required.`, { status: 400 })
  }

  try {
    return JSON.parse(rawBody)
  }
  catch {
    throw new HTTPError(`${label} contains invalid JSON.`, { status: 400 })
  }
}

export async function readGearPlanPutBody(event) {
  const body = await readPlannerJson(event, gearPlanBodyLimitBytes, 'Planner update')
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HTTPError('Planner update body is invalid.', { status: 400 })
  }

  const expectedRevision = body.expectedRevision
  if (
    !Number.isSafeInteger(expectedRevision)
    || expectedRevision < 0
    || expectedRevision >= Number.MAX_SAFE_INTEGER
  ) {
    throw new HTTPError('Planner revision is invalid.', { status: 400 })
  }

  let plan
  try {
    plan = parseGearPlanStrict(body.plan)
  }
  catch (error) {
    if (!(error instanceof GearPlanValidationError)) {
      throw error
    }

    throw new HTTPError(gearPlanValidationMessage, {
      status: 422,
      data: {
        code: gearPlanValidationCode,
      },
    })
  }

  return {
    expectedRevision,
    plan,
  }
}

function formatUpdatedAt(updatedAt) {
  const date = updatedAt instanceof Date ? updatedAt : new Date(updatedAt)
  if (!Number.isFinite(date.getTime())) {
    throw new TypeError('Stored planner timestamp is invalid.')
  }
  return date.toISOString()
}

export function formatGearPlanSnapshot(row) {
  if (!row) {
    return {
      plan: null,
      revision: 0,
      updatedAt: null,
    }
  }

  const plan = parseGearPlanSnapshot(row.plan)
  if (row.schemaVersion !== plan.version) {
    throw new TypeError('Stored planner schema version does not match its payload.')
  }
  if (!Number.isSafeInteger(row.revision) || row.revision < 1) {
    throw new TypeError('Stored planner revision is invalid.')
  }

  return {
    plan,
    revision: row.revision,
    updatedAt: formatUpdatedAt(row.updatedAt),
  }
}

export async function readGearPlanSnapshot(db, userId) {
  const [row] = await db
    .select({
      schemaVersion: gearPlan.schemaVersion,
      plan: gearPlan.plan,
      revision: gearPlan.revision,
      updatedAt: gearPlan.updatedAt,
    })
    .from(gearPlan)
    .where(eq(gearPlan.userId, userId))
    .limit(1)

  return formatGearPlanSnapshot(row)
}

export async function writeGearPlanSnapshot({
  db,
  userId,
  plan,
  expectedRevision,
}) {
  const updatedAt = new Date()
  let rows

  if (expectedRevision === 0) {
    rows = await db
      .insert(gearPlan)
      .values({
        userId,
        schemaVersion: plan.version,
        plan,
        revision: 1,
        updatedAt,
      })
      .onConflictDoNothing({ target: gearPlan.userId })
      .returning()
  }
  else {
    rows = await db
      .update(gearPlan)
      .set({
        schemaVersion: plan.version,
        plan,
        revision: expectedRevision + 1,
        updatedAt,
      })
      .where(and(
        eq(gearPlan.userId, userId),
        eq(gearPlan.revision, expectedRevision),
      ))
      .returning()
  }

  if (rows[0]) {
    return formatGearPlanSnapshot(rows[0])
  }

  const cloud = await readGearPlanSnapshot(db, userId)
  throw new HTTPError('Cloud planner changed in another session.', {
    status: 409,
    data: {
      code: gearPlanConflictCode,
      cloud,
    },
  })
}
