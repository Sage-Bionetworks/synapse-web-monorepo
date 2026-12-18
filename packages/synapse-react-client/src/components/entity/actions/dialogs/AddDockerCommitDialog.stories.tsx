import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import AddDockerCommitDialog from './AddDockerCommitDialog'

const meta = {
  title: 'Synapse/Entity/Actions/AddDockerCommitDialog',
  component: AddDockerCommitDialog,
  args: {
    open: true,
    onClose: fn(),
    onEntityUpdated: fn(),
    entityId: 'syn40',
  },
  parameters: {
    msw: {
      handlers: {
        dockerCommit: [
          http.post(
            `${MOCK_REPO_ORIGIN}/repo/v1/entity/:id/dockerCommit`,
            () => new HttpResponse(null, { status: 201 }),
          ),
        ],
      },
    },
  },
} satisfies Meta<typeof AddDockerCommitDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {}
