import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import AddExternalDockerRepoDialog from './AddExternalDockerRepoDialog'

const meta = {
  title: 'Synapse/Entity/Actions/AddExternalDockerRepoDialog',
  component: AddExternalDockerRepoDialog,
  args: {
    open: true,
    onClose: fn(),
    onEntityUpdated: fn(),
    projectId: 'syn30',
  },
} satisfies Meta<typeof AddExternalDockerRepoDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {}
