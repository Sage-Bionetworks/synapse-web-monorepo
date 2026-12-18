import { server } from '@/mocks/msw/server'
import { uploadFile } from '@/synapse-client/SynapseClient'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { FILE } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { MultipartUploadRequest } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  DEFAULT_UPLOAD_BUTTON_TEXT,
  WikiAttachmentUpload,
  WikiAttachmentUploadProps,
} from './WikiAttachmentUpload'
import {
  INVALID_ATTACHMENT_FILE_NAME_MESSAGE,
  INVALID_IMAGE_FILE_TYPE_MESSAGE,
  validateWikiImageFile,
} from './wikiAttachmentFileValidation'

// Watches the abort controller each upload is given; uploads still run for real
vi.mock(import('@/synapse-client/SynapseClient'), async importOriginal => {
  const original = await importOriginal()
  return { ...original, uploadFile: vi.fn(original.uploadFile) }
})

const repoOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const multipartUploadUrl = `${repoOrigin}${FILE}/file/multipart`

/** Records each multipart upload request, then lets the default handler complete it */
function recordUploadRequests() {
  const requests: MultipartUploadRequest[] = []
  server.use(
    http.post(multipartUploadUrl, async ({ request }) => {
      requests.push((await request.clone().json()) as MultipartUploadRequest)
    }),
  )
  return requests
}

function renderUpload(props: Partial<WikiAttachmentUploadProps> = {}) {
  const onUploaded = vi.fn<WikiAttachmentUploadProps['onUploaded']>()
  render(<WikiAttachmentUpload onUploaded={onUploaded} {...props} />, {
    wrapper: createWrapper(),
  })
  return { user: userEvent.setup(), onUploaded }
}

describe('WikiAttachmentUpload', () => {
  it('uploads the file to Synapse storage and reports its new file handle', async () => {
    const requests = recordUploadRequests()
    const { user, onUploaded } = renderUpload()

    await user.upload(
      screen.getByLabelText(DEFAULT_UPLOAD_BUTTON_TEXT),
      new File(['a,b'], 'results (v2).csv', { type: '' }),
    )

    expect(
      await screen.findByText("Uploaded 'results (v2).csv' successfully"),
    ).toBeInTheDocument()
    expect(onUploaded).toHaveBeenCalledOnce()
    const [uploaded] = onUploaded.mock.calls[0]
    expect(uploaded.fileName).toBe('results (v2).csv')
    expect(uploaded.id).toMatch(/^\d+$/)
    expect(requests).toEqual([
      expect.objectContaining({
        fileName: 'results (v2).csv',
        contentType: 'text/csv',
        storageLocationId: 1,
      }),
    ])
    expect(
      screen.queryByLabelText(DEFAULT_UPLOAD_BUTTON_TEXT),
    ).not.toBeInTheDocument()
  })

  it('shows progress and disables the picker while uploading', async () => {
    const { promise: uploadReleased, resolve: releaseUpload } =
      Promise.withResolvers<void>()
    server.use(
      http.post(multipartUploadUrl, async () => {
        await uploadReleased
      }),
    )
    const { user, onUploaded } = renderUpload({ buttonText: 'Upload' })

    await user.upload(
      screen.getByLabelText('Upload'),
      new File(['png'], 'figure.png', { type: 'image/png' }),
    )

    expect(
      await screen.findByRole('progressbar', { name: 'Upload progress' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Upload')).toBeDisabled()
    expect(onUploaded).not.toHaveBeenCalled()

    releaseUpload()

    expect(
      await screen.findByText("Uploaded 'figure.png' successfully"),
    ).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(onUploaded).toHaveBeenCalledOnce()
  })

  it('cancels an upload still running when it unmounts, so no file handle is left unattached', async () => {
    const { promise: uploadStarted, resolve: startUpload } =
      Promise.withResolvers<void>()
    server.use(
      http.post(multipartUploadUrl, async () => {
        startUpload()
        await new Promise(() => {})
      }),
    )
    const user = userEvent.setup()
    const { unmount } = render(<WikiAttachmentUpload onUploaded={vi.fn()} />, {
      wrapper: createWrapper(),
    })
    await user.upload(
      screen.getByLabelText(DEFAULT_UPLOAD_BUTTON_TEXT),
      new File(['a,b'], 'results.csv', { type: 'text/csv' }),
    )
    await uploadStarted
    const abortController = vi.mocked(uploadFile).mock.lastCall?.[8]
    expect(abortController?.signal.aborted).toBe(false)

    unmount()

    expect(abortController?.signal.aborted).toBe(true)
  })

  it('rejects a file name Synapse does not accept, without uploading', async () => {
    const requests = recordUploadRequests()
    const { user, onUploaded } = renderUpload()

    await user.upload(
      screen.getByLabelText(DEFAULT_UPLOAD_BUTTON_TEXT),
      new File(['x'], 'notes&todo.txt', { type: 'text/plain' }),
    )

    expect(
      await screen.findByText(INVALID_ATTACHMENT_FILE_NAME_MESSAGE),
    ).toBeInTheDocument()
    expect(requests).toEqual([])
    expect(onUploaded).not.toHaveBeenCalled()
  })

  it('rejects a file the validator rejects, and uploads the next valid one', async () => {
    const requests = recordUploadRequests()
    const { user, onUploaded } = renderUpload({
      validateFile: validateWikiImageFile,
    })
    const input = screen.getByLabelText(DEFAULT_UPLOAD_BUTTON_TEXT)

    await user.upload(
      input,
      new File(['%PDF'], 'paper.pdf', { type: 'application/pdf' }),
    )

    expect(
      await screen.findByText(INVALID_IMAGE_FILE_TYPE_MESSAGE),
    ).toBeInTheDocument()
    expect(requests).toEqual([])

    await user.upload(
      input,
      new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }),
    )

    expect(
      await screen.findByText("Uploaded 'logo.svg' successfully"),
    ).toBeInTheDocument()
    expect(
      screen.queryByText(INVALID_IMAGE_FILE_TYPE_MESSAGE),
    ).not.toBeInTheDocument()
    expect(onUploaded).toHaveBeenCalledWith(
      expect.objectContaining({ fileName: 'logo.svg' }),
    )
  })

  it('shows why an upload failed and lets the user try again', async () => {
    server.use(
      http.post(
        multipartUploadUrl,
        () =>
          HttpResponse.json(
            { reason: 'Storage limit exceeded' },
            { status: 400 },
          ),
        { once: true },
      ),
    )
    const { user, onUploaded } = renderUpload()
    const input = screen.getByLabelText(DEFAULT_UPLOAD_BUTTON_TEXT)
    const file = new File(['data'], 'data.txt', { type: 'text/plain' })

    await user.upload(input, file)

    expect(
      await screen.findByText('Storage limit exceeded'),
    ).toBeInTheDocument()
    expect(onUploaded).not.toHaveBeenCalled()
    await waitFor(() => expect(input).toBeEnabled())

    await user.upload(input, file)

    expect(
      await screen.findByText("Uploaded 'data.txt' successfully"),
    ).toBeInTheDocument()
    expect(screen.queryByText('Storage limit exceeded')).not.toBeInTheDocument()
    expect(onUploaded).toHaveBeenCalledOnce()
  })
})

describe('validateWikiImageFile', () => {
  it.each([
    ['image/png', 'figure.png'],
    ['image/jpeg', 'photo.jpg'],
    ['image/gif', 'anim.gif'],
    ['image/svg+xml', 'logo.svg'],
    ['image/bmp', 'scan.bmp'],
    ['', 'figure.PNG'],
    ['', 'photo.jpeg'],
  ])('accepts an image of type "%s" named %s', (type, name) => {
    expect(
      validateWikiImageFile(new File([''], name, { type })),
    ).toBeUndefined()
  })

  it.each([
    ['application/pdf', 'paper.pdf'],
    ['image/tiff', 'scan.tiff'],
    ['', 'notes.txt'],
    ['', 'no-extension'],
  ])('rejects a file of type "%s" named %s', (type, name) => {
    expect(validateWikiImageFile(new File([''], name, { type }))).toBe(
      INVALID_IMAGE_FILE_TYPE_MESSAGE,
    )
  })
})
