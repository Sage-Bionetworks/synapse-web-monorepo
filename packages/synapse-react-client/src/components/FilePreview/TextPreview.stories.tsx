import { getMockFilePreview } from '@/mocks/mockFilePreviews'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { MAX_PREVIEW_TEXT_LENGTH } from './previewLimits'
import { FILE_HANDLE_BATCH } from '@/utils/APIConstants'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { delay, http, HttpResponse } from 'msw'
import TextPreview from './TextPreview'

const shortText = getMockFilePreview(
  'notes.txt',
  'text/plain',
  'Sample notes\n\n  - indented item\n  - <b>markup is shown as text</b>\n',
)
const longLine = 'A line of a long log file that is cut off in the preview.\n'
const longText = getMockFilePreview(
  'server.log',
  'text/plain',
  longLine.repeat(Math.ceil((2 * MAX_PREVIEW_TEXT_LENGTH) / longLine.length)),
)

const meta = {
  title: 'Synapse/FilePreview/TextPreview',
  component: TextPreview,
  parameters: {
    stack: 'mock',
    msw: {
      handlers: {
        file: getFilePreviewHandlers(MOCK_REPO_ORIGIN, [
          shortText.previewFile,
          longText.previewFile,
        ]),
      },
    },
  },
  args: shortText.rendererProps,
} satisfies Meta<typeof TextPreview>
export default meta
type Story = StoryObj<typeof meta>

export const Text: Story = {}

export const Truncated: Story = { args: longText.rendererProps }

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: {
        file: [
          http.post(`${MOCK_REPO_ORIGIN}${FILE_HANDLE_BATCH}`, async () => {
            await delay('infinite')
          }),
        ],
      },
    },
  },
}

export const DownloadFailed: Story = {
  parameters: {
    msw: {
      handlers: {
        file: [
          ...getFilePreviewHandlers(MOCK_REPO_ORIGIN, [shortText.previewFile]),
          http.get(
            shortText.previewFile.preSignedURL,
            () =>
              new HttpResponse(null, { status: 403, statusText: 'Forbidden' }),
          ),
        ],
      },
    },
  },
}
