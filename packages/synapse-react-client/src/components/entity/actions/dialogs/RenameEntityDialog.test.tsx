import { getUpdateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  Entity,
  FOLDER_CONCRETE_TYPE_VALUE,
  TABLE_ENTITY_CONCRETE_TYPE_VALUE,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { RENAME_PREFIX } from '../entityActionStates'
import { NAME_LABEL, NAME_REQUIRED_ERROR } from './dialogText'
import RenameEntityDialog, { DESCRIPTION_LABEL } from './RenameEntityDialog'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const folder: Entity = {
  id: 'syn1',
  name: 'My Folder',
  description: 'Folder description',
  parentId: 'syn2',
  concreteType: FOLDER_CONCRETE_TYPE_VALUE,
}
const table: Entity = {
  id: 'syn3',
  name: 'My Table',
  description: 'Table description',
  parentId: 'syn2',
  concreteType: TABLE_ENTITY_CONCRETE_TYPE_VALUE,
}

function setUp(entity: Entity) {
  const onClose = vi.fn()
  const onEntityUpdated = vi.fn()
  const updateRequest = vi.fn()
  server.use(getUpdateEntityHandler(REPO_ENDPOINT, updateRequest))
  render(
    <RenameEntityDialog
      open
      onClose={onClose}
      entity={entity}
      onEntityUpdated={onEntityUpdated}
    />,
    { wrapper: createWrapper() },
  )
  return { user: userEvent.setup(), onClose, onEntityUpdated, updateRequest }
}

describe('RenameEntityDialog', () => {
  it('renames a folder without showing its description', async () => {
    const { user, onClose, onEntityUpdated, updateRequest } = setUp(folder)
    screen.getByRole('heading', { name: RENAME_PREFIX + 'Folder' })
    expect(
      screen.queryByRole('textbox', { name: DESCRIPTION_LABEL }),
    ).not.toBeInTheDocument()

    const name = screen.getByRole('textbox', { name: NAME_LABEL })
    await user.clear(name)
    await user.type(name, 'Renamed')
    await user.click(screen.getByRole('button', { name: 'OK' }))

    await waitFor(() => expect(onEntityUpdated).toHaveBeenCalledWith('syn1'))
    expect(updateRequest).toHaveBeenCalledWith({
      ...folder,
      name: 'Renamed',
    })
    expect(onClose).toHaveBeenCalled()
  })

  it('edits the name and description of a table', async () => {
    const { user, updateRequest } = setUp(table)
    const name = screen.getByRole('textbox', { name: NAME_LABEL })
    await user.clear(name)
    await user.type(name, 'Renamed Table')
    const description = screen.getByRole('textbox', {
      name: DESCRIPTION_LABEL,
    })
    await user.clear(description)
    await user.type(description, 'New description')
    await user.click(screen.getByRole('button', { name: 'OK' }))

    await waitFor(() =>
      expect(updateRequest).toHaveBeenCalledWith({
        ...table,
        name: 'Renamed Table',
        description: 'New description',
      }),
    )
  })

  it('requires a name', async () => {
    const { user, updateRequest } = setUp(folder)
    await user.clear(screen.getByRole('textbox', { name: NAME_LABEL }))
    await user.click(screen.getByRole('button', { name: 'OK' }))

    await screen.findByText(NAME_REQUIRED_ERROR)
    expect(updateRequest).not.toHaveBeenCalled()
  })

  it('closes without saving when nothing changed', async () => {
    const { user, onClose, updateRequest } = setUp(table)
    await user.click(screen.getByRole('button', { name: 'OK' }))

    expect(onClose).toHaveBeenCalled()
    expect(updateRequest).not.toHaveBeenCalled()
  })

  it('shows the error and stays open when saving fails', async () => {
    const { user, onClose, onEntityUpdated } = setUp(folder)
    server.use(
      http.put(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
        HttpResponse.json({ reason: 'Not allowed' }, { status: 403 }),
      ),
    )
    await user.type(screen.getByRole('textbox', { name: NAME_LABEL }), '!')
    await user.click(screen.getByRole('button', { name: 'OK' }))

    await screen.findByText('Not allowed')
    expect(onClose).not.toHaveBeenCalled()
    expect(onEntityUpdated).not.toHaveBeenCalled()
  })
})
