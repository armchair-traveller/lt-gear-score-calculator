import { defineHandler, getRouterParam } from 'nitro/h3'
import { getDatabase } from '../../utils/auth.js'
import { setGearPlanCacheHeaders } from '../../utils/gear-plan-api.js'
import {
  getPublicBuildReadOutcome,
  normalizePublicBuildRouteError,
  publicBuildOutcome,
  readPublicGearPlan,
  writePublicBuildOutcome,
} from '../../utils/public-build-api.js'

export function createPublicBuildGetHandler({
  getDatabaseInstance = getDatabase,
  writeOutcome = writePublicBuildOutcome,
} = {}) {
  return defineHandler(async (event) => {
    setGearPlanCacheHeaders(event)

    try {
      const publicBuild = await readPublicGearPlan(
        getDatabaseInstance(),
        getRouterParam(event, 'slug'),
      )
      writeOutcome(publicBuildOutcome.readFound)
      return publicBuild
    }
    catch (error) {
      const normalizedError = normalizePublicBuildRouteError(error)
      writeOutcome(getPublicBuildReadOutcome(normalizedError))
      return Response.json(normalizedError.toJSON(), { status: normalizedError.status })
    }
  })
}

export default createPublicBuildGetHandler()
