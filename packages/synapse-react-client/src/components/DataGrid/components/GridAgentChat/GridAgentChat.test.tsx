import {
  DISMISS_DROP_ERROR_LABEL,
  FILE_DROP_ZONE_LABEL,
} from '@/components/SynapseChat/components/ChatFileDropZone/ChatFileDropZone'
import dropZoneStyles from '@/components/SynapseChat/components/ChatFileDropZone/ChatFileDropZone.module.scss'
import { getAttachmentErrorMessage } from '@/components/SynapseChat/utils/attachmentLabels'
import { FileSelectionErrorReason } from '@/components/file/upload/validateFileSelection'
import { mockAgentSession } from '@/mocks/chat/mockChat'
import { getChatbotHandlers } from '@/mocks/msw/handlers/chatHandlers'
import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { server } from '@/mocks/msw/server'
import {
  createFileDragEventInit,
  createFileOfSize,
} from '@/testutils/FileDragTestUtils'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { AGENT_SESSION } from '@/utils/APIConstants'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { GRID_CELL_LIMIT } from '../../utils/gridCellUsage'
import {
  getGridUploadSizeWarning,
  GRID_CELL_LIMIT_ADVICE,
} from '../../utils/gridUploadSizeWarning'
import { GRID_AGENT_SIDEBAR_TITLE } from '../GridAgentSidebar/GridAgentSidebar'
import {
  CURIE_INPUT_PLACEHOLDER,
  CURIE_ORIENTATION_TEXT,
  CURIE_SUGGESTED_PROMPTS,
  GRID_AGENT_ATTACHMENT_POLICY,
  GridAgentChat,
  GridAgentChatProps,
  LEGACY_SUGGESTED_PROMPTS,
} from './GridAgentChat'

const repoOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

const MESSAGE = 'Which fields are missing?'
const RESPONSE = /This is the only response this agent is told/

type DialogChatProps = Extract<GridAgentChatProps, { variant?: 'dialog' }>

const defaultProps: Omit<DialogChatProps, 'onClose'> = {
  gridSessionId: 'test-grid-session',
  usersReplicaId: 7,
  gridSize: { rowCount: 100, columnCount: 9 },
  open: true,
}

/**
 * Registers the chat handlers, counting agent session creation. The session response waits for
 * `releaseSession`, so a test can act while the session is being created.
 */
function registerChatHandlers() {
  const sessionCreation = { count: 0 }
  const { promise: sessionReleased, resolve: releaseSession } =
    Promise.withResolvers<void>()
  server.use(
    http.post(`${repoOrigin}${AGENT_SESSION}`, async () => {
      sessionCreation.count++
      await sessionReleased
      return HttpResponse.json(mockAgentSession, { status: 201 })
    }),
    ...getChatbotHandlers(repoOrigin),
  )
  return { sessionCreation, releaseSession }
}

function renderChat(props: Partial<DialogChatProps> = {}) {
  const user = userEvent.setup()
  // A new onClose on each render bypasses memoization, as an unmemoized parent callback would
  const renderElement = (newProps: Partial<DialogChatProps>) => (
    <GridAgentChat {...defaultProps} onClose={() => {}} {...newProps} />
  )
  const result = render(renderElement(props), { wrapper: createWrapper() })
  return {
    user,
    rerender: (newProps: Partial<DialogChatProps> = {}) =>
      result.rerender(renderElement({ ...props, ...newProps })),
  }
}

function enableRefreshedDesign() {
  server.use(
    getFeatureFlagsOverride({
      portalOrigin: getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT),
      overrides: { [FeatureFlagEnum.GRID_AGENT_SIDEBAR]: true },
    }),
  )
}

/** Checks for Curie's empty state, prompts and placeholder, which wait for the feature flags */
async function expectCurieEmptyState() {
  expect(await screen.findByText('Hi, I’m Grid Assistant!')).toBeInTheDocument()
  expect(screen.getByText(CURIE_ORIENTATION_TEXT)).toBeInTheDocument()
  const uploadWidget = screen.getByRole('button', {
    name: /^Upload supporting documents/,
  })
  expect(uploadWidget).toHaveTextContent(
    '10 files maximum, up to 100 MB per file',
  )
  expect(uploadWidget).toHaveTextContent(
    'Allowed file types: pdf, csv, tsv, txt',
  )
  CURIE_SUGGESTED_PROMPTS.forEach(prompt => {
    expect(screen.getByRole('button', { name: prompt })).toBeInTheDocument()
  })
  LEGACY_SUGGESTED_PROMPTS.forEach(prompt => {
    expect(
      screen.queryByRole('button', { name: prompt }),
    ).not.toBeInTheDocument()
  })
  expect(
    screen.getByPlaceholderText(CURIE_INPUT_PLACEHOLDER),
  ).toBeInTheDocument()
}

async function sendMessage(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole('textbox'), MESSAGE)
  await user.click(screen.getByRole('button', { name: 'Send message' }))
}

describe('GridAgentChat', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  it('does not create an agent session until the first message is sent', async () => {
    const { sessionCreation, releaseSession } = registerChatHandlers()
    releaseSession()
    const { user } = renderChat()
    // Let any effect that would create the session run
    await act(async () => {})

    expect(sessionCreation.count).toBe(0)
    expect(screen.getByRole('textbox')).toBeEnabled()

    await sendMessage(user)

    expect(await screen.findByText(RESPONSE)).toBeInTheDocument()
    expect(screen.getByText(MESSAGE)).toBeInTheDocument()
    expect(sessionCreation.count).toBe(1)
  })

  it('scrolls only the chat, not the page, to a message sent in the sidebar and its response', async () => {
    const scrollIntoViewMock = vi.fn()
    const scrollToMock = vi.fn()
    window.HTMLElement.prototype.scrollIntoView = scrollIntoViewMock
    window.HTMLElement.prototype.scrollTo = scrollToMock
    const { releaseSession } = registerChatHandlers()
    releaseSession()
    const user = userEvent.setup()
    render(
      <GridAgentChat
        {...defaultProps}
        variant="sidebar"
        onOpen={() => {}}
        onClose={() => {}}
      />,
      { wrapper: createWrapper() },
    )

    await sendMessage(user)
    expect(await screen.findByText(RESPONSE)).toBeInTheDocument()

    await waitFor(() => expect(scrollToMock).toHaveBeenCalledTimes(2))
    expect(scrollIntoViewMock).not.toHaveBeenCalled()
  })

  // SynapseGrid re-renders on every grid model change, so the chat often re-renders before the
  // agent session request resolves.
  it('creates one agent session when re-rendered while the session is being created', async () => {
    const { sessionCreation, releaseSession } = registerChatHandlers()
    const { user, rerender } = renderChat()

    await sendMessage(user)
    await waitFor(() => expect(sessionCreation.count).toBe(1))
    rerender()
    rerender()
    releaseSession()

    expect(await screen.findByText(RESPONSE)).toBeInTheDocument()
    expect(sessionCreation.count).toBe(1)
  })

  it('keeps the conversation when closed and reopened', async () => {
    const { sessionCreation, releaseSession } = registerChatHandlers()
    releaseSession()
    const { user, rerender } = renderChat()
    await sendMessage(user)
    await screen.findByText(RESPONSE)

    rerender({ open: false })
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument()
    rerender({ open: true })

    expect(await screen.findByText(MESSAGE)).toBeInTheDocument()
    expect(screen.getByText(RESPONSE)).toBeInTheDocument()
    expect(sessionCreation.count).toBe(1)
  })

  // The grid shows the sidebar only while GRID_AGENT_SIDEBAR is on, which also turns on the chat's
  // refreshed design
  it('shows Curie’s empty state and the refreshed icons in the sidebar while GRID_AGENT_SIDEBAR is on', async () => {
    enableRefreshedDesign()
    render(
      <GridAgentChat
        {...defaultProps}
        variant="sidebar"
        onOpen={() => {}}
        onClose={() => {}}
      />,
      { wrapper: createWrapper() },
    )

    await expectCurieEmptyState()
    expect(
      within(screen.getByRole('button', { name: 'Send message' })).getByTestId(
        'SendOutlinedIcon',
      ),
    ).toBeInTheDocument()
  })

  it('shows Curie’s empty state in the dialog while GRID_AGENT_SIDEBAR is on', async () => {
    enableRefreshedDesign()
    renderChat()

    await expectCurieEmptyState()
    // The dialog is titled with the agent's name, where the sidebar is titled "AI Assistant"
    expect(screen.getByText('Grid Assistant')).toBeInTheDocument()
  })

  it('sends a clicked prompt as the first message, creating the agent session', async () => {
    enableRefreshedDesign()
    const { sessionCreation, releaseSession } = registerChatHandlers()
    releaseSession()
    const { user } = renderChat()
    const prompt = CURIE_SUGGESTED_PROMPTS[0]

    await user.click(await screen.findByRole('button', { name: prompt }))

    expect(await screen.findByText(RESPONSE)).toBeInTheDocument()
    expect(screen.getByText(prompt)).toBeInTheDocument()
    expect(sessionCreation.count).toBe(1)
    expect(screen.queryByText(CURIE_ORIENTATION_TEXT)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: CURIE_SUGGESTED_PROMPTS[1] }),
    ).not.toBeInTheDocument()
  })

  it('shows the original prompts and the standard placeholder and icons, without an empty state, while GRID_AGENT_SIDEBAR is off', () => {
    renderChat()

    expect(screen.queryByText(CURIE_ORIENTATION_TEXT)).not.toBeInTheDocument()
    LEGACY_SUGGESTED_PROMPTS.forEach(prompt => {
      expect(screen.getByRole('button', { name: prompt })).toBeInTheDocument()
    })
    CURIE_SUGGESTED_PROMPTS.forEach(prompt => {
      expect(
        screen.queryByRole('button', { name: prompt }),
      ).not.toBeInTheDocument()
    })
    expect(
      screen.getByPlaceholderText('Message Grid Assistant'),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('button', { name: 'Send message' })).getByTestId(
        'ArrowUpwardIcon',
      ),
    ).toBeInTheDocument()
  })

  it('allows up to 10 files per message, accepting JSON without listing it', async () => {
    const { user } = renderChat()

    await user.click(screen.getByRole('button', { name: 'Add files' }))

    const addFilesDialog = await screen.findByRole('dialog', {
      name: 'Add files',
    })
    expect(
      within(addFilesDialog).getByText(
        '10 files maximum, up to 100 MB per file',
      ),
    ).toBeInTheDocument()
    expect(
      within(addFilesDialog).getByText(
        'Allowed file types: pdf, csv, tsv, txt',
      ),
    ).toBeInTheDocument()
    // The file input has no accessible name to query it by
    const fileInput =
      addFilesDialog.querySelector<HTMLInputElement>('input[type="file"]')
    expect(fileInput?.accept.split(',')).toContain('application/json')
  })

  describe('with a grid at the cell limit', () => {
    // At the limit, so any CSV could take the grid past it
    const GRID_AT_LIMIT = { rowCount: GRID_CELL_LIMIT, columnCount: 1 }
    const csvFile = () =>
      new File(['name,age\nAda,36'], 'people.csv', { type: 'text/csv' })
    const SIZE_WARNING = getGridUploadSizeWarning(GRID_AT_LIMIT, [csvFile()])!

    async function openAddFiles(user: ReturnType<typeof userEvent.setup>) {
      await user.click(screen.getByRole('button', { name: 'Add files' }))
      return screen.findByRole('dialog', { name: 'Add files' })
    }

    async function uploadCsv(
      user: ReturnType<typeof userEvent.setup>,
      addFilesDialog: HTMLElement,
    ) {
      // The file input has no accessible name to query it by
      await user.upload(
        addFilesDialog.querySelector<HTMLInputElement>('input[type="file"]')!,
        csvFile(),
      )
    }

    async function attachCsv(user: ReturnType<typeof userEvent.setup>) {
      await uploadCsv(user, await openAddFiles(user))
    }

    async function closeAddFiles(user: ReturnType<typeof userEvent.setup>) {
      await user.click(screen.getByRole('button', { name: 'Done' }))
      await waitFor(() =>
        expect(
          screen.queryByRole('dialog', { name: 'Add files' }),
        ).not.toBeInTheDocument(),
      )
    }

    it('notes the cell limit in the Add files dialog, and warns about a CSV that could take the grid past it', async () => {
      expect(SIZE_WARNING).toBeDefined()
      const { user } = renderChat({ gridSize: GRID_AT_LIMIT })
      const addFilesDialog = await openAddFiles(user)
      expect(
        within(addFilesDialog).getByText(GRID_CELL_LIMIT_ADVICE),
      ).toBeInTheDocument()
      expect(
        within(addFilesDialog).queryByRole('alert'),
      ).not.toBeInTheDocument()

      await uploadCsv(user, addFilesDialog)

      expect(
        await within(addFilesDialog).findByRole('alert'),
      ).toHaveTextContent(SIZE_WARNING)
    })

    it('stops warning about a CSV once it is removed from the message', async () => {
      const { user } = renderChat({ gridSize: GRID_AT_LIMIT })
      await attachCsv(user)
      await closeAddFiles(user)

      await user.click(
        await screen.findByRole('button', { name: 'Remove people.csv' }),
      )

      const addFilesDialog = await openAddFiles(user)
      expect(
        within(addFilesDialog).queryByRole('alert'),
      ).not.toBeInTheDocument()
    })

    it('stops warning about a CSV once it is sent', async () => {
      const { releaseSession } = registerChatHandlers()
      releaseSession()
      const { user } = renderChat({ gridSize: GRID_AT_LIMIT })
      await attachCsv(user)
      await closeAddFiles(user)
      await screen.findByRole('button', { name: 'Remove people.csv' })

      await sendMessage(user)
      await screen.findByText(RESPONSE)

      const addFilesDialog = await openAddFiles(user)
      expect(
        within(addFilesDialog).queryByRole('alert'),
      ).not.toBeInTheDocument()
    })
  })

  describe('dragging files from the desktop', () => {
    const fileDrag = createFileDragEventInit
    const pdfFile = (name: string) =>
      new File(['%PDF'], name, { type: 'application/pdf' })

    function renderSidebarChat(props: Partial<DialogChatProps> = {}) {
      render(
        <GridAgentChat
          {...defaultProps}
          {...props}
          variant="sidebar"
          onOpen={() => {}}
          onClose={() => {}}
        />,
        { wrapper: createWrapper() },
      )
      return userEvent.setup()
    }

    const getSidebar = () =>
      screen.getByRole('complementary', { name: GRID_AGENT_SIDEBAR_TITLE })
    // Includes a drop zone in a hidden sidebar or dialog, so its absence means something
    const queryDropZone = () =>
      screen.queryByRole('region', { name: FILE_DROP_ZONE_LABEL, hidden: true })
    const findAttachment = (fileName: string) =>
      screen.findByRole('button', { name: `Remove ${fileName}` })

    function dropOn(element: HTMLElement, files: File[]) {
      fireEvent.dragEnter(element, fileDrag(files))
      return fireEvent.drop(element, fileDrag(files))
    }

    function expectError(reason: FileSelectionErrorReason) {
      const { title, detail } = getAttachmentErrorMessage(
        reason,
        GRID_AGENT_ATTACHMENT_POLICY,
      )
      const alert = within(getSidebar()).getByRole('alert')
      expect(alert).toHaveTextContent(title)
      expect(alert).toHaveTextContent(detail)
    }

    it('makes the sidebar a drop zone while files are dragged over the page, and an active one over any part of the sidebar', () => {
      renderSidebarChat()

      fireEvent.dragEnter(document.body, fileDrag([pdfFile('report.pdf')]))
      expect(queryDropZone()).not.toHaveClass(dropZoneStyles.active)

      const sidebarTitle = within(getSidebar()).getByRole('heading', {
        name: GRID_AGENT_SIDEBAR_TITLE,
      })
      fireEvent.dragEnter(sidebarTitle, fileDrag([pdfFile('report.pdf')]))
      fireEvent.dragOver(sidebarTitle, fileDrag([pdfFile('report.pdf')]))
      expect(queryDropZone()).toHaveClass(dropZoneStyles.active)
    })

    it('attaches files dropped on the sidebar to the message, and shows the chat again', async () => {
      renderSidebarChat()

      dropOn(getSidebar(), [pdfFile('report.pdf'), pdfFile('notes.pdf')])

      expect(queryDropZone()).not.toBeInTheDocument()
      expect(await findAttachment('report.pdf')).toBeInTheDocument()
      expect(await findAttachment('notes.pdf')).toBeInTheDocument()
    })

    it('warns about a CSV dropped on the sidebar of a grid at the cell limit, once Add files is open', async () => {
      const gridSize = { rowCount: GRID_CELL_LIMIT, columnCount: 1 }
      const csvFile = new File(['a,b'], 'people.csv', { type: 'text/csv' })
      const user = renderSidebarChat({ gridSize })

      dropOn(getSidebar(), [csvFile])
      expect(await findAttachment('people.csv')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Add files' }))

      const addFilesDialog = await screen.findByRole('dialog', {
        name: 'Add files',
      })
      expect(within(addFilesDialog).getByRole('alert')).toHaveTextContent(
        getGridUploadSizeWarning(gridSize, [csvFile])!,
      )
    })

    it('shows an invalid file format error while a file of a type Curie does not accept is dragged', () => {
      renderSidebarChat()

      fireEvent.dragEnter(
        getSidebar(),
        fileDrag([new File(['PK'], 'data.zip', { type: 'application/zip' })]),
      )

      expectError('unsupportedType')
      expect(queryDropZone()).toHaveClass(dropZoneStyles.error)
    })

    it('shows a too many files error while files are dragged that would take the message past its maximum, counting attached files', async () => {
      renderSidebarChat()
      dropOn(getSidebar(), [pdfFile('report.pdf')])
      await findAttachment('report.pdf')

      const filesFillingTheMessage = Array.from(
        { length: GRID_AGENT_ATTACHMENT_POLICY.maxAttachments },
        (_, index) => pdfFile(`scan-${index}.pdf`),
      )
      fireEvent.dragEnter(getSidebar(), fileDrag(filesFillingTheMessage))

      expectError('tooManyFiles')
      expect(queryDropZone()).toHaveClass(dropZoneStyles.error)
    })

    it('shows a file too large error only once a file over the size limit is dropped, until it is dismissed', async () => {
      const user = renderSidebarChat()
      const oversizedScan = createFileOfSize(
        'scan.pdf',
        'application/pdf',
        GRID_AGENT_ATTACHMENT_POLICY.maxFileSizeBytes + 1,
      )

      fireEvent.dragEnter(getSidebar(), fileDrag([oversizedScan]))
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      fireEvent.drop(getSidebar(), fileDrag([oversizedScan]))
      expectError('fileTooLarge')

      await user.click(
        screen.getByRole('button', { name: DISMISS_DROP_ERROR_LABEL }),
      )
      expect(queryDropZone()).not.toBeInTheDocument()
    })

    it('attaches nothing dropped outside the sidebar, and keeps the browser from opening it', async () => {
      renderSidebarChat()

      const isDefaultAllowed = dropOn(document.body, [pdfFile('outside.pdf')])

      expect(isDefaultAllowed).toBe(false)
      expect(queryDropZone()).not.toBeInTheDocument()
      // A file dropped on the sidebar afterwards is attached alone
      dropOn(getSidebar(), [pdfFile('inside.pdf')])
      expect(await findAttachment('inside.pdf')).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Remove outside.pdf' }),
      ).not.toBeInTheDocument()
    })

    it('does nothing while the sidebar is closed, leaving drops to the browser', () => {
      renderSidebarChat({ open: false })

      fireEvent.dragEnter(document.body, fileDrag([pdfFile('report.pdf')]))
      expect(queryDropZone()).not.toBeInTheDocument()

      expect(
        fireEvent.drop(document.body, fileDrag([pdfFile('report.pdf')])),
      ).toBe(true)
    })

    it('takes no dropped files while a message is on its way', async () => {
      const { sessionCreation, releaseSession } = registerChatHandlers()
      const user = renderSidebarChat()
      await sendMessage(user)
      await waitFor(() => expect(sessionCreation.count).toBe(1))

      fireEvent.dragEnter(getSidebar(), fileDrag([pdfFile('report.pdf')]))

      expect(queryDropZone()).not.toBeInTheDocument()
      releaseSession()
      expect(await screen.findByText(RESPONSE)).toBeInTheDocument()
    })

    it('takes no dropped files in the dialog', () => {
      renderChat()

      fireEvent.dragEnter(document.body, fileDrag([pdfFile('report.pdf')]))

      expect(queryDropZone()).not.toBeInTheDocument()
    })
  })
})
