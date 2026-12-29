import { mockFileHandle } from '@/mocks/mock_file_handle'
import { server } from '@/mocks/msw/server'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { FILE_HANDLE_BATCH } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  BatchFileRequest,
  BatchFileResult,
  S3FileHandle,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { ReactNode } from 'react'
import { SynapseWikiContextProvider } from '../SynapseWikiContext'
import MarkdownAttachmentPreview from './MarkdownAttachmentPreview'
import MarkdownWikiFilesPreview, {
  WIKI_ATTACHMENTS_HEADING,
} from './MarkdownWikiFilesPreview'

const WIKI_ID = '128'

const imageAttachment: S3FileHandle = {
  ...mockFileHandle,
  id: '1001',
  fileName: 'figure.png',
  previewId: '1002',
}
const imagePreview: S3FileHandle = {
  ...mockFileHandle,
  id: '1002',
  fileName: 'previewFigure.png',
  previewId: undefined,
  isPreview: true,
}
const tableAttachment: S3FileHandle = {
  ...mockFileHandle,
  id: '1003',
  fileName: 'samples.csv',
  previewId: undefined,
}
const tableAttachmentWithTextPreview: S3FileHandle = {
  ...tableAttachment,
  previewId: '1004',
}

const PRESIGNED_PREVIEW_URL = 'https://data.prod.sagebase.org/previewFigure.png'
/** What jsdom's stubbed `URL.createObjectURL` returns, set in the test setup */
const PREVIEW_OBJECT_URL = 'blob:mockBlobUrlConfiguredInTestSetup'

function downloadUrl(fileHandleId: string) {
  return `${getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)}/Portal/filehandleassociation?fileHandleId=${fileHandleId}&associatedObjectId=${WIKI_ID}&associatedObjectType=WikiAttachment`
}

/** Answers batch file requests with a presigned URL for every requested file, serves it, and records the requests */
function respondWithPresignedUrls() {
  const requests: BatchFileRequest[] = []
  server.use(
    http.post(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${FILE_HANDLE_BATCH}`,
      async ({ request }) => {
        const batchFileRequest = (await request.json()) as BatchFileRequest
        requests.push(batchFileRequest)
        const result: BatchFileResult = {
          requestedFiles: batchFileRequest.requestedFiles.map(
            ({ fileHandleId }) => ({
              fileHandleId,
              preSignedURL: PRESIGNED_PREVIEW_URL,
            }),
          ),
        }
        return HttpResponse.json(result, { status: 201 })
      },
    ),
    http.get(PRESIGNED_PREVIEW_URL, () =>
      HttpResponse.arrayBuffer(new ArrayBuffer(8), {
        headers: { 'Content-Type': 'image/png' },
      }),
    ),
  )
  return requests
}

/** The file handles that the recorded batch requests asked for */
function requestedFileHandleIds(requests: BatchFileRequest[]) {
  return requests.flatMap(({ requestedFiles }) =>
    requestedFiles.map(({ fileHandleId }) => fileHandleId),
  )
}

function renderWidget(
  widget: ReactNode,
  attachments: S3FileHandle[] | undefined,
) {
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  const result = render(
    <SynapseWikiContextProvider
      wikiContext={{
        ownerId: 'syn123',
        wikiId: WIKI_ID,
        fileHandles: attachments ? { list: attachments } : undefined,
      }}
    >
      {widget}
    </SynapseWikiContextProvider>,
    { wrapper: wrapperFn },
  )
  return { ...result, queryClient }
}

describe('MarkdownWikiFilesPreview', () => {
  it("shows a tile for each attachment, but none for Synapse's previews of them", async () => {
    const requests = respondWithPresignedUrls()
    renderWidget(<MarkdownWikiFilesPreview />, [
      imageAttachment,
      imagePreview,
      tableAttachment,
    ])

    expect(
      screen.getByRole('heading', { name: WIKI_ATTACHMENTS_HEADING }),
    ).toBeInTheDocument()
    const image = await screen.findByRole('img', { name: 'figure.png' })
    expect(image).toHaveAttribute('src', PREVIEW_OBJECT_URL)
    expect(screen.getAllByRole('link')).toHaveLength(2)
    expect(image.closest('a')).toHaveAttribute(
      'href',
      downloadUrl(imageAttachment.id),
    )
    expect(screen.getByRole('link', { name: 'samples.csv' })).toHaveAttribute(
      'href',
      downloadUrl(tableAttachment.id),
    )
    expect(screen.queryByText('previewFigure.png')).not.toBeInTheDocument()

    // Only the attachment with a preview loads one: its preview file, through the wiki page
    expect(requests.flatMap(({ requestedFiles }) => requestedFiles)).toEqual([
      {
        fileHandleId: imagePreview.id,
        associateObjectId: WIKI_ID,
        associateObjectType: 'WikiAttachment',
      },
    ])
  })

  it('shows the name of an attachment whose preview cannot be loaded', async () => {
    server.use(
      http.post(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${FILE_HANDLE_BATCH}`,
        () => HttpResponse.json({ reason: 'Forbidden' }, { status: 403 }),
      ),
    )
    const { queryClient } = renderWidget(<MarkdownWikiFilesPreview />, [
      imageAttachment,
    ])

    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(
      queryClient.getQueryCache().findAll({ type: 'all' })[0]?.state.status,
    ).toBe('error')
    expect(screen.getByRole('link', { name: 'figure.png' })).toHaveAttribute(
      'href',
      downloadUrl(imageAttachment.id),
    )
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it("shows nothing until the page's attachments have loaded", () => {
    const { container } = renderWidget(<MarkdownWikiFilesPreview />, undefined)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('MarkdownAttachmentPreview', () => {
  it("links an image attachment's preview to its download", async () => {
    respondWithPresignedUrls()
    renderWidget(<MarkdownAttachmentPreview fileName="figure.png" />, [
      imageAttachment,
      imagePreview,
      tableAttachment,
    ])

    const image = await screen.findByRole('img', { name: 'figure.png' })
    expect(image).toHaveAttribute('src', PREVIEW_OBJECT_URL)
    expect(screen.getByRole('link')).toBe(image.closest('a'))
    expect(image.closest('a')).toHaveAttribute(
      'href',
      downloadUrl(imageAttachment.id),
    )
  })

  it("links any other attachment's name, without its preview", async () => {
    const requests = respondWithPresignedUrls()
    renderWidget(
      <>
        <MarkdownAttachmentPreview fileName="figure.png" />
        <MarkdownAttachmentPreview fileName="samples.csv" />
      </>,
      [imageAttachment, imagePreview, tableAttachmentWithTextPreview],
    )

    // Once the image's preview has shown, any preview the other widget asked for would have too
    await screen.findByRole('img', { name: 'figure.png' })
    expect(screen.getByRole('link', { name: 'samples.csv' })).toHaveAttribute(
      'href',
      downloadUrl(tableAttachmentWithTextPreview.id),
    )
    expect(
      screen.queryByRole('img', { name: 'samples.csv' }),
    ).not.toBeInTheDocument()
    expect(requestedFileHandleIds(requests)).toEqual([imagePreview.id])
  })

  it('shows nothing for a file that is not attached to the page', () => {
    const { container } = renderWidget(
      <MarkdownAttachmentPreview fileName="missing.png" />,
      [imageAttachment],
    )
    expect(container).toBeEmptyDOMElement()
  })
})
