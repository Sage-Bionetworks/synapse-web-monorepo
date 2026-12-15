import '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { act, render, waitFor } from '@testing-library/react'
import { createRef } from 'react'
import {
  BasicFileHandleUpload,
  BasicFileHandleUploadProps,
  FileUploadHandle,
} from './BasicFileHandleUpload'

function renderUploader(props: Partial<BasicFileHandleUploadProps> = {}) {
  const ref = createRef<FileUploadHandle>()
  const onUploadingFilesChange = vi.fn()
  const onFileUploadComplete = vi.fn()
  render(
    <BasicFileHandleUpload
      ref={ref}
      allowMultipleUpload={true}
      disableDragAndDrop={true}
      onUploadingFilesChange={onUploadingFilesChange}
      onFileUploadComplete={onFileUploadComplete}
      {...props}
    />,
    { wrapper: createWrapper() },
  )
  return { ref, onUploadingFilesChange, onFileUploadComplete }
}

describe('BasicFileHandleUpload', () => {
  it('reports a file as uploading from when its upload starts until it completes', async () => {
    const { ref, onUploadingFilesChange, onFileUploadComplete } =
      renderUploader()
    const file = new File(['name,age'], 'rows.csv', { type: 'text/csv' })
    expect(onUploadingFilesChange).toHaveBeenLastCalledWith([])

    act(() => ref.current!.handleUploads([file]))

    await waitFor(() =>
      expect(onUploadingFilesChange).toHaveBeenCalledWith([file]),
    )
    await waitFor(() => expect(onFileUploadComplete).toHaveBeenCalled())
    await waitFor(() =>
      expect(onUploadingFilesChange).toHaveBeenLastCalledWith([]),
    )
  })

  it('reports the uploading files only when they change, not on each progress report', async () => {
    const { ref, onUploadingFilesChange, onFileUploadComplete } =
      renderUploader()
    const file = new File(['name,age'], 'rows.csv', { type: 'text/csv' })

    act(() => ref.current!.handleUploads([file]))
    await waitFor(() => expect(onFileUploadComplete).toHaveBeenCalled())
    await waitFor(() =>
      expect(onUploadingFilesChange).toHaveBeenLastCalledWith([]),
    )

    // Nothing uploading, the file uploading, then nothing again
    expect(onUploadingFilesChange.mock.calls).toEqual([[[]], [[file]], [[]]])
  })
})
