import { getMockFilePreview } from '@/mocks/mockFilePreviews'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import DelimitedTextPreview from './DelimitedTextPreview'

const csv = getMockFilePreview(
  'measurements_preview.csv',
  'text/csv',
  `sample,tissue,value,notes
S1,blood,0.42,
S2,brain,1.37,"replicate, batch 2"
S3,liver,0.91,low yield
`,
)
const tsv = getMockFilePreview(
  'genes_preview.tsv',
  'text/tab-separated-values',
  'gene\tchromosome\tstart\nAPOE\t19\t44905791\nTREM2\t6\t41158506\n',
)

const meta = {
  title: 'Synapse/FilePreview/DelimitedTextPreview',
  component: DelimitedTextPreview,
  parameters: {
    stack: 'mock',
    msw: {
      handlers: {
        file: getFilePreviewHandlers(MOCK_REPO_ORIGIN, [
          csv.previewFile,
          tsv.previewFile,
        ]),
      },
    },
  },
  args: { ...csv.rendererProps, delimiter: ',' },
} satisfies Meta<typeof DelimitedTextPreview>
export default meta
type Story = StoryObj<typeof meta>

export const CommaSeparated: Story = {}

export const TabSeparated: Story = {
  args: { ...tsv.rendererProps, delimiter: '\t' },
}
