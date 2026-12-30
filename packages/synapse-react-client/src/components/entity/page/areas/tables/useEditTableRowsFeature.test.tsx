import EntityPageActionMenu from '@/components/entity/actions/EntityPageActionMenu'
import * as ToastMessageModule from '@/components/ToastMessage/ToastMessage'
import { ReadyEntityPageTarget } from '@/components/entity/page/areas/EntityAreaProps'
import { useEntityPageActionHost } from '@/components/entity/page/header/useEntityPageActionHost'
import {
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_ENTITY_ID,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import { getNoChallengeHandler } from '@/mocks/msw/handlers/challengeHandlers'
import { getEntityBundleHandler } from '@/mocks/msw/handlers/entityHandlers'
import {
  getTableTransactionHandlers,
  TABLE_TRANSACTION_START_PATH,
} from '@/mocks/msw/handlers/tableQueryHandlers'
import { getCurrentUserCertifiedValidatedHandler } from '@/mocks/msw/handlers/userProfileHandlers'
import { http, server } from '@/mocks/msw/server'
import {
  getMockNameCountTableQueryResultBundle,
  mockNameColumn,
  mockNameCountTableQueryResultBundle,
} from '@/mocks/query/mockEditTableRowsQuery'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import { createIsEditingStore } from '@/utils/context/GlobalIsEditingContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  EntityType,
  TableUpdateTransactionResponse,
} from '@sage-bionetworks/synapse-client'
import {
  EntityBundle,
  QueryResultBundle,
} from '@sage-bionetworks/synapse-types'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { CANCEL_TEXT, EDIT_ROWS_TITLE, SAVE_TEXT } from './EditTableRowsDialog'
import { ENTITY_UPDATE_FAILURES_TITLE } from './EntityUpdateFailuresDialog'
import { getDefaultTableQuery } from './tableQueryHash'
import { TableEntityQueryState } from './useTableEntityQuery'
import {
  EDIT_TABLE_DATA_CURRENT_VERSION_ONLY_ERROR,
  NO_DATA_TO_EDIT_TEXT,
  useEditTableRowsFeature,
} from './useEditTableRowsFeature'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const EDIT_TABLE_TEXT = 'Edit Table'
// The results of the entity shown
const RESULTS = getMockNameCountTableQueryResultBundle(
  MOCK_ENTITY_ACTIONS_ENTITY_ID,
)

const FAILURE_RESPONSE: TableUpdateTransactionResponse = {
  concreteType:
    'org.sagebionetworks.repo.model.table.TableUpdateTransactionResponse',
  results: [
    {
      concreteType: 'org.sagebionetworks.repo.model.table.EntityUpdateResults',
      updateResults: [
        {
          entityId: 'syn30000',
          failureCode: 'CONCURRENT_UPDATE',
          failureMessage: 'The entity changed',
        },
      ],
    },
  ],
}
const FAILURE_TEXT = 'syn30000 (CONCURRENT_UPDATE): The entity changed'

function getBundle(
  options: { hasColumns?: boolean; isCertified?: boolean } = {},
): EntityBundle {
  const { hasColumns = true, isCertified = true } = options
  const bundle = getMockEntityActionBundle(EntityType.table)
  return {
    ...bundle,
    permissions: {
      ...bundle.permissions,
      canCertifiedUserEdit: true,
      isCertificationRequired: true,
      isCertifiedUser: isCertified,
    },
    tableBundle: {
      columnModels: hasColumns ? [mockNameColumn] : [],
      maxRowsPerPage: 25,
    },
  }
}

function getQuery(
  overrides: Partial<TableEntityQueryState> = {},
): TableEntityQueryState {
  const query = getDefaultTableQuery(MOCK_ENTITY_ACTIONS_ENTITY_ID)
  return {
    initQuery: query,
    restoreCount: 0,
    currentQuery: query,
    resultBundle: RESULTS,
    isQuerying: false,
    onQueryChange: vi.fn(),
    onQueryResultBundleChange: vi.fn(),
    ...overrides,
  }
}

/** What a table's tab composes of the feature: its menu action and its dialogs */
function EditRowsTab({
  target,
  query,
}: {
  target: ReadyEntityPageTarget
  query: TableEntityQueryState
}) {
  const { hostActions, dialogs } = useEditTableRowsFeature(target, query)
  const host = useEntityPageActionHost(target.project.id)
  return (
    <>
      <EntityPageActionMenu
        entityId={target.bundle.entity.id!}
        isCurrentVersion={target.isCurrentVersion}
        host={host}
        hostActions={hostActions}
      />
      {dialogs}
    </>
  )
}

function renderFeature(
  options: {
    bundle?: EntityBundle
    query?: TableEntityQueryState
    isCurrentVersion?: boolean
  } = {},
) {
  const {
    bundle = getBundle(),
    query = getQuery(),
    isCurrentVersion = true,
  } = options
  const target: ReadyEntityPageTarget = {
    status: 'ready',
    bundle,
    isCurrentVersion,
    versionNumber: isCurrentVersion ? undefined : 1,
    project: { id: MOCK_ENTITY_ACTIONS_PROJECT_ID, name: 'Project' },
    area: 'tables',
  }
  server.use(
    getEntityBundleHandler(REPO_ENDPOINT, bundle),
    getCurrentUserCertifiedValidatedHandler(REPO_ENDPOINT, true, true),
    getNoChallengeHandler(REPO_ENDPOINT),
    http.get(`${REPO_ENDPOINT}${ENTITY_ID(':entityId')}`, () =>
      HttpResponse.json(bundle.entity),
    ),
  )
  const isEditingStore = createIsEditingStore()
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: <EditRowsTab target={target} query={query} />,
      },
    ],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />, {
    wrapper: createWrapper(undefined, isEditingStore),
  })
  return { isEditingStore }
}

const findEditTableButton = () =>
  screen.findByRole('button', { name: EDIT_TABLE_TEXT }, { timeout: 5000 })

/** Waits for the menu, whose Tools button shows once the facts its actions depend on are known */
const waitForMenu = () =>
  screen.findByRole('button', { name: 'Tools' }, { timeout: 5000 })

async function openEditor() {
  await userEvent.click(await findEditTableButton())
  expect(screen.getByRole('dialog', { name: EDIT_ROWS_TITLE })).toBeVisible()
}

describe('useEditTableRowsFeature', () => {
  it('bulk edits the editable results of a query', async () => {
    renderFeature()
    expect(await findEditTableButton()).toBeEnabled()
  })

  it('is disabled when querying the table returns nothing', async () => {
    renderFeature({ bundle: getBundle({ hasColumns: false }) })
    expect(
      await screen.findByRole(
        'button',
        { name: NO_DATA_TO_EDIT_TEXT },
        { timeout: 5000 },
      ),
    ).toBeDisabled()
  })

  it.each<[string, Partial<TableEntityQueryState>]>([
    ['while a query runs', { isQuerying: true }],
    ['until results arrive', { resultBundle: undefined }],
    [
      'when the results select a derived column',
      {
        resultBundle: {
          ...RESULTS,
          selectColumns: [{ name: 'COUNT(*)', columnType: 'INTEGER' }],
        } satisfies QueryResultBundle,
      },
    ],
    [
      'when the results are from another table',
      { resultBundle: mockNameCountTableQueryResultBundle },
    ],
  ])('is hidden %s', async (_case, overrides) => {
    renderFeature({ query: getQuery(overrides) })
    await waitForMenu()
    expect(screen.queryByRole('button', { name: EDIT_TABLE_TEXT })).toBeNull()
  })

  it('only edits the current version', async () => {
    const displayToast = vi.spyOn(ToastMessageModule, 'displayToast')
    renderFeature({ isCurrentVersion: false })
    await userEvent.click(await findEditTableButton())
    expect(displayToast).toHaveBeenCalledExactlyOnceWith(
      EDIT_TABLE_DATA_CURRENT_VERSION_ONLY_ERROR,
      'danger',
    )
    expect(screen.queryByRole('dialog', { name: EDIT_ROWS_TITLE })).toBeNull()
  })

  it('asks an uncertified user to become certified', async () => {
    renderFeature({ bundle: getBundle({ isCertified: false }) })
    await userEvent.click(await findEditTableButton())
    expect(await screen.findByRole('dialog')).toBeVisible()
    expect(screen.queryByRole('dialog', { name: EDIT_ROWS_TITLE })).toBeNull()
  })

  it('opens the editor of the results, which counts as editing until it closes', async () => {
    const { isEditingStore } = renderFeature()
    await openEditor()
    expect(screen.getAllByRole('textbox', { name: 'name' })[0]).toHaveValue(
      'ant',
    )
    expect(isEditingStore.getSnapshot()).toBe(true)

    await userEvent.click(screen.getByRole('button', { name: CANCEL_TEXT }))
    expect(screen.queryByRole('dialog', { name: EDIT_ROWS_TITLE })).toBeNull()
    expect(isEditingStore.getSnapshot()).toBe(false)
  })

  it('closes the editor once saved and lists the entities it could not update', async () => {
    server.use(...getTableTransactionHandlers(FAILURE_RESPONSE))
    const { isEditingStore } = renderFeature()
    await openEditor()
    await userEvent.type(
      screen.getAllByRole('textbox', { name: 'name' })[0],
      's',
    )
    await userEvent.click(screen.getByRole('button', { name: SAVE_TEXT }))

    const failures = await screen.findByRole('dialog', {
      name: ENTITY_UPDATE_FAILURES_TITLE,
    })
    expect(failures).toHaveTextContent(FAILURE_TEXT)
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: EDIT_ROWS_TITLE }),
      ).toBeNull(),
    )
    expect(isEditingStore.getSnapshot()).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))
    expect(
      screen.queryByRole('dialog', { name: ENTITY_UPDATE_FAILURES_TITLE }),
    ).toBeNull()
  })

  it('still lists the entities it could not update when closing was attempted while saving', async () => {
    const { promise: held, resolve: release } = Promise.withResolvers<void>()
    server.use(
      // Returning nothing passes the request on to the transaction handlers, once released
      http.post(`${REPO_ENDPOINT}${TABLE_TRANSACTION_START_PATH}`, async () => {
        await held
      }),
      ...getTableTransactionHandlers(FAILURE_RESPONSE),
    )
    renderFeature()
    await openEditor()
    await userEvent.type(
      screen.getAllByRole('textbox', { name: 'name' })[0],
      's',
    )
    await userEvent.click(screen.getByRole('button', { name: SAVE_TEXT }))
    const cancel = await screen.findByRole('button', { name: CANCEL_TEXT })
    await waitFor(() => expect(cancel).toBeDisabled())
    fireEvent.keyDown(screen.getByRole('dialog', { name: EDIT_ROWS_TITLE }), {
      key: 'Escape',
    })
    expect(screen.queryByRole('button', { name: 'OK' })).toBeNull()

    release()
    expect(
      await screen.findByRole('dialog', { name: ENTITY_UPDATE_FAILURES_TITLE }),
    ).toHaveTextContent(FAILURE_TEXT)
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: EDIT_ROWS_TITLE }),
      ).toBeNull(),
    )
  })
})
