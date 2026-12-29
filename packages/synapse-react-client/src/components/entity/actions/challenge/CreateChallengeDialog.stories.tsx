import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import CreateChallengeDialog from './CreateChallengeDialog'

const meta = {
  title: 'Synapse/Entity/Actions/Challenge/CreateChallengeDialog',
  component: CreateChallengeDialog,
  args: {
    open: true,
    onClose: fn(),
    projectId: 'syn40',
  },
  parameters: {
    withRouter: true,
  },
} satisfies Meta<typeof CreateChallengeDialog>
export default meta
type Story = StoryObj<typeof meta>

/** Search for a participant team, e.g. "Mock" */
export const Demo: Story = {}
