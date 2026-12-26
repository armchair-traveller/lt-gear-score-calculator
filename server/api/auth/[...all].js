import { defineHandler } from 'nitro/h3'
import { getAuth } from '../../utils/auth.js'

export function createAuthEventHandler(getAuthInstance = getAuth) {
  if (typeof getAuthInstance !== 'function') {
    throw new TypeError('getAuthInstance must be a function.')
  }

  return defineHandler((event) => {
    return getAuthInstance().handler(event.req)
  })
}

export default createAuthEventHandler()
