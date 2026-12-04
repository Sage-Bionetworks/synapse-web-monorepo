import { displayToast } from '@/components/ToastMessage/ToastMessage'
import {
  dispatchEntry,
  generateAsyncJobHandlers,
} from '@/mocks/msw/handlers/asyncJobHandlers'
import {
  getGridSourceStatusHandler,
  GRID_SOURCE_STATUS_PATH,
} from '@/mocks/msw/handlers/gridHandlers'
import { server } from '@/mocks/msw/server'
import { ENTITY_ID } from '@/utils/APIConstants'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import {
  Entity,
  EntityType,
  GridSession,
  GridSourceStatusChangesEnum,
  SynchronizeGridResponse,
} from '@sage-bionetworks/synapse-client'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import {
  IMPORT_LATEST_CHANGES_TEXT,
  SOURCE_UPDATED_TITLE,
} from './components/GridSourceUpdatedNotification'
import { GRID_SOURCE_POLL_INTERVAL_MS } from './utils/gridSourceStatus'
import SyncGridWithSourceButton, {
  buildMergeGridVariables,
  getSyncButtonLabels,
  onSynchronizeSuccess,
  SyncGridWithSourceButtonProps,
} from './SyncGridWithSourceButton'

vi.mock('@/components/ToastMessage/ToastMessage', () => ({
  displayToast: vi.fn(),
}))

const mockDisplayToast = vi.mocked(displayToast)

const mockRecordSetEntity = {
  id: 'syn111',
  name: 'my record set',
  concreteType: 'org.sagebionetworks.repo.model.RecordSet',
  versionNumber: 2,
} as const satisfies Entity

const mockTableEntity = {
  id: 'syn222',
  name: 'my table',
  concreteType: 'org.sagebionetworks.repo.model.table.TableEntity',
} as const satisfies Entity

const mockEntityViewEntity = {
  id: 'syn333',
  name: 'my entity view',
  concreteType: 'org.sagebionetworks.repo.model.table.EntityView',
} as const satisfies Entity

const repoEndpoint = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function renderComponent(
  gridSession: GridSession,
  props: Omit<SyncGridWithSourceButtonProps, 'gridSession'> = {},
) {
  return render(
    <SyncGridWithSourceButton gridSession={gridSession} {...props} />,
    { wrapper: createWrapper() },
  )
}

const RECORD_SET_SESSION: GridSession = {
  sessionId: 'session-1',
  sourceEntityId: mockRecordSetEntity.id,
}

const PULL_REQUEST = {
  concreteType: 'org.sagebionetworks.repo.model.grid.SynchronizeGridRequest',
  gridSessionId: 'session-1',
  syncType: 'PULL',
}

function mockSynchronizeGridResponse(
  overrides: Partial<SynchronizeGridResponse> = {},
): SynchronizeGridResponse {
  return {
    concreteType: 'org.sagebionetworks.repo.model.grid.SynchronizeGridResponse',
    errorMessages: [],
    ...overrides,
  }
}

/** Mocks the endpoint that retrieves the source entity. */
function useEntityHandler(entity: Entity, onRequest?: () => void) {
  server.use(
    http.get(`${repoEndpoint}${ENTITY_ID(entity.id!)}`, () => {
      onRequest?.()
      return HttpResponse.json(entity)
    }),
  )
}

const SOURCE_STATUS_PATH = `${repoEndpoint}${GRID_SOURCE_STATUS_PATH}`

/** Mocks the grid source status endpoint, answering each request with the changes `getChanges` returns at that moment. */
function useSourceStatusHandler(
  getChanges: () => GridSourceStatusChangesEnum[],
) {
  server.use(getGridSourceStatusHandler(repoEndpoint, getChanges))
}

/** Mocks the Synchronize async job, invoking `onRequest` with the request body that was sent. */
function useSynchronizeHandlers(onRequest: (requestBody: unknown) => void) {
  server.use(
    ...generateAsyncJobHandlers(
      dispatchEntry(
        'org.sagebionetworks.repo.model.grid.SynchronizeGridRequest',
        requestBody => {
          onRequest(requestBody)
          return mockSynchronizeGridResponse()
        },
      ),
      {
        asyncTypeServicePaths: {
          requestPath: '/repo/v1/grid/synchronize/async/start',
          responsePath: token => `/repo/v1/grid/synchronize/async/get/${token}`,
        },
      },
    ),
  )
}

describe('SyncGridWithSourceButton', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows a loading skeleton instead of a button while the entity is loading', async () => {
    const onEntityRequest = vi.fn()
    server.use(
      http.get(`${repoEndpoint}${ENTITY_ID('syn222')}`, async () => {
        onEntityRequest()
        await delay('infinite')
      }),
    )

    renderComponent({ sessionId: 'session-1', sourceEntityId: 'syn222' })

    await waitFor(() => expect(onEntityRequest).toHaveBeenCalled())
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows a loading skeleton instead of a button while the RecordSet source status is loading', async () => {
    useEntityHandler(mockRecordSetEntity)
    const onSourceStatusRequest = vi.fn()
    server.use(
      http.get(SOURCE_STATUS_PATH, async () => {
        onSourceStatusRequest()
        await delay('infinite')
      }),
    )

    renderComponent({ sessionId: 'session-1', sourceEntityId: 'syn111' })

    await waitFor(() => expect(onSourceStatusRequest).toHaveBeenCalled())
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  // The source status service rejects any source other than a RecordSet
  test.each([mockTableEntity, mockEntityViewEntity])(
    'does not request the source status for a $concreteType source',
    async entity => {
      useEntityHandler(entity)
      const onSourceStatusRequest = vi.fn()
      useSourceStatusHandler(() => {
        onSourceStatusRequest()
        return []
      })

      renderComponent({ sessionId: 'session-1', sourceEntityId: entity.id })

      await screen.findByRole('button')
      expect(onSourceStatusRequest).not.toHaveBeenCalled()
    },
  )

  it('shows a loading indicator while the mutation is pending', async () => {
    useEntityHandler(mockTableEntity)
    // The table merge path starts by exporting the grid; never resolve it so the mutation stays pending
    server.use(
      http.post(
        `${repoEndpoint}/repo/v1/grid/download/csv/async/start`,
        async () => {
          await delay('infinite')
        },
      ),
    )

    renderComponent({ sessionId: 'session-1', sourceEntityId: 'syn222' })

    await userEvent.click(
      await screen.findByRole('button', { name: 'Apply changes' }),
    )

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Apply changes' }),
      ).toBeDisabled(),
    )
  })

  it('renders "Sync changes" for an entity view source and triggers a PULL_PUSH on click', async () => {
    useEntityHandler({ ...mockEntityViewEntity, id: 'syn222' })
    const onSynchronizeRequest = vi.fn()
    useSynchronizeHandlers(onSynchronizeRequest)

    renderComponent({ sessionId: 'session-1', sourceEntityId: 'syn222' })

    const button = await screen.findByRole('button', { name: 'Sync changes' })
    await userEvent.click(button)

    await waitFor(() =>
      expect(onSynchronizeRequest).toHaveBeenCalledWith({
        concreteType:
          'org.sagebionetworks.repo.model.grid.SynchronizeGridRequest',
        gridSessionId: 'session-1',
        syncType: 'PULL_PUSH',
      }),
    )
  })

  it('renders "Import latest changes" and triggers a PULL when the RecordSet source has changes', async () => {
    useEntityHandler(mockRecordSetEntity)
    useSourceStatusHandler(() => ['JSON_SCHEMA'])
    const onSynchronizeRequest = vi.fn()
    useSynchronizeHandlers(onSynchronizeRequest)

    renderComponent(RECORD_SET_SESSION, { canPrompt: false })

    const button = await screen.findByRole('button', {
      name: IMPORT_LATEST_CHANGES_TEXT,
    })
    await userEvent.click(button)

    await waitFor(() =>
      expect(onSynchronizeRequest).toHaveBeenCalledWith(PULL_REQUEST),
    )
  })

  it('offers "Sync changes" once the latest changes have been imported', async () => {
    useEntityHandler(mockRecordSetEntity)
    let changes: GridSourceStatusChangesEnum[] = ['DATA']
    useSourceStatusHandler(() => changes)
    useSynchronizeHandlers(() => {
      changes = []
    })

    renderComponent(RECORD_SET_SESSION, { canPrompt: false })

    await userEvent.click(
      await screen.findByRole('button', { name: IMPORT_LATEST_CHANGES_TEXT }),
    )

    expect(
      await screen.findByRole('button', { name: 'Sync changes' }),
    ).toBeInTheDocument()
  })

  describe('prompting to import source changes', () => {
    it('opens a dialog that imports the changes, and closes once they are imported', async () => {
      useEntityHandler(mockRecordSetEntity)
      let changes: GridSourceStatusChangesEnum[] = ['DATA']
      useSourceStatusHandler(() => changes)
      const onSynchronizeRequest = vi.fn(() => {
        changes = []
      })
      useSynchronizeHandlers(onSynchronizeRequest)

      renderComponent(RECORD_SET_SESSION)

      const dialog = await screen.findByRole('dialog', {
        name: SOURCE_UPDATED_TITLE,
      })
      await userEvent.click(
        within(dialog).getByRole('button', {
          name: IMPORT_LATEST_CHANGES_TEXT,
        }),
      )

      await waitFor(() =>
        expect(onSynchronizeRequest).toHaveBeenCalledWith(PULL_REQUEST),
      )
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
      expect(
        screen.getByRole('button', { name: 'Sync changes' }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('shows a banner that imports the changes once the dialog is dismissed', async () => {
      useEntityHandler(mockRecordSetEntity)
      let changes: GridSourceStatusChangesEnum[] = ['DATA']
      useSourceStatusHandler(() => changes)
      const onSynchronizeRequest = vi.fn(() => {
        changes = []
      })
      useSynchronizeHandlers(onSynchronizeRequest)

      renderComponent(RECORD_SET_SESSION)

      await userEvent.click(
        await screen.findByRole('button', { name: 'Cancel' }),
      )
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
      const banner = screen.getByRole('alert')
      expect(onSynchronizeRequest).not.toHaveBeenCalled()

      await userEvent.click(
        within(banner).getByRole('button', {
          name: IMPORT_LATEST_CHANGES_TEXT,
        }),
      )

      await waitFor(() =>
        expect(onSynchronizeRequest).toHaveBeenCalledWith(PULL_REQUEST),
      )
      await waitFor(() =>
        expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
      )
    })

    it('opens the dialog instead of applying changes when the source has changed since it was checked', async () => {
      useEntityHandler(mockRecordSetEntity)
      let changes: GridSourceStatusChangesEnum[] = []
      useSourceStatusHandler(() => changes)
      const onSynchronizeRequest = vi.fn()
      useSynchronizeHandlers(onSynchronizeRequest)

      renderComponent(RECORD_SET_SESSION)
      const syncButton = await screen.findByRole('button', {
        name: 'Sync changes',
      })
      changes = ['JSON_SCHEMA']
      await userEvent.click(syncButton)

      expect(
        await screen.findByRole('dialog', { name: SOURCE_UPDATED_TITLE }),
      ).toBeInTheDocument()
      expect(onSynchronizeRequest).not.toHaveBeenCalled()
      expect(mockDisplayToast).not.toHaveBeenCalled()
    })

    describe('while the session is open', () => {
      beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true })
      })
      afterEach(() => {
        vi.useRealTimers()
      })

      it('shows the banner, not the dialog, for changes found after the source was first checked', async () => {
        useEntityHandler(mockRecordSetEntity)
        let changes: GridSourceStatusChangesEnum[] = []
        useSourceStatusHandler(() => changes)

        renderComponent(RECORD_SET_SESSION)
        await screen.findByRole('button', { name: 'Sync changes' })
        changes = ['DATA']
        await act(() =>
          vi.advanceTimersByTimeAsync(GRID_SOURCE_POLL_INTERVAL_MS),
        )

        expect(await screen.findByRole('alert')).toHaveTextContent(
          'The data has changed.',
        )
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      })

      it('shows the banner, not the dialog, for changes found after an import', async () => {
        useEntityHandler(mockRecordSetEntity)
        let changes: GridSourceStatusChangesEnum[] = ['DATA']
        useSourceStatusHandler(() => changes)
        useSynchronizeHandlers(() => {
          changes = []
        })
        const user = userEvent.setup({
          advanceTimers: vi.advanceTimersByTime,
        })

        renderComponent(RECORD_SET_SESSION)
        await user.click(
          within(await screen.findByRole('dialog')).getByRole('button', {
            name: IMPORT_LATEST_CHANGES_TEXT,
          }),
        )
        await screen.findByRole('button', { name: 'Sync changes' })
        changes = ['JSON_SCHEMA']
        await act(() =>
          vi.advanceTimersByTimeAsync(GRID_SOURCE_POLL_INTERVAL_MS),
        )

        expect(await screen.findByRole('alert')).toHaveTextContent(
          'The data model has changed.',
        )
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      })
    })

    it('does not prompt before prompting is allowed', async () => {
      useEntityHandler(mockRecordSetEntity)
      useSourceStatusHandler(() => ['DATA'])

      renderComponent(RECORD_SET_SESSION, { canPrompt: false })

      await screen.findByRole('button', { name: IMPORT_LATEST_CHANGES_TEXT })
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('does not prompt when the source has no changes', async () => {
      useEntityHandler(mockRecordSetEntity)
      useSourceStatusHandler(() => [])

      renderComponent(RECORD_SET_SESSION)

      await screen.findByRole('button', { name: 'Sync changes' })
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
  })

  it('renders "Sync changes" for an up-to-date RecordSet source', async () => {
    useEntityHandler(mockRecordSetEntity)
    useSourceStatusHandler(() => [])
    const onSynchronizeRequest = vi.fn()
    useSynchronizeHandlers(onSynchronizeRequest)

    renderComponent({ sessionId: 'session-1', sourceEntityId: 'syn111' })

    const button = await screen.findByRole('button', { name: 'Sync changes' })
    await userEvent.click(button)

    await waitFor(() =>
      expect(onSynchronizeRequest).toHaveBeenCalledWith({
        concreteType:
          'org.sagebionetworks.repo.model.grid.SynchronizeGridRequest',
        gridSessionId: 'session-1',
        syncType: 'PULL_PUSH',
      }),
    )
  })

  it('wires a successful "synchronize" mutation result to a success toast', async () => {
    useEntityHandler({ ...mockEntityViewEntity, id: 'syn222' })
    useSynchronizeHandlers(vi.fn())

    renderComponent({ sessionId: 'session-1', sourceEntityId: 'syn222' })

    await userEvent.click(
      await screen.findByRole('button', { name: 'Sync changes' }),
    )

    await waitFor(() =>
      expect(mockDisplayToast).toHaveBeenCalledWith(
        'Successfully synchronized changes.',
        'success',
      ),
    )
  })
})

describe('getSyncButtonLabels', () => {
  it('prioritizes the PULL copy when shouldPull is true', () => {
    expect(getSyncButtonLabels(true, EntityType.recordset).buttonText).toBe(
      IMPORT_LATEST_CHANGES_TEXT,
    )
  })

  it('returns table-specific copy for a table source when shouldPull is false', () => {
    expect(getSyncButtonLabels(false, EntityType.table).buttonText).toBe(
      'Apply changes',
    )
  })

  it('returns "Sync changes" for a RecordSet source', () => {
    expect(getSyncButtonLabels(false, EntityType.recordset).buttonText).toBe(
      'Sync changes',
    )
  })

  it('returns the default sync copy for a source with no known type when shouldPull is false', () => {
    expect(getSyncButtonLabels(false, undefined).buttonText).toBe(
      'Sync changes',
    )
  })

  // This test will fail if a new EntityType is added and not handled by getSyncButtonLabels
  test.each(Object.values(EntityType))(
    'does not throw for EntityType: %s',
    entityType => {
      expect(() => getSyncButtonLabels(false, entityType)).not.toThrow()
      expect(() => getSyncButtonLabels(true, entityType)).not.toThrow()
    },
  )
})

describe('buildMergeGridVariables', () => {
  const gridSession: GridSession = {
    sessionId: 'session-1',
    sourceEntityId: 'syn222',
  }

  it('requests a PULL when shouldPull is true', () => {
    expect(
      buildMergeGridVariables(gridSession, EntityType.recordset, true),
    ).toEqual({
      gridSessionId: 'session-1',
      sourceEntityId: 'syn222',
      sourceEntityType: EntityType.recordset,
      syncType: 'PULL',
    })
  })

  it('requests a PULL_PUSH when shouldPull is false', () => {
    expect(
      buildMergeGridVariables(gridSession, EntityType.table, false),
    ).toEqual({
      gridSessionId: 'session-1',
      sourceEntityId: 'syn222',
      sourceEntityType: EntityType.table,
      syncType: 'PULL_PUSH',
    })
  })
})

describe('onSynchronizeSuccess', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows a PULL-specific success toast when there are no errors', () => {
    onSynchronizeSuccess(mockSynchronizeGridResponse(), 'PULL')
    expect(mockDisplayToast).toHaveBeenCalledWith(
      'Successfully imported latest changes.',
      'success',
    )
  })

  it('shows a generic success toast for PULL_PUSH when there are no errors', () => {
    onSynchronizeSuccess(mockSynchronizeGridResponse(), 'PULL_PUSH')
    expect(mockDisplayToast).toHaveBeenCalledWith(
      'Successfully synchronized changes.',
      'success',
    )
  })

  it('shows a warning toast listing the error messages when present', () => {
    const result = mockSynchronizeGridResponse({
      errorMessages: ['row 1 failed', 'row 2 failed'],
    })
    onSynchronizeSuccess(result, 'PULL_PUSH')

    expect(mockDisplayToast).toHaveBeenCalledTimes(1)
    const [content, severity, options] = mockDisplayToast.mock.calls[0]
    expect(severity).toBe('warning')
    expect(options).toEqual({ title: 'Some changes could not be applied' })
    render(<>{content}</>)
    expect(screen.getByText('row 1 failed')).toBeInTheDocument()
    expect(screen.getByText('row 2 failed')).toBeInTheDocument()
  })
})
