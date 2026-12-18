import { MOCK_FILE_ENTITY_ID } from '@/mocks/entity/mockFileEntity'
import { getActivityHandlers } from '@/mocks/msw/handlers/activityHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import ProvenanceEditorDialog from './ProvenanceEditorDialog'

const meta = {
  title: 'Synapse/ProvenanceEditor/ProvenanceEditorDialog',
  component: ProvenanceEditorDialog,
  args: {
    open: true,
    entityId: MOCK_FILE_ENTITY_ID,
    onClose: fn(),
    onEntityUpdated: fn(),
  },
} satisfies Meta<typeof ProvenanceEditorDialog>
export default meta
type Story = StoryObj<typeof meta>

export const ExistingActivity: Story = {
  parameters: {
    msw: { handlers: { activity: getActivityHandlers(MOCK_REPO_ORIGIN) } },
  },
}

export const NoActivity: Story = {
  parameters: {
    msw: {
      handlers: {
        activity: getActivityHandlers(MOCK_REPO_ORIGIN, new Map()),
      },
    },
  },
}
