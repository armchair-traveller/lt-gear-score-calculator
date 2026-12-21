import {
  getGearScoreCommandDefinition,
  getGearScoreMessageCommandDefinition,
} from '../server/utils/discord-command.js'

const applicationId = process.env.DISCORD_APPLICATION_ID
const botToken = process.env.DISCORD_BOT_TOKEN

if (!applicationId || !botToken) {
  console.error(
    'Set DISCORD_APPLICATION_ID and DISCORD_BOT_TOKEN before registering the commands.',
  )
  process.exitCode = 1
}
else {
  const endpoint = `https://discord.com/api/v10/applications/${encodeURIComponent(applicationId)}/commands`
  // Register each command independently to leave other application commands intact.
  for (const command of [getGearScoreCommandDefinition(), getGearScoreMessageCommandDefinition()]) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${botToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
    })
    const result = await response.json().catch(() => null)
    const label = command.type === 1 ? `/${command.name}` : command.name

    if (!response.ok) {
      console.error(
        `Discord registration for ${label} failed with HTTP ${response.status}.`,
        result?.message || 'Unknown Discord API error.',
      )
      process.exitCode = 1
      break
    }
    console.log(`Registered ${label} (${result.id}).`)
  }

  if (!process.exitCode) {
    const installUrl = new URL('https://discord.com/oauth2/authorize')
    installUrl.search = new URLSearchParams({
      client_id: applicationId,
      integration_type: '1',
      scope: 'applications.commands',
    }).toString()

    console.log(`Controlled-beta user install link: ${installUrl}`)
  }
}
