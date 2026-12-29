import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import CertificationRequiredDialog from './CertificationRequiredDialog'

const meta = {
  title: 'Synapse/Entity/Actions/CertificationRequiredDialog',
  component: CertificationRequiredDialog,
  parameters: { withRouter: true },
  args: { open: true, onClose: fn() },
} satisfies Meta<typeof CertificationRequiredDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {}
