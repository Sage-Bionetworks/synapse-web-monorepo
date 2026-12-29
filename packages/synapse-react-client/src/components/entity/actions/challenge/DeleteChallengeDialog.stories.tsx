import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import DeleteChallengeDialog from './DeleteChallengeDialog'

const meta = {
  title: 'Synapse/Entity/Actions/Challenge/DeleteChallengeDialog',
  component: DeleteChallengeDialog,
  args: {
    open: true,
    onClose: fn(),
    onEntityUpdated: fn(),
    projectId: 'syn40',
    challengeId: '1234',
  },
} satisfies Meta<typeof DeleteChallengeDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {}
