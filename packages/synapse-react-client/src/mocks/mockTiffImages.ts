import {
  MAX_TIFF_PREVIEW_DECODED_BYTES,
  MAX_TIFF_PREVIEW_PIXELS,
} from '@/components/FilePreview/previewLimits'
import { encodeImage, IFD } from 'utif'

const TIFF_LONG_TYPE = 4

/** A TIFF holding one pixel's data that declares a width and height of more than MAX_TIFF_PREVIEW_PIXELS pixels */
export function encodeTiffDeclaringTooManyPixels(): ArrayBuffer {
  const width = 10_000
  const height = Math.floor(MAX_TIFF_PREVIEW_PIXELS / width) + 1
  // encodeImage overrides only the tags given in its metadata, though its type asks for a whole decoded IFD
  const declaredSize: Partial<IFD> = { t256: [width], t257: [height] }
  return encodeImage(new Uint8Array(4), 1, 1, declaredSize as IFD)
}

/**
 * A TIFF of one 1×1 image whose tiles declare more than MAX_TIFF_PREVIEW_PIXELS pixels.
 * Written by hand, as utif cannot encode the tile size tags.
 */
export function encodeTiffDeclaringTooLargeTiles(): ArrayBuffer {
  const tileWidth = 10_000
  const tileHeight = Math.floor(MAX_TIFF_PREVIEW_PIXELS / tileWidth) + 1
  return encodeLittleEndianTiff({
    256: 1,
    257: 1,
    258: 8,
    322: tileWidth,
    323: tileHeight,
  })
}

/** A TIFF holding one pixel's data that declares MAX_TIFF_PREVIEW_PIXELS pixels with more than MAX_TIFF_PREVIEW_DECODED_BYTES of samples */
export function encodeTiffDeclaringTooManyBytes(): ArrayBuffer {
  const width = 10_000
  const height = MAX_TIFF_PREVIEW_PIXELS / width
  const bitsPerSample = 32
  const samplesPerPixel = Math.ceil(
    (MAX_TIFF_PREVIEW_DECODED_BYTES * 8 + 1) /
      (MAX_TIFF_PREVIEW_PIXELS * bitsPerSample),
  )
  const declaredSize: Partial<IFD> = {
    t256: [width],
    t257: [height],
    t258: new Array<number>(samplesPerPixel).fill(bitsPerSample),
  }
  return encodeImage(new Uint8Array(4), 1, 1, declaredSize as IFD)
}

/** A TIFF of a single IFD holding the given tags, each one LONG value */
function encodeLittleEndianTiff(tags: Record<number, number>): ArrayBuffer {
  const HEADER_BYTES = 8
  const ENTRY_BYTES = 12
  // Object.entries lists integer keys in ascending order, the order TIFF requires
  const entries = Object.entries(tags)
  const tiff = new ArrayBuffer(
    HEADER_BYTES + 2 + entries.length * ENTRY_BYTES + 4,
  )
  const view = new DataView(tiff)
  // 'II': the values that follow are little-endian
  view.setUint16(0, 0x4949)
  view.setUint16(2, 42, true)
  view.setUint32(4, HEADER_BYTES, true)
  view.setUint16(HEADER_BYTES, entries.length, true)
  entries.forEach(([tag, value], index) => {
    const entryOffset = HEADER_BYTES + 2 + index * ENTRY_BYTES
    view.setUint16(entryOffset, Number(tag), true)
    view.setUint16(entryOffset + 2, TIFF_LONG_TYPE, true)
    view.setUint32(entryOffset + 4, 1, true)
    view.setUint32(entryOffset + 8, value, true)
  })
  // The next-IFD offset stays 0: there is no other image
  return tiff
}
