import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { ProjectFilesStatisticsResponse } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import ProjectStatisticsDialog from './ProjectStatisticsDialog'

const months = ['2026-09-01', '2026-10-01', '2026-11-01'].map(
  (rangeStart, i) => ({
    rangeStart,
    rangeEnd: rangeStart,
    filesCount: (i + 1) * 40,
    usersCount: i + 2,
  }),
)

const statistics = {
  objectId: 'syn50',
  fileDownloads: { months },
  fileUploads: {
    months: months.map(month => ({
      ...month,
      filesCount: month.filesCount / 4,
    })),
  },
} as ProjectFilesStatisticsResponse

const meta = {
  title: 'Synapse/Entity/Actions/ProjectStatisticsDialog',
  component: ProjectStatisticsDialog,
  args: { open: true, onClose: fn(), projectId: 'syn50' },
  parameters: {
    msw: {
      handlers: {
        statistics: [
          http.post(`${MOCK_REPO_ORIGIN}/repo/v1/statistics`, () =>
            HttpResponse.json(statistics),
          ),
        ],
      },
    },
  },
} satisfies Meta<typeof ProjectStatisticsDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {}
