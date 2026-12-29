import { Meta, StoryObj } from '@storybook/react-vite'
import ErrorPlacePage from './ErrorPlacePage'

const meta = {
  title: 'Synapse/ErrorPlacePage',
  component: ErrorPlacePage,
  parameters: { withRouter: true },
  args: { message: 'Page not found', backHref: '/Home:0' },
} satisfies Meta<typeof ErrorPlacePage>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
