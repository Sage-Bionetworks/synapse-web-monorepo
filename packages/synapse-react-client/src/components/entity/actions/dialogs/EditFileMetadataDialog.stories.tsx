import mockFileEntityData from '@/mocks/entity/mockFileEntity'
import { mockFileHandle } from '@/mocks/mock_file_handle'
import {
  getCopyFileHandlesHandler,
  getUpdateEntityHandler,
} from '@/mocks/msw/handlers/entityMetadataHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import EditFileMetadataDialog from './EditFileMetadataDialog'

const meta = {
  title: 'Synapse/Entity/Actions/EditFileMetadataDialog',
  component: EditFileMetadataDialog,
  args: {
    open: true,
    onClose: fn(),
    onEntityUpdated: fn(),
    fileEntity: mockFileEntityData.entity,
    fileHandle: mockFileHandle,
  },
  parameters: {
    msw: {
      handlers: {
        updateEntity: [getUpdateEntityHandler(MOCK_REPO_ORIGIN)],
        copyFileHandles: [getCopyFileHandlesHandler(MOCK_REPO_ORIGIN)],
      },
    },
  },
} satisfies Meta<typeof EditFileMetadataDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {}
