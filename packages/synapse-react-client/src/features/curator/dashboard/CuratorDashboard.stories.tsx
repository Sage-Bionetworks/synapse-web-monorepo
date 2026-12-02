import { Meta, StoryObj } from '@storybook/react-vite'
import { useRoutes } from 'react-router'
import { curatorDashboardRoutes } from './curatorDashboardRoutes'

function CuratorDashboard() {
  return useRoutes(curatorDashboardRoutes)
}

const meta = {
  title: 'Curator/Dashboard',
  component: CuratorDashboard,
  parameters: {
    withRouter: true,
    requireLogin: true,
  },
} satisfies Meta<typeof CuratorDashboard>
export default meta
type Story = StoryObj<typeof meta>

export const Dashboard: Story = {}
