import {
  encodeTiffDeclaringTooLargeTiles,
  encodeTiffDeclaringTooManyBytes,
  encodeTiffDeclaringTooManyPixels,
} from '@/mocks/mockTiffImages'
import { decodeImage, encodeImage } from 'utif'
import type * as UtifModule from 'utif'
import {
  decodeFirstTiffImage,
  TIFF_TILE_TOO_MANY_PIXELS_MESSAGE,
  TIFF_TOO_MANY_BYTES_MESSAGE,
  TIFF_TOO_MANY_PIXELS_MESSAGE,
} from './tiffImage'

// utif is CommonJS: its exports are its default export, which tiffImage loads
vi.mock(import('utif'), async importOriginal => {
  const { default: utif } = (await importOriginal()) as {
    default: typeof UtifModule
  }
  const mocked = { ...utif, decodeImage: vi.fn(utif.decodeImage) }
  return { ...mocked, default: mocked }
})

// A 2×1 TIFF: one opaque red pixel, then one half-transparent blue pixel
const PIXELS = new Uint8Array([255, 0, 0, 255, 0, 0, 255, 128])

describe('decodeFirstTiffImage', () => {
  beforeEach(() => {
    vi.mocked(decodeImage).mockClear()
  })

  it('decodes the size and RGBA pixels of the first image', async () => {
    const decoded = await decodeFirstTiffImage(encodeImage(PIXELS, 2, 1))
    expect(decoded.width).toBe(2)
    expect(decoded.height).toBe(1)
    expect(Array.from(decoded.rgba)).toEqual(Array.from(PIXELS))
    expect(decodeImage).toHaveBeenCalledTimes(1)
  })

  it('rejects a file that is not a TIFF', async () => {
    const notTiff = new ArrayBuffer(16)
    new Uint8Array(notTiff).set(new TextEncoder().encode('not a tiff'))
    await expect(decodeFirstTiffImage(notTiff)).rejects.toThrow()
  })

  it.each([
    [
      'more than the maximum number of pixels',
      encodeTiffDeclaringTooManyPixels,
      TIFF_TOO_MANY_PIXELS_MESSAGE,
    ],
    [
      'tiles of more than the maximum number of pixels',
      encodeTiffDeclaringTooLargeTiles,
      TIFF_TILE_TOO_MANY_PIXELS_MESSAGE,
    ],
    [
      'more than the maximum number of decoded bytes',
      encodeTiffDeclaringTooManyBytes,
      TIFF_TOO_MANY_BYTES_MESSAGE,
    ],
  ])(
    'rejects an image declaring %s, without decoding it',
    async (_, encodeTiff, message) => {
      await expect(decodeFirstTiffImage(encodeTiff())).rejects.toThrow(message)
      expect(decodeImage).not.toHaveBeenCalled()
    },
  )
})
