import { mockDatasetEntity } from '@/mocks/entity/mockDataset'
import { mockDatasetCollectionEntity } from '@/mocks/entity/mockDatasetCollection'
import { mockFileViewEntity } from '@/mocks/entity/mockFileView'
import { mockTableEntity } from '@/mocks/entity/mockTableEntity'
import { getCreateTableVersionHandlers } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import CreateTableVersionDialog from './CreateTableVersionDialog'

const meta = {
  title: 'Synapse/Entity/Actions/CreateTableVersionDialog',
  component: CreateTableVersionDialog,
  args: {
    open: true,
    onClose: fn(),
    onVersionCreated: fn(),
    entity: mockTableEntity,
  },
  parameters: {
    msw: {
      handlers: {
        createTableVersion: getCreateTableVersionHandlers(MOCK_REPO_ORIGIN),
      },
    },
  },
} satisfies Meta<typeof CreateTableVersionDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Table: Story = {}

export const View: Story = {
  args: { entity: mockFileViewEntity },
}

export const Dataset: Story = {
  args: { entity: mockDatasetEntity },
}

export const DatasetCollection: Story = {
  args: { entity: mockDatasetCollectionEntity },
}

/** Confirm to see the progress shown while the version is created */
export const CreatingViewVersion: Story = {
  args: { entity: mockFileViewEntity },
  parameters: {
    msw: {
      handlers: {
        createTableVersion: getCreateTableVersionHandlers(MOCK_REPO_ORIGIN, {
          pending: true,
        }),
      },
    },
  },
}
