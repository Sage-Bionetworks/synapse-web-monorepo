import { getMockFilePreview } from '@/mocks/mockFilePreviews'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { getPreviewDownloadFailedText } from './PreviewTextLoader'
import TextPreview from './TextPreview'

const TEXT = 'first line\n  <b>second</b> line'
const { rendererProps, previewFile } = getMockFilePreview(
  'notes.txt',
  'text/plain',
  TEXT,
)

describe('TextPreview', () => {
  beforeEach(() => {
    server.use(
      ...getFilePreviewHandlers(
        getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
        [previewFile],
      ),
    )
  })

  it('shows the text as preformatted text, without interpreting markup', async () => {
    const { container } = render(<TextPreview {...rendererProps} />, {
      wrapper: createWrapper(),
    })
    const pre = await screen.findByText(/first line/)
    expect(pre.tagName).toBe('PRE')
    expect(pre.textContent).toBe(TEXT)
    expect(container.querySelector('b')).toBeNull()
  })

  it('shows the status text when the download fails', async () => {
    server.use(
      http.get(
        previewFile.preSignedURL,
        () => new HttpResponse(null, { status: 403, statusText: 'Forbidden' }),
      ),
    )
    render(<TextPreview {...rendererProps} />, { wrapper: createWrapper() })
    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden')
  })

  it('names the entity when a failed download has no status text', async () => {
    server.use(
      // MSW fills in the standard status text, and 599 has none
      http.get(
        previewFile.preSignedURL,
        () => new HttpResponse(null, { status: 599 }),
      ),
    )
    render(<TextPreview {...rendererProps} />, { wrapper: createWrapper() })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      getPreviewDownloadFailedText(rendererProps.entityName!),
    )
  })
})
