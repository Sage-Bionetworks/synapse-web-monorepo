import { mockFileViewEntity } from '@/mocks/entity/mockFileView'
import { mockTableEntity } from '@/mocks/entity/mockTableEntity'
import {
  getTableTransactionHandlers,
  TABLE_TRANSACTION_START_PATH,
} from '@/mocks/msw/handlers/tableQueryHandlers'
import { http, server } from '@/mocks/msw/server'
import {
  mockEditableFileViewQueryResultBundle,
  mockEditableTableColumns,
  mockEditableTableQueryResultBundle,
  mockFileViewAnnotationColumn,
  mockFileViewRowEtag,
  mockNameCountTableQueryResultBundle,
} from '@/mocks/query/mockEditTableRowsQuery'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  EntityUpdateResult,
  TableUpdateTransactionRequest,
  TableUpdateTransactionResponse,
} from '@sage-bionetworks/synapse-client'
import { Entity } from '@sage-bionetworks/synapse-types'
import { CLOSE_BUTTON_LABEL } from '@/components/DialogBase'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import EditTableRowsDialog, {
  ADD_ROW_LABEL,
  ADD_ROW_TEXT,
  APPLYING_CHANGES_TEXT,
  CANCEL_TEXT,
  DELETE_SELECTED_LABEL,
  EDIT_ROWS_TITLE,
  getSelectRowLabel,
  LAST_UPDATED_ON,
  RESULTS_OF_ANOTHER_TABLE_ERROR,
  SAVE_TEXT,
  SEE_THE_ERRORS_ABOVE,
  SELECT_ALL_TEXT,
  SELECT_MENU_LABEL,
  SELECT_NONE_TEXT,
  TOGGLE_SELECTION_LABEL,
  YOU_HAVE_UNSAVED_CHANGES,
} from './EditTableRowsDialog'
import TableCellEditor from './TableCellEditor'
import { getMaximumSizeError, INTEGER_ERROR } from './tableRowEdits'

// Still the real editor: the spy counts the cells rendered
vi.mock(import('./TableCellEditor'), async importOriginal => {
  const actual = await importOriginal()
  return { ...actual, default: vi.fn(actual.default) }
})

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const TRANSACTION_START_PATH = `${REPO_ENDPOINT}${TABLE_TRANSACTION_START_PATH}`

const tableBundle = mockNameCountTableQueryResultBundle

const successResponse: TableUpdateTransactionResponse = {
  concreteType:
    'org.sagebionetworks.repo.model.table.TableUpdateTransactionResponse',
  results: [],
}

/** Records the transactions the editor starts, which then complete with the response */
function recordTransactions(response = successResponse) {
  const requests: TableUpdateTransactionRequest[] = []
  server.use(
    ...getTableTransactionHandlers(response, undefined, undefined, request =>
      requests.push(request),
    ),
  )
  return requests
}

function renderDialog(
  entity: Entity = mockTableEntity,
  queryResultBundle = tableBundle,
) {
  const onClose = vi.fn()
  const onSaved = vi.fn<(failures: EntityUpdateResult[]) => void>()
  const { unmount } = render(
    <EditTableRowsDialog
      entity={entity}
      queryResultBundle={queryResultBundle}
      onClose={onClose}
      onSaved={onSaved}
    />,
    { wrapper: createWrapper() },
  )
  return { onClose, onSaved, unmount }
}

const getNameInputs = () => screen.getAllByRole('textbox', { name: 'name' })
const getCountInputs = () => screen.getAllByRole('textbox', { name: 'count' })

/** Holds the transaction's start until released; the job then runs on the handlers `recordTransactions` registered */
function holdTransactionStart() {
  const { promise: held, resolve: release } = Promise.withResolvers<void>()
  server.use(
    // Returning nothing passes the request on to the next handler, once released
    http.post(TRANSACTION_START_PATH, async () => {
      await held
    }),
  )
  return release
}

/** Presses Escape in the editor, which the dialog's Modal handles, once no other dialog hides it */
async function pressEscape() {
  fireEvent.keyDown(
    await screen.findByRole('dialog', { name: EDIT_ROWS_TITLE }),
    { key: 'Escape' },
  )
}

describe('EditTableRowsDialog', () => {
  it("edits each cell of a page of a table's rows", () => {
    renderDialog()
    expect(screen.getByRole('dialog', { name: EDIT_ROWS_TITLE })).toBeVisible()
    expect(screen.getByRole('columnheader', { name: 'name' })).toBeVisible()
    expect(getNameInputs().map(input => input.getAttribute('value'))).toEqual([
      'ant',
      'bee',
    ])
    expect(getCountInputs().map(input => input.getAttribute('value'))).toEqual([
      '1',
      '2',
    ])
  })

  it('shows an editor for a column of every type', async () => {
    renderDialog(mockTableEntity, mockEditableTableQueryResultBundle)
    // A user's editor shows once the user is loaded
    const editors = await Promise.all(
      mockEditableTableColumns.map(column =>
        screen.findAllByLabelText(column.name),
      ),
    )
    // An editor for the cell of each row
    editors.forEach(rowEditors =>
      expect(rowEditors.length).toBeGreaterThanOrEqual(2),
    )
    expect(
      screen.getByText(LAST_UPDATED_ON, { exact: false }),
    ).toBeInTheDocument()
  })

  it('renders only the row whose cell changed', async () => {
    renderDialog()
    const renderCell = vi.mocked(TableCellEditor)
    renderCell.mockClear()
    await userEvent.type(getNameInputs()[0], 's')
    const renderedValues = renderCell.mock.calls.map(([props]) => props.value)
    expect(renderedValues).toContain('ants')
    // The second row's cells
    expect(renderedValues).not.toContain('bee')
    expect(renderedValues).not.toContain('2')
  })

  it('adds a row with the default values', async () => {
    renderDialog()
    await userEvent.click(screen.getByRole('button', { name: ADD_ROW_TEXT }))
    await userEvent.click(screen.getByRole('button', { name: ADD_ROW_LABEL }))
    expect(getCountInputs().map(input => input.getAttribute('value'))).toEqual([
      '1',
      '2',
      '0',
      '0',
    ])
  })

  it('selects all, none or toggles the selection, and deletes the selected rows', async () => {
    renderDialog()
    const deleteButton = screen.getByRole('button', {
      name: DELETE_SELECTED_LABEL,
    })
    const rowCheckboxes = () =>
      [1, 2].map(n =>
        screen.getByRole('checkbox', { name: getSelectRowLabel(n) }),
      )
    expect(deleteButton).toBeDisabled()

    await userEvent.click(
      screen.getByRole('button', { name: SELECT_MENU_LABEL }),
    )
    await userEvent.click(
      screen.getByRole('menuitem', { name: SELECT_ALL_TEXT }),
    )
    rowCheckboxes().forEach(checkbox => expect(checkbox).toBeChecked())
    expect(deleteButton).toBeEnabled()

    await userEvent.click(
      screen.getByRole('button', { name: SELECT_MENU_LABEL }),
    )
    await userEvent.click(
      screen.getByRole('menuitem', { name: SELECT_NONE_TEXT }),
    )
    rowCheckboxes().forEach(checkbox => expect(checkbox).not.toBeChecked())

    await userEvent.click(
      screen.getByRole('button', { name: TOGGLE_SELECTION_LABEL }),
    )
    rowCheckboxes().forEach(checkbox => expect(checkbox).toBeChecked())
    await userEvent.click(rowCheckboxes()[0])
    await userEvent.click(
      screen.getByRole('button', { name: TOGGLE_SELECTION_LABEL }),
    )
    rowCheckboxes().forEach(checkbox => expect(checkbox).not.toBeChecked())

    await userEvent.click(rowCheckboxes()[1])
    await userEvent.click(deleteButton)
    expect(getNameInputs().map(input => input.getAttribute('value'))).toEqual([
      'ant',
    ])
  })

  it('closes without saving when nothing changed', async () => {
    const requests = recordTransactions()
    const { onClose, onSaved } = renderDialog()
    await userEvent.click(screen.getByRole('button', { name: SAVE_TEXT }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(onSaved).not.toHaveBeenCalled()
    expect(requests).toHaveLength(0)
  })

  it('shows the invalid cells instead of saving', async () => {
    const requests = recordTransactions()
    const { onClose } = renderDialog()
    await userEvent.type(getNameInputs()[0], 'eater')
    await userEvent.clear(getCountInputs()[1])
    await userEvent.type(getCountInputs()[1], 'x')
    await userEvent.click(screen.getByRole('button', { name: SAVE_TEXT }))

    expect(screen.getByText(SEE_THE_ERRORS_ABOVE)).toBeVisible()
    expect(screen.getByText(getMaximumSizeError(5))).toBeVisible()
    expect(screen.getByText(INTEGER_ERROR)).toBeVisible()
    expect(onClose).not.toHaveBeenCalled()
    expect(requests).toHaveLength(0)
  })

  it('saves the changed cells, new rows and deleted rows', async () => {
    const requests = recordTransactions()
    const { onSaved } = renderDialog()
    await userEvent.clear(getNameInputs()[0])
    await userEvent.type(getNameInputs()[0], 'wasp')
    await userEvent.click(
      screen.getByRole('checkbox', { name: getSelectRowLabel(2) }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: DELETE_SELECTED_LABEL }),
    )
    await userEvent.click(screen.getByRole('button', { name: ADD_ROW_TEXT }))
    await userEvent.type(getNameInputs()[1], 'fly')
    await userEvent.click(screen.getByRole('button', { name: SAVE_TEXT }))

    await waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith([]))
    expect(requests).toEqual([
      {
        concreteType:
          'org.sagebionetworks.repo.model.table.TableUpdateTransactionRequest',
        entityId: mockTableEntity.id,
        changes: [
          {
            concreteType:
              'org.sagebionetworks.repo.model.table.AppendableRowSetRequest',
            entityId: mockTableEntity.id,
            toAppend: {
              concreteType:
                'org.sagebionetworks.repo.model.table.PartialRowSet',
              tableId: mockTableEntity.id,
              rows: [
                { rowId: 2 },
                { rowId: 1, values: { '1': 'wasp' } },
                { values: { '1': 'fly', '2': '0' } },
              ],
            },
          },
        ],
      },
    ])
  })

  it('reports the entities a view could not update', async () => {
    const failure: EntityUpdateResult = {
      entityId: 'syn30000',
      failureCode: 'CONCURRENT_UPDATE',
      failureMessage: 'The entity changed',
    }
    recordTransactions({
      ...successResponse,
      results: [
        {
          concreteType:
            'org.sagebionetworks.repo.model.table.EntityUpdateResults',
          updateResults: [failure, { entityId: 'syn1' }],
        },
      ],
    })
    const { onSaved } = renderDialog()
    await userEvent.type(getNameInputs()[0], 's')
    await userEvent.click(screen.getByRole('button', { name: SAVE_TEXT }))
    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledExactlyOnceWith([failure]),
    )
  })

  it('shows why saving failed and keeps the changes', async () => {
    server.use(
      http.post(TRANSACTION_START_PATH, () =>
        HttpResponse.json({ reason: 'The table changed' }, { status: 412 }),
      ),
    )
    const { onSaved } = renderDialog()
    await userEvent.type(getNameInputs()[0], 's')
    await userEvent.click(screen.getByRole('button', { name: SAVE_TEXT }))
    expect(await screen.findByText('The table changed')).toBeVisible()
    expect(getNameInputs()[0]).toHaveValue('ants')
    expect(onSaved).not.toHaveBeenCalled()
  })

  it("shows its progress while the changes are applied, and can't be closed until they are", async () => {
    recordTransactions()
    const release = holdTransactionStart()
    const { onClose, onSaved } = renderDialog()
    await userEvent.type(getNameInputs()[0], 's')
    await userEvent.click(screen.getByRole('button', { name: SAVE_TEXT }))

    expect(await screen.findByText(APPLYING_CHANGES_TEXT)).toBeVisible()
    expect(screen.queryByRole('button', { name: SAVE_TEXT })).toBeNull()
    expect(screen.getByRole('button', { name: CANCEL_TEXT })).toBeDisabled()
    expect(
      screen.queryByRole('button', { name: CLOSE_BUTTON_LABEL }),
    ).toBeNull()
    await pressEscape()
    expect(screen.queryByText(YOU_HAVE_UNSAVED_CHANGES)).toBeNull()
    expect(onClose).not.toHaveBeenCalled()

    release()
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
  })

  it('reports the saved changes even if it is unmounted while saving', async () => {
    recordTransactions()
    const release = holdTransactionStart()
    const { onSaved, unmount } = renderDialog()
    await userEvent.type(getNameInputs()[0], 's')
    await userEvent.click(screen.getByRole('button', { name: SAVE_TEXT }))
    expect(await screen.findByText(APPLYING_CHANGES_TEXT)).toBeVisible()

    unmount()
    release()
    await waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith([]))
  })

  it('neither shows nor saves results that are not from the entity', () => {
    renderDialog(mockTableEntity, mockEditableFileViewQueryResultBundle)
    expect(screen.getByText(RESULTS_OF_ANOTHER_TABLE_ERROR)).toBeVisible()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByRole('button', { name: SAVE_TEXT })).toBeDisabled()
  })

  it('asks before discarding changes', async () => {
    const { onClose } = renderDialog()
    await userEvent.type(getNameInputs()[0], 's')
    await userEvent.click(screen.getByRole('button', { name: CANCEL_TEXT }))
    const confirm = screen.getByRole('dialog', { name: /Unsaved Changes/ })
    expect(within(confirm).getByText(YOU_HAVE_UNSAVED_CHANGES)).toBeVisible()
    await userEvent.click(
      within(confirm).getByRole('button', { name: 'Cancel' }),
    )
    expect(onClose).not.toHaveBeenCalled()

    await pressEscape()
    expect(screen.getByText(YOU_HAVE_UNSAVED_CHANGES)).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('closes at once without changes', async () => {
    const { onClose } = renderDialog()
    await userEvent.click(screen.getByRole('button', { name: CANCEL_TEXT }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(screen.queryByText(YOU_HAVE_UNSAVED_CHANGES)).toBeNull()
  })

  describe('an entity view', () => {
    it('shows why its default columns could not be loaded, and does not save', async () => {
      server.use(
        http.get(`${REPO_ENDPOINT}/repo/v1/column/tableview/defaults`, () =>
          HttpResponse.json(
            { reason: 'The default columns are unavailable' },
            { status: 400 },
          ),
        ),
      )
      renderDialog(mockFileViewEntity, mockEditableFileViewQueryResultBundle)
      expect(
        await screen.findByText('The default columns are unavailable'),
      ).toBeVisible()
      expect(screen.queryByRole('textbox')).toBeNull()
      expect(screen.getByRole('button', { name: SAVE_TEXT })).toBeDisabled()
    })

    it('shows its default columns without editing them, and neither adds nor deletes rows', async () => {
      renderDialog(mockFileViewEntity, mockEditableFileViewQueryResultBundle)
      expect(
        await screen.findByRole('textbox', {
          name: mockFileViewAnnotationColumn.name,
        }),
      ).toHaveValue('mouse')
      expect(screen.queryByRole('textbox', { name: 'name' })).toBeNull()
      expect(screen.queryByRole('textbox', { name: 'id' })).toBeNull()
      expect(screen.queryByRole('checkbox')).toBeNull()
      expect(screen.queryByRole('button', { name: ADD_ROW_TEXT })).toBeNull()
      expect(
        screen.queryByRole('button', { name: DELETE_SELECTED_LABEL }),
      ).toBeNull()
    })

    it('saves a row with the etag of its entity', async () => {
      const requests = recordTransactions()
      const { onSaved } = renderDialog(
        mockFileViewEntity,
        mockEditableFileViewQueryResultBundle,
      )
      const species = await screen.findByRole('textbox', {
        name: mockFileViewAnnotationColumn.name,
      })
      await userEvent.clear(species)
      await userEvent.click(screen.getByRole('button', { name: SAVE_TEXT }))
      await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
      expect(requests[0].changes?.[0]).toMatchObject({
        toAppend: {
          rows: [
            {
              rowId: 7,
              etag: mockFileViewRowEtag,
              values: { [mockFileViewAnnotationColumn.id]: null },
            },
          ],
        },
      })
    })
  })
})
