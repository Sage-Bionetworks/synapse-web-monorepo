import { EntityHeader } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { MemoryRouter } from 'react-router'
import EntityPathBreadcrumbs from './EntityPathBreadcrumbs'

const PROJECT_PATH = [
  {
    id: 'syn4489',
    name: 'root',
    type: 'org.sagebionetworks.repo.model.Folder',
  },
  {
    id: 'syn1',
    name: 'My project',
    type: 'org.sagebionetworks.repo.model.Project',
  },
] as EntityHeader[]

const meta = {
  title: 'Synapse/EntityPage/EntityPathBreadcrumbs',
  component: EntityPathBreadcrumbs,
  decorators: [
    Story => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
} satisfies Meta<typeof EntityPathBreadcrumbs>
export default meta
type Story = StoryObj<typeof meta>

export const FileInFilesTab: Story = {
  args: {
    area: 'files',
    path: [
      ...PROJECT_PATH,
      {
        id: 'syn2',
        name: 'Folder',
        type: 'org.sagebionetworks.repo.model.Folder',
      },
      {
        id: 'syn3',
        name: 'file.txt',
        type: 'org.sagebionetworks.repo.model.FileEntity',
      },
    ] as EntityHeader[],
  },
}

export const TableInTablesTab: Story = {
  args: {
    area: 'tables',
    path: [
      ...PROJECT_PATH,
      {
        id: 'syn4',
        name: 'My table',
        type: 'org.sagebionetworks.repo.model.table.TableEntity',
      },
    ] as EntityHeader[],
  },
}

export const DockerRepository: Story = {
  args: {
    area: 'docker',
    path: [
      ...PROJECT_PATH,
      {
        id: 'syn5',
        name: 'my-repo',
        type: 'org.sagebionetworks.repo.model.docker.DockerRepository',
      },
    ] as EntityHeader[],
  },
}
