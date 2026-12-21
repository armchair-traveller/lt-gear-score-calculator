import gears, {
  getGearPieceNames,
  legacyGearCategories,
  titleOnlyGearCategories,
  weaponProfiles,
} from '../../app/utils/gear.js'
import { isDiscordImageAttachment } from './discord-api.js'
import { discordImageCapacity } from './discord-rate-limit.js'

export const discordInteractionType = Object.freeze({
  ping: 1,
  applicationCommand: 2,
  messageComponent: 3,
  modalSubmit: 5,
})

export const discordInteractionResponseType = Object.freeze({
  pong: 1,
  channelMessage: 4,
  deferredChannelMessage: 5,
  deferredUpdate: 6,
  modal: 9,
})

export const discordApplicationCommandOptionType = Object.freeze({
  string: 3,
  boolean: 5,
  attachment: 11,
})

export const discordMessageFlags = Object.freeze({
  ephemeral: 1 << 6,
})

export const gearScoreCommandName = 'gear-score'
const gearScoreMessageName = 'Score gear'

const batchModal = {
  private: 'gear-score:batch:private',
  public: 'gear-score:batch:public',
}
const componentType = { stringSelect: 3, label: 18, fileUpload: 19 }
const screenshotField = 'screenshots'
const weaponProfileField = 'weapon-profile'
const hintField = 'equipment'
const defaultWeaponProfile = 'Hybrid'

const hiddenEquipmentChoiceCategories = new Set([
  ...titleOnlyGearCategories,
  ...legacyGearCategories,
])
const choiceSeparator = '::'

export function getDiscordEquipmentChoices(gearCatalog = gears) {
  return Object.entries(gearCatalog).flatMap(([gearType]) => {
    if (hiddenEquipmentChoiceCategories.has(gearType)) {
      return []
    }

    return getGearPieceNames(gearType, gearCatalog)
      .map(pieceType => ({
        name: `${gearType} · ${pieceType}`,
        value: encodeDiscordEquipmentChoice({ gearType, pieceType }),
      }))
  })
}

export function encodeDiscordEquipmentChoice({ gearType, pieceType }) {
  return `${gearType}${choiceSeparator}${pieceType}`
}

export function decodeDiscordEquipmentChoice(value, gearCatalog = gears) {
  const [gearType, pieceType, ...remainder] = String(value || '').split(choiceSeparator)
  if (
    remainder.length
    || titleOnlyGearCategories.includes(gearType)
    || !getGearPieceNames(gearType, gearCatalog).includes(pieceType)
  ) {
    return null
  }

  return { gearType, pieceType }
}

export function getGearScoreCommandDefinition(gearCatalog = gears) {
  return {
    name: gearScoreCommandName,
    description: `Score LaTale gear and compare duplicates. Leave image empty to select up to ${discordImageCapacity} screenshots.`,
    type: 1,
    integration_types: [1],
    contexts: [0, 1, 2],
    options: [
      {
        type: discordApplicationCommandOptionType.attachment,
        name: 'image',
        description: 'Attach one PNG, JPEG, or WebP screenshot for a single gear-score snapshot.',
        required: false,
      },
      {
        type: discordApplicationCommandOptionType.string,
        name: 'equipment',
        description: 'Hint for a single attached image when the equipment title is cropped or unclear.',
        required: false,
        choices: getDiscordEquipmentChoices(gearCatalog),
      },
      {
        type: discordApplicationCommandOptionType.boolean,
        name: 'private',
        description: 'Show the result only to you. Defaults to false for an attached image and true for the picker.',
        required: false,
      },
    ],
  }
}

export function getGearScoreMessageCommandDefinition() {
  return {
    name: gearScoreMessageName,
    type: 3,
    integration_types: [1],
    contexts: [0, 1, 2],
  }
}

export function createGearScoreModalResponse(
  { isPrivate = true, retry = false },
  { maxFiles = discordImageCapacity, weaponProfile } = {},
) {
  const limit = retry ? 1 : Math.min(discordImageCapacity, Math.max(1, maxFiles))
  const components = [{
    type: componentType.label,
    label: limit === 1 ? 'Screenshot (8 MB max)' : `Up to ${limit} screenshots (8 MB each)`,
    description: weaponProfile
      ? `Include the title and enchant lines. Nova weapons will use ${weaponProfile} to match your earlier scores.`
      : 'Include the title and enchant lines. Items for the same slot are compared automatically.',
    component: {
      type: componentType.fileUpload,
      custom_id: screenshotField,
      file_types: ['.png', '.jpeg', '.jpg', '.webp'],
      min_values: 1,
      max_values: limit,
      required: true,
    },
  }]
  if (retry) {
    components.push({
      type: componentType.label,
      label: 'Equipment hint',
      description: 'For cropped titles or to pick one of two items.',
      component: {
        type: componentType.stringSelect,
        custom_id: hintField,
        options: getDiscordEquipmentChoices().map(({ name, value }) => ({ label: name, value })),
        min_values: 0,
        max_values: 1,
        required: false,
      },
    })
  }
  else if (!weaponProfile) {
    components.push({
      type: componentType.label,
      label: 'Nova weapon profile',
      description: 'Applies only to sLv10 weapons.',
      component: {
        type: componentType.stringSelect,
        custom_id: weaponProfileField,
        options: weaponProfiles.map(value => ({ label: value, value, default: value === defaultWeaponProfile })),
        min_values: 0,
        max_values: 1,
        required: false,
      },
    })
  }

  return {
    type: discordInteractionResponseType.modal,
    data: {
      custom_id: isPrivate ? batchModal.private : batchModal.public,
      title: isPrivate ? 'Score gear · Private results' : 'Score gear · Public results',
      components,
    },
  }
}

export function parseGearScoreCommand(interaction, gearCatalog = gears) {
  if (interaction?.type === discordInteractionType.modalSubmit) {
    return parseBatchSubmission(interaction)
  }
  if (
    interaction?.type === discordInteractionType.applicationCommand
    && interaction.data?.type === 3
    && interaction.data.name === gearScoreMessageName
  ) {
    return parseGearScoreMessage(interaction)
  }
  if (
    interaction?.type !== discordInteractionType.applicationCommand
    || interaction?.data?.name !== gearScoreCommandName
    || (interaction.data.type !== undefined && interaction.data.type !== 1)
  ) {
    throw new DiscordCommandError(
      'UNSUPPORTED_COMMAND',
      `Expected the /${gearScoreCommandName} command.`,
    )
  }

  const options = new Map(
    (Array.isArray(interaction.data.options) ? interaction.data.options : [])
      .filter(option => typeof option?.name === 'string')
      .map(option => [option.name, option]),
  )
  const imageOption = options.get('image')
  const equipmentOption = options.get('equipment')
  const privateOption = options.get('private')
  if (
    privateOption
    && (
      privateOption.type !== discordApplicationCommandOptionType.boolean
      || typeof privateOption.value !== 'boolean'
    )
  ) {
    throw new DiscordCommandError(
      'INVALID_PRIVATE_OPTION',
      'The private option must be true or false.',
    )
  }

  if (!imageOption) {
    if (equipmentOption) {
      throw new DiscordCommandError(
        'MISSING_IMAGE',
        'Attach a single **image** to use an **equipment** hint, or omit the hint to open the picker.',
      )
    }
    return {
      mode: 'modal',
      isPrivate: privateOption?.value ?? true,
      userId: getUserId(interaction),
    }
  }

  const gearHint = equipmentOption?.type === discordApplicationCommandOptionType.string
    ? decodeDiscordEquipmentChoice(equipmentOption.value, gearCatalog)
    : null
  if (equipmentOption && !gearHint) {
    throw new DiscordCommandError(
      'INVALID_EQUIPMENT_HINT',
      'Choose a supported equipment hint from the command menu.',
    )
  }
  const attachmentId = imageOption.type === discordApplicationCommandOptionType.attachment
    ? imageOption.value
    : null
  return {
    mode: 'single',
    attachment: getAttachment(interaction.data, attachmentId),
    gearHint,
    isPrivate: privateOption?.value === true,
    userId: getUserId(interaction),
  }
}

function parseGearScoreMessage(interaction) {
  const { target_id: targetId, resolved } = interaction.data
  const message = resolved?.messages?.[targetId]
  const attachments = targetId && message?.id === targetId && Array.isArray(message.attachments)
    ? message.attachments.filter(isDiscordImageAttachment)
    : []
  if (!attachments.length) {
    throw new DiscordCommandError('MISSING_IMAGE', 'Choose a message with a PNG, JPEG, or WebP attachment.')
  }
  if (attachments.length > discordImageCapacity) {
    throw new DiscordCommandError('INVALID_BATCH', `Choose a message with up to ${discordImageCapacity} screenshots.`)
  }

  return {
    mode: 'batch',
    attachments,
    weaponProfile: defaultWeaponProfile,
    isPrivate: true,
    userId: getUserId(interaction),
  }
}

function parseBatchSubmission(interaction) {
  const { data } = interaction
  if (data?.custom_id !== batchModal.private && data?.custom_id !== batchModal.public) {
    throw new DiscordCommandError('UNSUPPORTED_MODAL', 'Open the screenshot picker with `/gear-score`.')
  }

  let uploads
  let profiles
  let hint
  for (const label of Array.isArray(data.components) ? data.components : []) {
    const field = label?.type === componentType.label ? label.component : null
    if (field?.type === componentType.fileUpload && field.custom_id === screenshotField && !uploads) {
      uploads = field
    }
    else if (field?.type === componentType.stringSelect && field.custom_id === weaponProfileField && !profiles) {
      profiles = field
    }
    else if (field?.type === componentType.stringSelect && field.custom_id === hintField && !hint) {
      hint = field
    }
    else {
      throw new DiscordCommandError('INVALID_BATCH', 'Reopen `/gear-score` and select your screenshots again.')
    }
  }

  const ids = uploads?.values
  if (!Array.isArray(ids) || !ids.length || ids.length > discordImageCapacity || new Set(ids).size !== ids.length) {
    throw new DiscordCommandError('INVALID_BATCH', `Choose between 1 and ${discordImageCapacity} screenshots.`)
  }
  if (profiles && (
    !Array.isArray(profiles.values)
    || profiles.values.length > 1
    || (profiles.values.length && !weaponProfiles.includes(profiles.values[0]))
  )) {
    throw new DiscordCommandError('INVALID_WEAPON_PROFILE', 'Choose one Nova weapon profile.')
  }
  const gearHint = hint && decodeDiscordEquipmentChoice(hint.values?.[0])
  if (hint && (profiles || ids.length !== 1 || !Array.isArray(hint.values)
    || hint.values.length > 1 || (hint.values.length && !gearHint))) {
    throw new DiscordCommandError('INVALID_EQUIPMENT_HINT', 'Choose one equipment hint for one screenshot.')
  }

  return {
    mode: 'batch',
    // The picker values carry upload order. The resolved map can enumerate IDs differently.
    attachments: ids.map(id => getAttachment(data, id)),
    gearHint,
    weaponProfile: profiles?.values[0] ?? defaultWeaponProfile,
    isPrivate: data.custom_id === batchModal.private,
    userId: getUserId(interaction),
  }
}

function getAttachment(data, id) {
  const attachments = data.resolved?.attachments
  const attachment = typeof id === 'string' && id && attachments && Object.hasOwn(attachments, id)
    ? attachments[id]
    : null
  if (!attachment || typeof attachment !== 'object' || attachment.id !== id) {
    throw new DiscordCommandError('MISSING_IMAGE', 'Could not find an attached screenshot. Please reattach it.')
  }
  return attachment
}

function getUserId(interaction) {
  const id = interaction.member?.user?.id || interaction.user?.id
  if (!id || typeof id !== 'string') {
    throw new DiscordCommandError('MISSING_USER', 'Discord did not provide a user ID. Please try again.')
  }
  return id
}

export function createDeferredDiscordResponse(isPrivate = false) {
  return {
    type: discordInteractionResponseType.deferredChannelMessage,
    data: isPrivate ? { flags: discordMessageFlags.ephemeral } : {},
  }
}

export function createImmediateDiscordMessage(content, { ephemeral = true } = {}) {
  return {
    type: discordInteractionResponseType.channelMessage,
    data: {
      content: String(content || ''),
      allowed_mentions: { parse: [] },
      ...(ephemeral ? { flags: discordMessageFlags.ephemeral } : {}),
    },
  }
}

export class DiscordCommandError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'DiscordCommandError'
    this.code = code
  }
}
