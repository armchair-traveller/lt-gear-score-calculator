export function registerDiscordBackgroundTask(event, promise) {
  // Nitro exposes the platform hook (including Vercel's) on the request.
  // H3's event.waitUntil silently does nothing when that hook is absent.
  if (typeof event.req.waitUntil !== 'function') {
    throw new Error('This server runtime does not support background request work.')
  }
  event.waitUntil(promise)
}
