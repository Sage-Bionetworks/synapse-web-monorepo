import { getCreateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import CreateFolderDialog from './CreateFolderDialog'

const meta = {
  title: 'Synapse/Entity/Actions/CreateFolderDialog',
  component: CreateFolderDialog,
  args: {
    open: true,
    onClose: fn(),
    onEntityUpdated: fn(),
    parentId: 'syn10',
  },
  parameters: {
    withRouter: true,
    msw: {
      handlers: { createEntity: [getCreateEntityHandler(MOCK_REPO_ORIGIN)] },
    },
  },
} satisfies Meta<typeof CreateFolderDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {}
