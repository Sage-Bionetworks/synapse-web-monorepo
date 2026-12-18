import { getMockFilePreview } from '@/mocks/mockFilePreviews'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen } from '@testing-library/react'
import CodePreview from './CodePreview'

const CODE = 'def greet(name):\n    print(f"Hello, {name}")'
const { rendererProps, previewFile } = getMockFilePreview(
  'greet.py',
  'text/x-python',
  CODE,
)

describe('CodePreview', () => {
  it('shows the code in a code block that can be copied', async () => {
    server.use(
      ...getFilePreviewHandlers(
        getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
        [previewFile],
      ),
    )
    render(<CodePreview {...rendererProps} />, { wrapper: createWrapper() })

    const code = await screen.findByText(/def greet/)
    expect(code.tagName).toBe('CODE')
    expect(code.textContent).toBe(CODE)
    expect(code.closest('pre')).not.toBeNull()
    screen.getByRole('button', { name: /copy/i })
  })
})
