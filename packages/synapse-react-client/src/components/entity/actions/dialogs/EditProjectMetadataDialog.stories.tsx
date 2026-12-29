import mockProjectEntityData from '@/mocks/entity/mockProject'
import { getUpdateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import EditProjectMetadataDialog from './EditProjectMetadataDialog'

const meta = {
  title: 'Synapse/Entity/Actions/EditProjectMetadataDialog',
  component: EditProjectMetadataDialog,
  args: {
    open: true,
    onClose: fn(),
    onEntityUpdated: fn(),
    project: { ...mockProjectEntityData.entity, alias: 'MyFriendlyAlias' },
    canChangeSettings: true,
  },
  parameters: {
    msw: {
      handlers: {
        updateEntity: [getUpdateEntityHandler(MOCK_REPO_ORIGIN)],
      },
    },
  },
} satisfies Meta<typeof EditProjectMetadataDialog>
export default meta
type Story = StoryObj<typeof meta>

export const CanChangeSettings: Story = {}

export const CannotChangeSettings: Story = {
  args: { canChangeSettings: false },
}
