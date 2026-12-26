import { assertBodySize, defineHandler, HTTPError, readBody } from 'nitro/h3'
import {
  GearImageImportError,
  importGearImage,
  maxGearImageBytes,
} from '../utils/gear-image-import-service.js'

// Allow room for the multipart headers, boundaries and equipment hints.
const maxMultipartBytes = maxGearImageBytes + 64 * 1024

export default defineHandler(async (event) => {
  assertBodySize(event, maxMultipartBytes)
  const { image, gearType, pieceType } = await readBody(event, { type: 'formData' })

  try {
    return await importGearImage({
      buffer: image instanceof File ? await image.arrayBuffer() : undefined,
      mimeType: image?.type,
      gearHint: {
        gearType: typeof gearType === 'string' ? gearType : undefined,
        pieceType: typeof pieceType === 'string' ? pieceType : undefined,
      },
    })
  }
  catch (error) {
    if (error instanceof GearImageImportError) {
      throw new HTTPError(error.message, {
        status: error.statusCode,
        data: {
          code: error.code,
          ...(error.details ? { details: error.details } : {}),
        },
      })
    }

    throw error
  }
})
