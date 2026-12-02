import { Meta, StoryObj } from '@storybook/react-vite'
import { useMemo } from 'react'
import { useRoutes } from 'react-router'
import { getMetadataTasksRoutes } from './metadataTasksRoutes'

function MetadataTasksPage(props: { projectId: string }) {
  const { projectId } = props
  return useRoutes(
    useMemo(() => getMetadataTasksRoutes(projectId), [projectId]),
  )
}

const meta = {
  title: 'Synapse/Entity/MetadataTaskTable',
  component: MetadataTasksPage,
} satisfies Meta<typeof MetadataTasksPage>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {
  name: 'MetadataTaskTable',
  args: {
    projectId: 'syn12554559',
  },
  parameters: {
    withRouter: true,
    stack: 'development',
    requireLogin: true,
  },
}
