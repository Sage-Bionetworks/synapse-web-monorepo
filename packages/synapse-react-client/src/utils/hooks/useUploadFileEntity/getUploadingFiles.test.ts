import getUploadingFiles from './getUploadingFiles'
import { UploadFileStatus } from './useTrackFileUploads'

// Keyed by every status, so a new status is a compile error here until it is decided
const IS_UPLOADING: Record<UploadFileStatus, boolean> = {
  PREPARING: true,
  UPLOADING: true,
  PAUSED: true,
  CANCELED_BY_USER: false,
  FAILED: false,
  COMPLETE: false,
}

describe('getUploadingFiles', () => {
  it.each(Object.entries(IS_UPLOADING) as [UploadFileStatus, boolean][])(
    'counts a %s file as uploading: %s',
    (status, isUploading) => {
      const file = new File(['a'], 'a.csv')

      expect(getUploadingFiles([{ file, status }])).toEqual(
        isUploading ? [file] : [],
      )
    },
  )

  it('keeps the uploading files in order', () => {
    const first = new File(['a'], 'first.csv')
    const done = new File(['b'], 'done.csv')
    const second = new File(['c'], 'second.csv')

    expect(
      getUploadingFiles([
        { file: first, status: 'UPLOADING' },
        { file: done, status: 'COMPLETE' },
        { file: second, status: 'PAUSED' },
      ]),
    ).toEqual([first, second])
  })
})
