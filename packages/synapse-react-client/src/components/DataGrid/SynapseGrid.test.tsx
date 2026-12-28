import {
  CLOSE_GRID_AGENT_SIDEBAR_LABEL,
  GRID_AGENT_SIDEBAR_TITLE,
  OPEN_GRID_AGENT_SIDEBAR_LABEL,
} from '@/components/DataGrid/components/GridAgentSidebar/GridAgentSidebar'
import { LEGACY_SUGGESTED_PROMPTS } from '@/components/DataGrid/components/GridAgentChat/GridAgentChat'
import {
  IMPORT_LATEST_CHANGES_TEXT,
  SOURCE_UPDATED_TITLE,
} from '@/components/DataGrid/components/GridSourceUpdatedNotification'
import { UPLOAD_CSV_DIALOG_TITLE } from '@/components/DataGrid/components/UploadCsvToGridDialog'
import {
  SEND_FILES_TO_CURIE_LABEL,
  UPLOAD_BUTTON_LABEL,
  UPLOAD_CSV_LABEL,
} from '@/components/DataGrid/components/UploadToGridButton/UploadToGridButton'
import createTestModel from '@/components/DataGrid/utils/createTestModel'
import { GRID_SOURCE_POLL_INTERVAL_MS } from '@/components/DataGrid/utils/gridSourceStatus'
import { mockAgentSession } from '@/mocks/chat/mockChat'
import {
  dispatchEntry,
  generateAsyncJobHandlers,
} from '@/mocks/msw/handlers/asyncJobHandlers'
import { getChatbotHandlers } from '@/mocks/msw/handlers/chatHandlers'
import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { getGridSourceStatusHandler } from '@/mocks/msw/handlers/gridHandlers'
import { getValidationSchemaHandlers } from '@/mocks/msw/handlers/schemaHandlers'
import { getCurrentUserCertifiedValidatedHandler } from '@/mocks/msw/handlers/userProfileHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  AGENT_SESSION,
  ENTITY_ID,
  SCHEMA_VALIDATION_GET,
  SCHEMA_VALIDATION_START,
} from '@/utils/APIConstants'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { GRID_AGENT_SIDEBAR_OPEN_LOCALSTORAGE_KEY } from '@/utils/SynapseConstants'
import {
  CreateReplicaResponse,
  Entity,
  GridSession,
  ListGridReplicasResponse,
  SynchronizeGridResponse,
} from '@sage-bionetworks/synapse-client'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { s } from 'json-joy/lib/json-crdt'
import { http, HttpResponse } from 'msw'
import { createRef, ReactNode } from 'react'
import { HIDE_VALIDATION_ERRORS_LABEL } from './components/ValidationAlert'
import {
  SHOW_VALIDATION_ERRORS_LABEL,
  VALIDATION_ERROR_SUMMARY_LABEL,
} from './components/ValidationErrorSummary'
import { GridModel } from './DataGridTypes'
import SynapseGrid, { SynapseGridHandle, SynapseGridProps } from './SynapseGrid'
import { useDataGridWebSocket } from './useDataGridWebsocket'

// The websocket hook owns a live socket connection; replace it with a connected socket holding a real model.
vi.mock('./useDataGridWebsocket', () => ({ useDataGridWebSocket: vi.fn() }))

const mockUseDataGridWebSocket = vi.mocked(useDataGridWebSocket)

const repoOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const portalOrigin = getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)

const SESSION_ID = 'test-grid-session'
const OTHER_SESSION_ID = 'other-test-grid-session'
const OLD_SCHEMA_ID = 'org.sagebionetworks-GridTest-1.0.0'
const NEW_SCHEMA_ID = 'org.sagebionetworks-GridTest-2.0.0'
const REPLICA_ID = 7
const HEADER_TEXT = 'Working Copy'
const CONTENT_CLASS_NAME = 'test-grid-content'
const GRID_ERROR = 'The grid connection failed'
const HEADER_ERROR = 'The page title failed'
const INVALID_CELL_MESSAGE = '#/c0: cannot be empty'
const MESSAGE = 'Which fields are missing?'
const RESPONSE = /This is the only response this agent is told/
const DRAFT = 'And which are optional'

const mockGridSession: GridSession = {
  sessionId: SESSION_ID,
  startedBy: '1',
  startedOn: '2026-01-01T00:00:00.000Z',
  modifiedOn: '2026-01-01T00:00:00.000Z',
}

const sourceEntities = {
  recordSet: {
    id: 'syn111',
    name: 'my record set',
    concreteType: 'org.sagebionetworks.repo.model.RecordSet',
  },
  entityView: {
    id: 'syn222',
    name: 'my entity view',
    concreteType: 'org.sagebionetworks.repo.model.table.EntityView',
  },
} as const satisfies Record<string, Entity>

function registerGridSessionHandlers(gridSession = mockGridSession) {
  server.use(
    http.get(`${repoOrigin}/repo/v1/grid/session/:sessionId`, ({ params }) =>
      HttpResponse.json(
        { ...gridSession, sessionId: String(params.sessionId) },
        { status: 200 },
      ),
    ),
    http.post(`${repoOrigin}/repo/v1/grid/session/:sessionId/replica`, () =>
      HttpResponse.json(
        {
          replica: {
            gridSessionId: SESSION_ID,
            replicaId: REPLICA_ID,
            createdBy: '1',
          },
        } satisfies CreateReplicaResponse,
        { status: 201 },
      ),
    ),
    http.post(
      `${repoOrigin}/repo/v1/grid/session/:sessionId/replica/list`,
      () =>
        HttpResponse.json({ page: [] } satisfies ListGridReplicasResponse, {
          status: 200,
        }),
    ),
  )
}

/**
 * Serves the mocked session with `sourceEntity` as its source, merging in what
 * `getSessionOverrides` returns at the time of each request.
 */
function registerGridSourceHandlers(
  sourceEntity: Entity,
  getSessionOverrides: () => Partial<GridSession> = () => ({}),
) {
  server.use(
    http.get(`${repoOrigin}/repo/v1/grid/session/:sessionId`, ({ params }) =>
      HttpResponse.json({
        ...mockGridSession,
        sessionId: String(params.sessionId),
        sourceEntityId: sourceEntity.id,
        ...getSessionOverrides(),
      } satisfies GridSession),
    ),
    http.get(`${repoOrigin}${ENTITY_ID(sourceEntity.id!)}`, () =>
      HttpResponse.json(sourceEntity),
    ),
    // A view's grid reads the properties of the source's entity type from its schema
    ...getValidationSchemaHandlers(repoOrigin, [
      { $id: 'org.sagebionetworks-repo.model.Entity', type: 'object' },
    ]),
  )
}

/** Serves an empty validation schema for any `$id`, returning the list of `$id`s requested, in order */
function registerValidationSchemaHandlers() {
  const requestedSchemaIds: string[] = []
  server.use(
    ...generateAsyncJobHandlers(
      dispatchEntry(
        'org.sagebionetworks.repo.model.schema.GetValidationSchemaRequest',
        ({ $id }) => {
          requestedSchemaIds.push($id!)
          return {
            concreteType:
              'org.sagebionetworks.repo.model.schema.GetValidationSchemaResponse',
            validationSchema: { $id, type: 'object' },
          }
        },
      ),
      {
        asyncTypeServicePaths: {
          requestPath: SCHEMA_VALIDATION_START,
          responsePath: SCHEMA_VALIDATION_GET,
        },
      },
    ),
  )
  return requestedSchemaIds
}

/** Registers the chat handlers, counting how many agent sessions are created */
function registerChatHandlers() {
  const agentSessionCreation = { count: 0 }
  server.use(
    http.post(`${repoOrigin}${AGENT_SESSION}`, () => {
      agentSessionCreation.count++
      return HttpResponse.json(mockAgentSession, { status: 201 })
    }),
    ...getChatbotHandlers(repoOrigin),
  )
  return agentSessionCreation
}

function getSidebar() {
  return screen.getByRole('complementary', { name: GRID_AGENT_SIDEBAR_TITLE })
}

/** The sidebar appears once the feature flags have loaded */
function findSidebar() {
  return screen.findByRole('complementary', { name: GRID_AGENT_SIDEBAR_TITLE })
}

function querySidebar() {
  return screen.queryByRole('complementary', { name: GRID_AGENT_SIDEBAR_TITLE })
}

function queryOpenSidebarButton() {
  return screen.queryByRole('button', { name: OPEN_GRID_AGENT_SIDEBAR_LABEL })
}

/** The toolbar's Upload button appears once the grid's source entity has loaded */
function findUploadButton() {
  return screen.findByRole('button', { name: UPLOAD_BUTTON_LABEL })
}

/** Closes a dialog with its Done button. The page behind a dialog is hidden until it has closed. */
async function closeDialog(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
) {
  await user.click(within(dialog).getByRole('button', { name: 'Done' }))
  // The dialog finishes its exit transition before the rest of the page is accessible again
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
}

/** Renders SynapseGrid in a fresh context and loads the mocked session, resolving once the grid has loaded */
async function renderGridWithSession(props: SynapseGridProps = {}) {
  const user = userEvent.setup()
  const ref = createRef<SynapseGridHandle>()
  const result = render(<SynapseGrid ref={ref} {...props} />, {
    wrapper: createWrapper(),
  })

  act(() => {
    ref.current!.loadExistingSession(SESSION_ID)
  })

  // The toolbar renders with the loaded grid
  await screen.findByRole('link', { name: 'Help and Instructions' })

  return { user, ref, ...result }
}

/** Mocks a websocket that is connected to a grid with a real model */
function mockConnectedWebSocket(
  overrides: Partial<ReturnType<typeof useDataGridWebSocket>> = {},
) {
  const model = createTestModel(2, 2, REPLICA_ID)
  mockUseDataGridWebSocket.mockReturnValue({
    isConnected: true,
    websocketInstance: null,
    hasCompletedInitialSync: true,
    hasCompletedInitialLoad: true,
    isSyncing: false,
    model,
    modelSnapshot: model.api.getSnapshot(),
    connect: vi.fn(),
    presignedUrl: null,
    errorEstablishingWebsocketConnection: null,
    websocketError: null,
    ...overrides,
  })
}

/** Mocks a connected websocket holding `model` as it is now */
function mockConnectedWebSocketWithModel(model: GridModel) {
  mockConnectedWebSocket({ model, modelSnapshot: model.api.getSnapshot() })
}

/** Writes a validation result for the first row, which is valid if there are no messages */
function setFirstRowValidation(
  model: GridModel,
  allValidationMessages: string[],
) {
  // Written after the row data, so the row's validation is up to date rather than pending
  model.api.obj(['rows', '0']).set({
    metadata: s.obj({
      rowValidation: s.con({
        isValid: allValidationMessages.length === 0,
        allValidationMessages,
      }),
    }),
  })
}

function renderWithHeader(header: ReactNode = <h1>{HEADER_TEXT}</h1>) {
  return render(
    <SynapseGrid header={header} contentClassName={CONTENT_CLASS_NAME} />,
    { wrapper: createWrapper() },
  )
}

function getHeader() {
  return screen.getByRole('heading', { name: HEADER_TEXT })
}

describe('SynapseGrid', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'debug').mockImplementation(() => {})

    mockConnectedWebSocket()
    // Only certified users see the grid
    server.use(getCurrentUserCertifiedValidatedHandler(repoOrigin, true, true))
    registerGridSessionHandlers()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('renders the header above the grid content, outside the content container', async () => {
    await renderGridWithSession({
      header: <h1>{HEADER_TEXT}</h1>,
      contentClassName: CONTENT_CLASS_NAME,
    })

    const header = getHeader()
    const toolbarLink = screen.getByRole('link', {
      name: 'Help and Instructions',
    })
    expect(toolbarLink.closest(`.${CONTENT_CLASS_NAME}`)).not.toBeNull()
    expect(header.closest(`.${CONTENT_CLASS_NAME}`)).toBeNull()
    expect(header.compareDocumentPosition(toolbarLink)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  it('renders the header and the certification requirement for users who are not certified', async () => {
    server.use(getCurrentUserCertifiedValidatedHandler(repoOrigin, false, true))

    renderWithHeader()

    const requirement = await screen.findByText(/You must first become a/)
    expect(screen.getAllByRole('heading', { name: HEADER_TEXT })).toHaveLength(
      1,
    )
    expect(getHeader().closest(`.${CONTENT_CLASS_NAME}`)).toBeNull()
    expect(requirement.closest(`.${CONTENT_CLASS_NAME}`)).not.toBeNull()
  })

  it('hides the validation errors banner behind a summary in the toolbar, and shows it again collapsed', async () => {
    const model = createTestModel(2, 2, REPLICA_ID)
    setFirstRowValidation(model, [INVALID_CELL_MESSAGE])
    mockConnectedWebSocketWithModel(model)
    const { user } = await renderGridWithSession()

    expect(screen.getByText('Validation errors')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Expand' }))
    await user.click(
      screen.getByRole('button', { name: HIDE_VALIDATION_ERRORS_LABEL }),
    )

    expect(screen.queryByText('Validation errors')).not.toBeInTheDocument()
    const summary = screen.getByRole('group', {
      name: VALIDATION_ERROR_SUMMARY_LABEL,
    })
    expect(within(summary).getByText('1')).toBeInTheDocument()
    const showLink = within(summary).getByRole('button', {
      name: SHOW_VALIDATION_ERRORS_LABEL,
    })
    expect(showLink).toHaveFocus()

    await user.click(showLink)

    expect(screen.getByText('Validation errors')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Expand' })).toBeInTheDocument()
    expect(
      screen.queryByRole('group', { name: VALIDATION_ERROR_SUMMARY_LABEL }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: HIDE_VALIDATION_ERRORS_LABEL }),
    ).toHaveFocus()
  })

  it('loads the JSON schema that a synchronization moves the session to', async () => {
    let gridJsonSchema$Id = OLD_SCHEMA_ID
    registerGridSourceHandlers(sourceEntities.recordSet, () => ({
      gridJsonSchema$Id,
    }))
    const requestedSchemaIds = registerValidationSchemaHandlers()
    server.use(
      ...generateAsyncJobHandlers(
        dispatchEntry(
          'org.sagebionetworks.repo.model.grid.SynchronizeGridRequest',
          () => {
            gridJsonSchema$Id = NEW_SCHEMA_ID
            return {
              concreteType:
                'org.sagebionetworks.repo.model.grid.SynchronizeGridResponse',
              errorMessages: [],
            } satisfies SynchronizeGridResponse
          },
        ),
        {
          asyncTypeServicePaths: {
            requestPath: '/repo/v1/grid/synchronize/async/start',
            responsePath: token =>
              `/repo/v1/grid/synchronize/async/get/${token}`,
          },
        },
      ),
    )
    const { user } = await renderGridWithSession()
    await waitFor(() => expect(requestedSchemaIds).toEqual([OLD_SCHEMA_ID]))

    await user.click(
      await screen.findByRole('button', { name: 'Sync changes' }),
    )

    await waitFor(() =>
      expect(requestedSchemaIds).toEqual([OLD_SCHEMA_ID, NEW_SCHEMA_ID]),
    )
  })

  it("loads the JSON schema that a collaborator's synchronization moves the session to", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let gridJsonSchema$Id = OLD_SCHEMA_ID
    registerGridSourceHandlers(sourceEntities.recordSet, () => ({
      gridJsonSchema$Id,
    }))
    const requestedSchemaIds = registerValidationSchemaHandlers()
    await renderGridWithSession()
    await waitFor(() => expect(requestedSchemaIds).toEqual([OLD_SCHEMA_ID]))

    gridJsonSchema$Id = NEW_SCHEMA_ID
    await act(() => vi.advanceTimersByTimeAsync(GRID_SOURCE_POLL_INTERVAL_MS))

    await waitFor(() =>
      expect(requestedSchemaIds).toEqual([OLD_SCHEMA_ID, NEW_SCHEMA_ID]),
    )
  })

  describe('when the source has changes the grid has not imported', () => {
    beforeEach(() => {
      registerGridSourceHandlers(sourceEntities.recordSet)
      server.use(getGridSourceStatusHandler(repoOrigin, ['DATA']))
    })

    it('prompts to import them once the grid has synchronized', async () => {
      mockConnectedWebSocket({ hasCompletedInitialSync: false })
      const { ref, rerender } = await renderGridWithSession()
      await screen.findByRole('button', { name: IMPORT_LATEST_CHANGES_TEXT })
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

      mockConnectedWebSocket()
      rerender(<SynapseGrid ref={ref} />)

      expect(
        await screen.findByRole('dialog', { name: SOURCE_UPDATED_TITLE }),
      ).toBeInTheDocument()
    })

    it('prompts again when another session loads after the dialog was dismissed', async () => {
      const { user, ref } = await renderGridWithSession()
      await user.click(await screen.findByRole('button', { name: 'Cancel' }))
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )

      act(() => {
        ref.current!.loadExistingSession(OTHER_SESSION_ID)
      })

      expect(
        await screen.findByRole('dialog', { name: SOURCE_UPDATED_TITLE }),
      ).toBeInTheDocument()
    })
  })

  it('keeps the banner hidden when another session loads', async () => {
    const model = createTestModel(2, 2, REPLICA_ID)
    setFirstRowValidation(model, [INVALID_CELL_MESSAGE])
    mockConnectedWebSocketWithModel(model)
    const { user, ref, rerender } = await renderGridWithSession()
    await user.click(
      screen.getByRole('button', { name: HIDE_VALIDATION_ERRORS_LABEL }),
    )

    // Connecting to another session clears the model until that session's grid loads
    const connect = vi.fn()
    mockConnectedWebSocket({
      connect,
      model: null,
      modelSnapshot: null,
      hasCompletedInitialSync: false,
      hasCompletedInitialLoad: false,
    })
    act(() => {
      ref.current!.loadExistingSession(OTHER_SESSION_ID)
    })
    await waitFor(() =>
      expect(connect).toHaveBeenCalledWith(REPLICA_ID, OTHER_SESSION_ID),
    )

    mockConnectedWebSocketWithModel(createTestModel(2, 2, REPLICA_ID))
    rerender(<SynapseGrid ref={ref} />)

    expect(
      screen.getByRole('group', { name: VALIDATION_ERROR_SUMMARY_LABEL }),
    ).toBeInTheDocument()
    expect(screen.queryByText('No validation errors')).not.toBeInTheDocument()
  })

  it('leaves focus in place when validation results switch the banner between no errors and errors', async () => {
    const model = createTestModel(2, 2, REPLICA_ID)
    mockConnectedWebSocketWithModel(model)
    const { ref, rerender } = await renderGridWithSession()

    expect(screen.getByText('No validation errors')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: HIDE_VALIDATION_ERRORS_LABEL }),
    ).not.toHaveFocus()

    const helpLink = screen.getByRole('link', { name: 'Help and Instructions' })
    act(() => helpLink.focus())

    // Each result remounts the Hide link in the banner's other form, with no click on Hide or Show
    function receiveFirstRowValidation(allValidationMessages: string[]) {
      setFirstRowValidation(model, allValidationMessages)
      mockConnectedWebSocketWithModel(model)
      rerender(<SynapseGrid ref={ref} />)
    }

    receiveFirstRowValidation([INVALID_CELL_MESSAGE])
    expect(screen.getByText('Validation errors')).toBeInTheDocument()
    expect(helpLink).toHaveFocus()

    receiveFirstRowValidation([])
    expect(screen.getByText('No validation errors')).toBeInTheDocument()
    expect(helpLink).toHaveFocus()
  })

  it("counts the columns removed from the grid in the footer's size, since their cells stay in every row", async () => {
    const model = createTestModel(3, 3, REPLICA_ID)
    // Removing a column takes it out of the column order only
    model.api.arr(['columnOrder']).del(1, 1)
    mockConnectedWebSocketWithModel(model)
    const { user } = await renderGridWithSession()

    expect(screen.getByText('Rows: 3')).toBeInTheDocument()
    await user.hover(screen.getByRole('button', { name: /^Cells Used/ }))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Columns: 3')
  })

  describe('errors', () => {
    beforeEach(() => {
      // React logs the errors that error boundaries catch
      vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    it('keeps the header when the grid fails, and shows the error in place of the grid', async () => {
      mockConnectedWebSocket({ websocketError: new Error(GRID_ERROR) })

      renderWithHeader()

      const error = await screen.findByText(GRID_ERROR)
      expect(error.closest(`.${CONTENT_CLASS_NAME}`)).not.toBeNull()
      expect(
        screen.getAllByRole('heading', { name: HEADER_TEXT }),
      ).toHaveLength(1)
      expect(getHeader().closest(`.${CONTENT_CLASS_NAME}`)).toBeNull()
    })

    it('keeps the grid when the header fails', async () => {
      function FailingHeader(): ReactNode {
        throw new Error(HEADER_ERROR)
      }

      await renderGridWithSession({
        header: <FailingHeader />,
        contentClassName: CONTENT_CLASS_NAME,
      })

      const error = screen.getByText(HEADER_ERROR)
      expect(error.closest(`.${CONTENT_CLASS_NAME}`)).toBeNull()
      expect(
        screen.getByRole('link', { name: 'Help and Instructions' }),
      ).toBeVisible()
    })
  })

  describe('with the AI Assistant sidebar feature flag on', () => {
    beforeAll(() => {
      window.HTMLElement.prototype.scrollIntoView = vi.fn()
      // jsdom has no Element.scrollTo, which the sidebar's chat uses to scroll its message list
      window.HTMLElement.prototype.scrollTo = vi.fn()
    })

    beforeEach(() => {
      localStorage.clear()
      server.use(
        getFeatureFlagsOverride({
          portalOrigin,
          overrides: { [FeatureFlagEnum.GRID_AGENT_SIDEBAR]: true },
        }),
      )
    })

    it('is open by default instead of the Open Curie button, without creating an agent session', async () => {
      const agentSessionCreation = registerChatHandlers()
      await renderGridWithSession()

      const sidebar = await findSidebar()

      expect(within(sidebar).getByRole('textbox')).toBeEnabled()
      expect(queryOpenSidebarButton()).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Open Curie' }),
      ).not.toBeInTheDocument()
      expect(agentSessionCreation.count).toBe(0)
    })

    it('starts closed, with the open button, when the user closed it before', async () => {
      localStorage.setItem(GRID_AGENT_SIDEBAR_OPEN_LOCALSTORAGE_KEY, 'false')
      registerChatHandlers()
      await renderGridWithSession()

      expect(
        await screen.findByRole('button', {
          name: OPEN_GRID_AGENT_SIDEBAR_LABEL,
        }),
      ).toBeInTheDocument()
      expect(querySidebar()).not.toBeInTheDocument()
    })

    it('closes from its close button and reopens from the open button', async () => {
      registerChatHandlers()
      const { user } = await renderGridWithSession()
      await findSidebar()

      await user.click(
        screen.getByRole('button', { name: CLOSE_GRID_AGENT_SIDEBAR_LABEL }),
      )

      expect(querySidebar()).not.toBeInTheDocument()

      await user.click(
        screen.getByRole('button', { name: OPEN_GRID_AGENT_SIDEBAR_LABEL }),
      )

      expect(getSidebar()).toBeInTheDocument()
      expect(queryOpenSidebarButton()).not.toBeInTheDocument()
    })

    it('keeps the conversation and an unsent draft when closed and reopened', async () => {
      const agentSessionCreation = registerChatHandlers()
      const { user } = await renderGridWithSession()
      const sidebar = await findSidebar()

      await user.type(within(sidebar).getByRole('textbox'), MESSAGE)
      await user.click(
        within(sidebar).getByRole('button', { name: 'Send message' }),
      )
      expect(await within(sidebar).findByText(RESPONSE)).toBeInTheDocument()
      // The composer is enabled again once the response has finished
      await waitFor(() =>
        expect(within(sidebar).getByRole('textbox')).toBeEnabled(),
      )
      await user.type(within(sidebar).getByRole('textbox'), DRAFT)

      await user.click(
        screen.getByRole('button', { name: CLOSE_GRID_AGENT_SIDEBAR_LABEL }),
      )
      await user.click(
        screen.getByRole('button', { name: OPEN_GRID_AGENT_SIDEBAR_LABEL }),
      )

      expect(within(getSidebar()).getByText(MESSAGE)).toBeInTheDocument()
      expect(within(getSidebar()).getByText(RESPONSE)).toBeInTheDocument()
      expect(within(getSidebar()).getByRole('textbox')).toHaveValue(DRAFT)
      expect(agentSessionCreation.count).toBe(1)
    })

    // jsdom renders no grid cells to edit. A modal would block the page and hide it from assistive
    // technology, so check that the sidebar is not one and the grid's toolbar stays reachable.
    it('does not block the grid while open', async () => {
      registerChatHandlers()
      await renderGridWithSession()
      await findSidebar()

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: 'Help and Instructions' }),
      ).toBeVisible()
    })

    describe('Upload', () => {
      beforeEach(() => {
        // Each test starts with the sidebar closed, to check whether Upload opens it
        localStorage.setItem(GRID_AGENT_SIDEBAR_OPEN_LOCALSTORAGE_KEY, 'false')
      })

      it('sends files to Curie directly on a file-based grid, opening the sidebar and attaching the files to its composer', async () => {
        registerGridSourceHandlers(sourceEntities.entityView)
        const agentSessionCreation = registerChatHandlers()
        const { user } = await renderGridWithSession()

        await user.click(await findUploadButton())

        expect(screen.queryByRole('menu')).not.toBeInTheDocument()
        const dialog = await screen.findByRole('dialog', {
          name: SEND_FILES_TO_CURIE_LABEL,
        })
        // The file input has no accessible name to query it by
        await user.upload(
          dialog.querySelector<HTMLInputElement>('input[type="file"]')!,
          new File(['contents'], 'protocol.pdf', { type: 'application/pdf' }),
        )
        await closeDialog(user, dialog)

        expect(
          await within(getSidebar()).findByText('protocol.pdf'),
        ).toBeInTheDocument()
        expect(agentSessionCreation.count).toBe(0)
      })

      it('opens the CSV upload dialog from the menu on a record-set grid, without opening Curie', async () => {
        registerGridSourceHandlers(sourceEntities.recordSet)
        const agentSessionCreation = registerChatHandlers()
        const { user } = await renderGridWithSession()

        await user.click(await findUploadButton())
        const menu = screen.getByRole('menu', { name: UPLOAD_BUTTON_LABEL })
        expect(
          within(menu).getByRole('menuitem', {
            name: new RegExp(SEND_FILES_TO_CURIE_LABEL),
          }),
        ).toBeInTheDocument()
        await user.click(
          within(menu).getByRole('menuitem', {
            name: new RegExp(UPLOAD_CSV_LABEL),
          }),
        )

        expect(
          await screen.findByRole('dialog', { name: UPLOAD_CSV_DIALOG_TITLE }),
        ).toBeInTheDocument()
        expect(
          screen.queryByRole('dialog', { name: SEND_FILES_TO_CURIE_LABEL }),
        ).not.toBeInTheDocument()
        expect(querySidebar()).not.toBeInTheDocument()
        expect(agentSessionCreation.count).toBe(0)
      })

      it('sends files to Curie from the menu on a record-set grid, opening the sidebar', async () => {
        registerGridSourceHandlers(sourceEntities.recordSet)
        registerChatHandlers()
        const { user } = await renderGridWithSession()

        await user.click(await findUploadButton())
        await user.click(
          screen.getByRole('menuitem', {
            name: new RegExp(SEND_FILES_TO_CURIE_LABEL),
          }),
        )

        const dialog = await screen.findByRole('dialog', {
          name: SEND_FILES_TO_CURIE_LABEL,
        })
        expect(
          screen.queryByRole('dialog', { name: UPLOAD_CSV_DIALOG_TITLE }),
        ).not.toBeInTheDocument()
        await closeDialog(user, dialog)

        expect(getSidebar()).toBeInTheDocument()
      })
    })
  })

  describe('with the AI Assistant sidebar feature flag off', () => {
    it('opens the chat in a dialog from the Open Curie button, with no sidebar and the original chat design', async () => {
      const agentSessionCreation = registerChatHandlers()
      const { user } = await renderGridWithSession()

      await user.click(screen.getByRole('button', { name: 'Open Curie' }))

      expect(
        await screen.findByPlaceholderText('Message Curie'),
      ).toBeInTheDocument()
      LEGACY_SUGGESTED_PROMPTS.forEach(prompt => {
        expect(screen.getByRole('button', { name: prompt })).toBeInTheDocument()
      })
      expect(
        within(
          screen.getByRole('button', { name: 'Send message' }),
        ).getByTestId('ArrowUpwardIcon'),
      ).toBeInTheDocument()
      expect(querySidebar()).not.toBeInTheDocument()
      expect(queryOpenSidebarButton()).not.toBeInTheDocument()
      expect(agentSessionCreation.count).toBe(0)
    })

    it('opens the CSV upload dialog directly from Upload on a record-set grid', async () => {
      registerGridSourceHandlers(sourceEntities.recordSet)
      const { user } = await renderGridWithSession()

      await user.click(await findUploadButton())

      expect(
        await screen.findByRole('dialog', { name: UPLOAD_CSV_DIALOG_TITLE }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    })

    it('has no Upload button on a file-based grid', async () => {
      registerGridSourceHandlers(sourceEntities.entityView)
      await renderGridWithSession()

      // The sync button reads the same source entity, so it appears when Upload would
      await screen.findByRole('button', { name: 'Sync changes' })
      expect(
        screen.queryByRole('button', { name: UPLOAD_BUTTON_LABEL }),
      ).not.toBeInTheDocument()
    })
  })
})
