import { getCreateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import CreateDatasetDialog from './CreateDatasetDialog'

const meta = {
  title: 'Synapse/Entity/Actions/CreateDatasetDialog',
  component: CreateDatasetDialog,
  args: {
    open: true,
    onClose: fn(),
    parentId: 'syn20',
    type: EntityType.dataset,
  },
  parameters: {
    withRouter: true,
    msw: {
      handlers: { createEntity: [getCreateEntityHandler(MOCK_REPO_ORIGIN)] },
    },
  },
} satisfies Meta<typeof CreateDatasetDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Dataset: Story = {}

export const DatasetCollection: Story = {
  args: { type: EntityType.datasetcollection },
}
