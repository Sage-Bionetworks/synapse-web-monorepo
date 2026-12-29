import { getMockFilePreview } from '@/mocks/mockFilePreviews'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import CodePreview from './CodePreview'

const python = getMockFilePreview(
  'analysis.py',
  'text/x-python',
  `import pandas as pd


def summarize(path: str) -> pd.DataFrame:
    """Summarize the numeric columns of a CSV file."""
    frame = pd.read_csv(path)
    return frame.describe()


if __name__ == "__main__":
    print(summarize("measurements.csv"))
`,
)
const workflow = getMockFilePreview(
  'workflow.cwl',
  'application/octet-stream',
  `cwlVersion: v1.2
class: CommandLineTool
baseCommand: echo
inputs:
  message:
    type: string
    inputBinding:
      position: 1
outputs: []
`,
)

const meta = {
  title: 'Synapse/FilePreview/CodePreview',
  component: CodePreview,
  parameters: {
    stack: 'mock',
    msw: {
      handlers: {
        file: getFilePreviewHandlers(MOCK_REPO_ORIGIN, [
          python.previewFile,
          workflow.previewFile,
        ]),
      },
    },
  },
  args: python.rendererProps,
} satisfies Meta<typeof CodePreview>
export default meta
type Story = StoryObj<typeof meta>

export const Python: Story = {}

export const Workflow: Story = { args: workflow.rendererProps }
