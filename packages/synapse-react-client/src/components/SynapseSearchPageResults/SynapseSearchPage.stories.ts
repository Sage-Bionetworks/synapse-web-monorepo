import { Meta, StoryObj } from '@storybook/react-vite'
import SynapseSearchPage from './SynapseSearchPage'

const meta = {
  title: 'Components/SynapseSearch/SynapseSearchPage',
  component: SynapseSearchPage,
  parameters: {
    withRouter: true,
    stack: 'production',
    requireLogin: false,
  },
} satisfies Meta<typeof SynapseSearchPage>
export default meta

type Story = StoryObj<typeof meta>

export const Page = {} satisfies Story
