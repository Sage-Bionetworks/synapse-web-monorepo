import { getMockFilePreview } from '@/mocks/mockFilePreviews'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import MarkdownPreview from './MarkdownPreview'

const readme = getMockFilePreview(
  'README.md',
  'text/markdown',
  `# Study data

This folder holds the **processed** measurements for the study.

## Files

| File | Contents |
| --- | --- |
| measurements.csv | One row per sample |
| analysis.py | The summary script |

\`\`\`
python analysis.py measurements.csv
\`\`\`
`,
)

const meta = {
  title: 'Synapse/FilePreview/MarkdownPreview',
  component: MarkdownPreview,
  parameters: {
    stack: 'mock',
    msw: {
      handlers: {
        file: getFilePreviewHandlers(MOCK_REPO_ORIGIN, [readme.previewFile]),
      },
    },
  },
  args: readme.rendererProps,
} satisfies Meta<typeof MarkdownPreview>
export default meta
type Story = StoryObj<typeof meta>

export const Readme: Story = {}
