import type * as UtifModule from 'utif'
import { MB } from '@/utils/SynapseConstants'
import {
  MAX_TIFF_PREVIEW_DECODED_BYTES,
  MAX_TIFF_PREVIEW_PIXELS,
} from './previewLimits'

type Utif = typeof UtifModule

// A dynamic import keeps utif out of the shared bundle: it is only needed to show a TIFF, so it loads on first use
async function loadUtif(): Promise<Utif> {
  const utif: Utif & { default?: Utif } = await import('utif')
  // utif is CommonJS: depending on the bundler its exports are the module or its default export
  return utif.default ?? utif
}

export type DecodedTiffImage = {
  width: number
  height: number
  /** 8-bit RGBA pixels, row by row */
  rgba: Uint8Array
}

export const TIFF_TOO_MANY_PIXELS_MESSAGE = `The image has more than ${MAX_TIFF_PREVIEW_PIXELS.toLocaleString()} pixels`
export const TIFF_TILE_TOO_MANY_PIXELS_MESSAGE = `The image's tiles have more than ${MAX_TIFF_PREVIEW_PIXELS.toLocaleString()} pixels`
export const TIFF_TOO_MANY_BYTES_MESSAGE = `Decoding the image needs more than ${MAX_TIFF_PREVIEW_DECODED_BYTES / MB} MB`

function getDeclaredArea(
  image: UtifModule.IFD,
  widthTag: 't256' | 't322',
  heightTag: 't257' | 't323',
): number {
  const [width] = (image[widthTag] as number[] | undefined) ?? [0]
  const [height] = (image[heightTag] as number[] | undefined) ?? [0]
  return width * height
}

/** The size of the buffer utif allocates for the given number of pixels, computed as utif computes it */
function getDecodedByteCount(image: UtifModule.IFD, pixels: number): number {
  const bitsPerSample = (image.t258 as number[] | undefined) ?? [1]
  return (pixels * Math.min(32, bitsPerSample[0]) * bitsPerSample.length) / 8
}

/**
 * Decodes the first image of a TIFF file, the one GWT's TIFF preview shows.
 * @throws if the file contains no image utif can decode, or one whose image or tiles declare more than
 * MAX_TIFF_PREVIEW_PIXELS pixels, or whose decoding needs more than MAX_TIFF_PREVIEW_DECODED_BYTES
 */
export async function decodeFirstTiffImage(
  tiff: ArrayBuffer,
): Promise<DecodedTiffImage> {
  const utif = await loadUtif()
  const [firstImage] = utif.decode(tiff)
  if (!firstImage) {
    throw new Error('The file contains no TIFF image')
  }
  // Decoding allocates buffers sized by the declared image, tile and sample sizes, whatever the size of the file
  const imagePixels = getDeclaredArea(firstImage, 't256', 't257')
  const tilePixels = getDeclaredArea(firstImage, 't322', 't323')
  if (imagePixels > MAX_TIFF_PREVIEW_PIXELS) {
    throw new Error(TIFF_TOO_MANY_PIXELS_MESSAGE)
  }
  if (tilePixels > MAX_TIFF_PREVIEW_PIXELS) {
    throw new Error(TIFF_TILE_TOO_MANY_PIXELS_MESSAGE)
  }
  if (
    getDecodedByteCount(firstImage, Math.max(imagePixels, tilePixels)) >
    MAX_TIFF_PREVIEW_DECODED_BYTES
  ) {
    throw new Error(TIFF_TOO_MANY_BYTES_MESSAGE)
  }
  utif.decodeImage(tiff, firstImage)
  const { width, height } = firstImage
  // utif decodes a file that is not a TIFF without an error, to an image with no size
  if (!(width > 0 && height > 0)) {
    throw new Error('The file is not a TIFF image')
  }
  return { width, height, rgba: utif.toRGBA8(firstImage) }
}

/** Draws decoded pixels on a canvas and encodes them as a PNG, which an `<img>` can show */
export function toPngBlob(image: DecodedTiffImage): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext('2d')
  if (!context) {
    return Promise.reject(new Error('The browser cannot draw the TIFF image'))
  }
  const imageData = context.createImageData(image.width, image.height)
  imageData.data.set(image.rgba)
  context.putImageData(imageData, 0, 0)
  return new Promise((resolve, reject) => {
    canvas.toBlob(png => {
      if (png) {
        resolve(png)
      } else {
        reject(new Error('The browser cannot encode the TIFF image'))
      }
    }, 'image/png')
  })
}
