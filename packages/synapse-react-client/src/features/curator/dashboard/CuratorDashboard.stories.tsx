import {
  getSubmitToTaskPath,
  getTaskRunPath,
} from '@/features/entity/metadata-task/runs/taskRunPaths'
import { Meta, StoryObj } from '@storybook/react-vite'
import { useMemo } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { curatorDashboardRoutes } from './curatorDashboardRoutes'

function CuratorDashboard(props: {
  initialPath: string
  taskId?: number
  runId?: number
}) {
  const { initialPath } = props
  const router = useMemo(
    () =>
      createMemoryRouter(curatorDashboardRoutes, {
        initialEntries: [initialPath],
      }),
    [initialPath],
  )
  return <RouterProvider router={router} />
}

/**
 * The Curator Dashboard's routes on a live stack. Pass IDs in the URL, e.g.
 * `&args=taskId:456&globals=stack:local`.
 */
const meta = {
  title: 'Curator/Dashboard',
  component: CuratorDashboard,
  args: { initialPath: '/' },
  parameters: {
    requireLogin: true,
  },
} satisfies Meta<typeof CuratorDashboard>
export default meta
type Story = StoryObj<typeof meta>

export const Dashboard: Story = {}

export const SubmitBatch: Story = {
  args: { taskId: 1 },
  render: args => (
    <CuratorDashboard
      {...args}
      initialPath={getSubmitToTaskPath(args.taskId!)}
    />
  ),
}

export const TaskRun: Story = {
  args: { taskId: 1, runId: 1 },
  render: args => (
    <CuratorDashboard
      {...args}
      initialPath={getTaskRunPath(args.taskId!, args.runId!)}
    />
  ),
}
