import { Meta, StoryObj } from '@storybook/react-vite'
import { useMemo } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { getTaskRunPath, getTaskRunsPath } from '../runs/taskRunPaths'
import { getMetadataTasksRoutes } from './metadataTasksRoutes'

type MetadataTasksPageArgs = {
  projectId: string
  taskId?: number
  runId?: number
}

function MetadataTasksPage(
  props: MetadataTasksPageArgs & { initialPath: string },
) {
  const { projectId, initialPath } = props
  const router = useMemo(
    () =>
      createMemoryRouter(getMetadataTasksRoutes(projectId), {
        initialEntries: [initialPath],
      }),
    [projectId, initialPath],
  )
  return <RouterProvider router={router} />
}

/**
 * A project's Metadata Tasks routes on a live stack. Pass IDs in the URL, e.g.
 * `&args=projectId:syn123;taskId:456&globals=stack:local`. The Upload Task form needs the
 * CURATION_TASK_EXECUTORS feature flag, which the README's local mode turns on.
 */
const meta = {
  title: 'Synapse/Entity/MetadataTaskTable',
  component: MetadataTasksPage,
  args: {
    projectId: 'syn12554559',
    initialPath: '/',
  },
  parameters: {
    stack: 'development',
    requireLogin: true,
  },
} satisfies Meta<typeof MetadataTasksPage>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {
  name: 'MetadataTaskTable',
}

export const CreateUploadTask: Story = {
  args: { initialPath: '/create/upload' },
}

export const TaskRuns: Story = {
  args: { taskId: 1 },
  render: args => (
    <MetadataTasksPage {...args} initialPath={getTaskRunsPath(args.taskId!)} />
  ),
}

export const TaskRun: Story = {
  args: { taskId: 1, runId: 1 },
  render: args => (
    <MetadataTasksPage
      {...args}
      initialPath={getTaskRunPath(args.taskId!, args.runId!)}
    />
  ),
}
