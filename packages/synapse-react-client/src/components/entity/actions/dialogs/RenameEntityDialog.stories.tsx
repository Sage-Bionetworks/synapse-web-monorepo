import { getUpdateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import {
  FOLDER_CONCRETE_TYPE_VALUE,
  TABLE_ENTITY_CONCRETE_TYPE_VALUE,
} from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import RenameEntityDialog from './RenameEntityDialog'

const meta = {
  title: 'Synapse/Entity/Actions/RenameEntityDialog',
  component: RenameEntityDialog,
  args: {
    open: true,
    onClose: fn(),
    onEntityUpdated: fn(),
    entity: {
      id: 'syn1',
      name: 'My Folder',
      parentId: 'syn2',
      concreteType: FOLDER_CONCRETE_TYPE_VALUE,
    },
  },
  parameters: {
    msw: {
      handlers: {
        updateEntity: [getUpdateEntityHandler(MOCK_REPO_ORIGIN)],
      },
    },
  },
} satisfies Meta<typeof RenameEntityDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Folder: Story = {}

export const Table: Story = {
  args: {
    entity: {
      id: 'syn3',
      name: 'My Table',
      description: 'What the table holds',
      parentId: 'syn2',
      concreteType: TABLE_ENTITY_CONCRETE_TYPE_VALUE,
    },
  },
}
