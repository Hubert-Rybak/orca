import * as z from 'zod'
import { decodeBase64Prefix } from '../../../../../src/shared/file-preview/raster-image-base64-preview'
import { readPngDimensions } from '../../../../../src/shared/file-preview/raster-image-dimensions'
import { getUtf8ByteLength } from '../../../../../src/shared/text/utf8-byte-limits'

const name = z.string().min(1).max(256)
export const chatBlockPreviewSchema = z.union([
  z
    .strictObject({
      name,
      runs: z
        .array(
          z.strictObject({
            text: z.string().min(1).max(65536),
            tone: z.number().int().min(0).max(5),
            endByte: z.number().int().positive().max(65536)
          })
        )
        .min(1)
        .max(1024)
    })
    .refine(({ runs }) =>
      runs.every(
        (run, i) => run.endByte >= (runs[i - 1]?.endByte ?? 0) + getUtf8ByteLength(run.text)
      )
    ),
  z
    .strictObject({
      name,
      width: z.number().int().positive().max(2048),
      height: z.number().int().positive().max(2048),
      png: z
        .string()
        .max(524288)
        .regex(/^[A-Za-z0-9+/]+={0,2}$/)
    })
    .refine(({ width, height, png }) => {
      if (width * height > 1048576 || png.length % 4 !== 0) {
        return false
      }
      // Never hand the native decoder a bitmap larger than its declared bounds.
      const bytes = decodeBase64Prefix(png, 24)
      const size = bytes && readPngDimensions(bytes)
      return size?.width === width && size.height === height
    })
    .transform(({ png, ...image }) => ({ ...image, uri: 'data:image/png;base64,' + png }))
])
export type MobileBlockPreview = z.output<typeof chatBlockPreviewSchema>
