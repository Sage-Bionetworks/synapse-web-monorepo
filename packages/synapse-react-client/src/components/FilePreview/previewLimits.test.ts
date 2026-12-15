import { mockFileHandle } from '@/mocks/mock_file_handle'
import { isWithinPreviewSizeLimit } from './previewLimits'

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
