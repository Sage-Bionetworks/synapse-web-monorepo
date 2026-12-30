import { getUpdateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { Project } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { NAME_REQUIRED_ERROR, SAVE_BUTTON_TEXT } from './dialogText'
import EditProjectMetadataDialog, {
  EDIT_PROJECT_METADATA_TITLE,
  PROJECT_ALIAS_CHANGE_WARNING,
  PROJECT_ALIAS_LABEL,
  PROJECT_NAME_LABEL,
} from './EditProjectMetadataDialog'

const project: Project = {
  id: 'syn1',
  name: 'My Project',
  alias: 'MyAlias',
  etag: 'etag',
  concreteType: 'org.sagebionetworks.repo.model.Project',
}

function setUp(canChangeSettings: boolean) {
  const onClose = vi.fn()
  const onEntityUpdated = vi.fn()
  const updateRequest = vi.fn()
  server.use(
    getUpdateEntityHandler(
      getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
      updateRequest,
    ),
  )
  render(
    <EditProjectMetadataDialog
      open
      onClose={onClose}
      project={project}
      canChangeSettings={canChangeSettings}
      onEntityUpdated={onEntityUpdated}
    />,
    { wrapper: createWrapper() },
  )
  return { onClose, onEntityUpdated, updateRequest }
}

describe('EditProjectMetadataDialog', () => {
  it('shows the name and alias when the user can change settings', () => {
    setUp(true)
    screen.getByRole('heading', { name: EDIT_PROJECT_METADATA_TITLE })
    expect(screen.getByLabelText(PROJECT_NAME_LABEL)).toHaveValue(project.name)
    expect(screen.getByLabelText(PROJECT_ALIAS_LABEL)).toHaveValue(
      project.alias,
    )
    screen.getByText(PROJECT_ALIAS_CHANGE_WARNING)
  })

  it('hides the alias when the user cannot change settings', () => {
    setUp(false)
    screen.getByLabelText(PROJECT_NAME_LABEL)
    expect(screen.queryByLabelText(PROJECT_ALIAS_LABEL)).not.toBeInTheDocument()
    expect(
      screen.queryByText(PROJECT_ALIAS_CHANGE_WARNING),
    ).not.toBeInTheDocument()
  })

  it('saves a new name and alias', async () => {
    const { onClose, onEntityUpdated, updateRequest } = setUp(true)
    const nameField = screen.getByLabelText(PROJECT_NAME_LABEL)
    await userEvent.clear(nameField)
    await userEvent.type(nameField, 'New Name')
    const aliasField = screen.getByLabelText(PROJECT_ALIAS_LABEL)
    await userEvent.clear(aliasField)
    await userEvent.type(aliasField, 'NewAlias')
    await userEvent.click(
      screen.getByRole('button', { name: SAVE_BUTTON_TEXT }),
    )

    await waitFor(() => expect(onEntityUpdated).toHaveBeenCalledWith('syn1'))
    expect(updateRequest).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'New Name', alias: 'NewAlias' }),
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('clears a blank alias', async () => {
    const { updateRequest } = setUp(true)
    await userEvent.clear(screen.getByLabelText(PROJECT_ALIAS_LABEL))
    await userEvent.type(screen.getByLabelText(PROJECT_ALIAS_LABEL), '  ')
    await userEvent.click(
      screen.getByRole('button', { name: SAVE_BUTTON_TEXT }),
    )

    await waitFor(() => expect(updateRequest).toHaveBeenCalled())
    expect((updateRequest.mock.calls[0][0] as Project).alias).toBeUndefined()
  })

  it('requires a name', async () => {
    const { onClose, updateRequest } = setUp(true)
    await userEvent.clear(screen.getByLabelText(PROJECT_NAME_LABEL))
    await userEvent.click(
      screen.getByRole('button', { name: SAVE_BUTTON_TEXT }),
    )

    await screen.findByText(NAME_REQUIRED_ERROR)
    expect(updateRequest).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes without saving when nothing changed', async () => {
    const { onClose, updateRequest } = setUp(false)
    await userEvent.click(
      screen.getByRole('button', { name: SAVE_BUTTON_TEXT }),
    )

    expect(onClose).toHaveBeenCalled()
    expect(updateRequest).not.toHaveBeenCalled()
  })

  it('shows the error and stays open when saving fails', async () => {
    const { onClose, onEntityUpdated } = setUp(false)
    server.use(
      http.put(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${ENTITY_ID(':id')}`,
        () => HttpResponse.json({ reason: 'Not allowed' }, { status: 403 }),
      ),
    )
    await userEvent.type(screen.getByLabelText(PROJECT_NAME_LABEL), '!')
    await userEvent.click(
      screen.getByRole('button', { name: SAVE_BUTTON_TEXT }),
    )

    await screen.findByText('Not allowed')
    expect(onClose).not.toHaveBeenCalled()
    expect(onEntityUpdated).not.toHaveBeenCalled()
  })
})
