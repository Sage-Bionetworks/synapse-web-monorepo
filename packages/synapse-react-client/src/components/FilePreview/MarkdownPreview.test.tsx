import { getMockFilePreview } from '@/mocks/mockFilePreviews'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen } from '@testing-library/react'
import MarkdownPreview from './MarkdownPreview'

const { rendererProps, previewFile } = getMockFilePreview(
  'README.md',
  'text/markdown',
  '# Read me\n\nSome **important** notes.',
)

describe('MarkdownPreview', () => {
  it('renders the file as Markdown', async () => {
    server.use(
      ...getFilePreviewHandlers(
        getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
        [previewFile],
      ),
    )
    render(<MarkdownPreview {...rendererProps} />, {
      wrapper: createWrapper(),
    })

    await screen.findByRole('heading', { name: 'Read me' })
    expect(screen.getByText('important').tagName).toBe('STRONG')
  })
})
