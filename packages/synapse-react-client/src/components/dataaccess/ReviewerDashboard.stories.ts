import { Meta, StoryObj } from '@storybook/react-vite'
import { useRoutes } from 'react-router'
import { reviewerDashboardRoutes } from './ReviewerDashboard'

function ReviewerDashboard() {
  return useRoutes(reviewerDashboardRoutes)
}

const meta = {
  title: 'Governance/ReviewerDashboard',
  component: ReviewerDashboard,
  parameters: {
    withRouter: true,
    requireLogin: true,
  },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {}
