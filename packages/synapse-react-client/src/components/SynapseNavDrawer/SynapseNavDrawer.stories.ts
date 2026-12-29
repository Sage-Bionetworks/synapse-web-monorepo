import { Meta, StoryObj } from '@storybook/react-vite'
import { SynapseNavDrawer } from './SynapseNavDrawer'

const meta = {
  title: 'Synapse/SynapseNavDrawer',
  component: SynapseNavDrawer,
  parameters: { withRouter: true },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {
  args: {
    initIsOpen: false,
  },
}
