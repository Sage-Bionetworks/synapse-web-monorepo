import { EntityHeader } from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import EntityPathBreadcrumbs from './EntityPathBreadcrumbs'

const PATH = [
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
  { id: 'syn2', name: 'Folder', type: 'org.sagebionetworks.repo.model.Folder' },
  {
    id: 'syn3',
    name: 'file.txt',
    type: 'org.sagebionetworks.repo.model.FileEntity',
  },
] as EntityHeader[]

describe('EntityPathBreadcrumbs', () => {
  it('renders ancestors as router links and the entity as text', () => {
    render(
      <MemoryRouter>
        <EntityPathBreadcrumbs path={PATH} area="files" />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Files' })).toHaveAttribute(
      'href',
      '/Synapse:syn1/files/',
    )
    expect(screen.getByRole('link', { name: 'Folder' })).toHaveAttribute(
      'href',
      '/Synapse:syn2',
    )
    expect(screen.queryByRole('link', { name: 'root' })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'file.txt' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('file.txt')).toBeInTheDocument()
  })
})
