import { mockFileHandle } from '@/mocks/mock_file_handle'
import {
  isWithinPreviewSizeLimit,
  MAX_PREVIEW_TEXT_LENGTH,
  truncatePreviewText,
} from './previewLimits'

describe('truncatePreviewText', () => {
  it.each([0, 1, MAX_PREVIEW_TEXT_LENGTH])(
    'leaves text of %d characters whole',
    length => {
      const text = 'a'.repeat(length)
      expect(truncatePreviewText(text)).toBe(text)
    },
  )

  it.each([MAX_PREVIEW_TEXT_LENGTH + 1, MAX_PREVIEW_TEXT_LENGTH * 4])(
    'truncates text of %d characters',
    length => {
      expect(truncatePreviewText('a'.repeat(length))).toBe(
        `${'a'.repeat(MAX_PREVIEW_TEXT_LENGTH)}...`,
      )
    },
  )
})

describe('isWithinPreviewSizeLimit', () => {
  const MAX_SIZE = 1000

  it.each([
    [0, true],
    [MAX_SIZE - 1, true],
    [MAX_SIZE, false],
    [MAX_SIZE + 1, false],
    [undefined, false],
  ])('for a file of %s bytes is %s', (contentSize, expected) => {
    const fileHandle = {
      ...mockFileHandle,
      contentSize: contentSize as number,
    }
    expect(isWithinPreviewSizeLimit(fileHandle, MAX_SIZE)).toBe(expected)
  })
})
