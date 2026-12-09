import { useChatState } from '@/components/SynapseChat/useChatState'
import {
  mockAgentChatRequest,
  mockAgentSession,
  mockChatAttachment,
  mockChatJobStatus,
  mockEmptyTraceEventsResponse,
} from '@/mocks/chat/mockChat'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { server } from '@/mocks/msw/server'
import { createFileDragEventInit } from '@/testutils/FileDragTestUtils'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import {
  AGENT_CHAT_TRACE,
  AGENT_SESSION,
  ASYNCHRONOUS_JOB_TOKEN,
  FILE,
  UPDATE_AGENT_SESSION,
} from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  CreateAgentSessionRequest,
  FileHandleAssociateType,
  GridAgentSessionContext,
} from '@sage-bionetworks/synapse-client'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { AgentAccessLevel } from '@sage-bionetworks/synapse-types'
import { QueryClient } from '@tanstack/react-query'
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
import { createRef } from 'react'
import {
  AddFilesDialog,
  AddFilesDialogProps,
} from './components/AddFilesDialog/AddFilesDialog'
import { UPLOAD_SUPPORTING_DOCUMENTS_LABEL } from './components/ChatWelcome/ChatWelcome'
import {
  CURIE_GREETING,
  SynapseChat,
  SynapseChatHandle,
  SynapseChatProps,
} from './SynapseChat'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from './utils/constants'
import { ChatAttachmentPolicy, ChatEmptyState } from './utils/types'

vi.mock('@/components/SynapseChat/useChatState')
vi.mock('./components/AddFilesDialog/AddFilesDialog', () => ({
  AddFilesDialog: vi.fn(),
}))

const { AddFilesDialog: ActualAddFilesDialog } = await vi.importActual<
  typeof import('./components/AddFilesDialog/AddFilesDialog')
>('./components/AddFilesDialog/AddFilesDialog')

const repoOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const mockUseChatState = vi.mocked(useChatState)
const mockAddFilesDialog = vi.mocked(AddFilesDialog)

/** The upload card's accessible name starts with its label and goes on to list the limits */
function isUploadCardName(name: string) {
  return name.startsWith(UPLOAD_SUPPORTING_DOCUMENTS_LABEL)
}

const mockSendChat = vi.fn()

const defaultMockChatState = {
  sendChat: mockSendChat,
  interactions: [],
  isAwaitingResponse: false,
}

const mockPrompts = [
  'Help me fill this out',
  'Help me understand this',
  'Find missing fields',
]

const mockGridAgentSessionContext: GridAgentSessionContext = {
  concreteType: 'org.sagebionetworks.repo.model.agent.GridAgentSessionContext',
  gridSessionId: 'grid-session',
  usersReplicaId: 1,
}

const MOCK_AVATAR_TEXT = 'Avatar'

const mockEmptyState = {
  avatar: <span>{MOCK_AVATAR_TEXT}</span>,
  greeting: 'Hi, I’m Curie!',
  orientationText: 'I’m here to help with your annotations.',
  showUploadWidget: true,
  suggestedPrompts: mockPrompts,
} satisfies ChatEmptyState

function withPrompts(suggestedPrompts?: string[]): Partial<SynapseChatProps> {
  return { emptyState: { suggestedPrompts } }
}

function enableRefreshedDesign() {
  server.use(
    getFeatureFlagsOverride({
      portalOrigin: getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT),
      overrides: { [FeatureFlagEnum.GRID_AGENT_SIDEBAR]: true },
    }),
  )
}

const defaultProps: SynapseChatProps = {
  externalSession: mockAgentSession,
  externalChatState: defaultMockChatState,
  showAccessLevelMenu: false,
}

function renderComponent(props?: Partial<SynapseChatProps>) {
  const user = userEvent.setup()
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  const { rerender, unmount } = render(
    <SynapseChat {...defaultProps} {...props} />,
    {
      wrapper: wrapperFn,
    },
  )
  return {
    user,
    queryClient,
    unmount,
    // Re-renders with the same defaults, so a test can advance the mocked props (e.g. once the
    // interaction gains a jobId) without remounting and losing SynapseChat's own internal state.
    rerender: (newProps?: Partial<SynapseChatProps>) =>
      rerender(<SynapseChat {...defaultProps} {...props} {...newProps} />),
  }
}

describe('SynapseChat - suggestedPrompts', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseChatState.mockReturnValue(defaultMockChatState)
  })

  it('renders pill chips when suggestedPrompts are provided', () => {
    renderComponent(withPrompts(mockPrompts))

    mockPrompts.forEach(prompt => {
      expect(screen.getByRole('button', { name: prompt })).toBeInTheDocument()
    })
  })

  it('renders no pill chips when suggestedPrompts is omitted', () => {
    renderComponent(withPrompts(undefined))

    mockPrompts.forEach(prompt => {
      expect(
        screen.queryByRole('button', { name: prompt }),
      ).not.toBeInTheDocument()
    })
  })

  it('renders no pill chips when suggestedPrompts is an empty array', () => {
    renderComponent(withPrompts([]))

    mockPrompts.forEach(prompt => {
      expect(
        screen.queryByRole('button', { name: prompt }),
      ).not.toBeInTheDocument()
    })
  })

  it('clicking a pill populates the text field without sending, while GRID_AGENT_SIDEBAR is off', async () => {
    const { user, queryClient } = renderComponent(withPrompts(mockPrompts))
    await waitForFeatureFlags(queryClient)

    await user.click(screen.getByRole('button', { name: mockPrompts[0] }))

    expect(screen.getByRole('textbox')).toHaveValue(mockPrompts[0])
    expect(mockSendChat).not.toHaveBeenCalled()
  })

  it('chips are hidden while a message is pending', () => {
    const pendingChatState = {
      ...defaultMockChatState,
      interactions: [{ id: '0', userMessage: 'waiting...' }],
      isAwaitingResponse: true,
    }
    renderComponent({
      ...withPrompts(mockPrompts),
      externalChatState: pendingChatState,
    })

    mockPrompts.forEach(prompt => {
      expect(
        screen.queryByRole('button', { name: prompt }),
      ).not.toBeInTheDocument()
    })
  })

  it('chips are hidden after a conversation has started', () => {
    const activeChatState = {
      ...defaultMockChatState,
      interactions: [{ id: '0', userMessage: 'hi', jobId: 'job-1' }],
    }
    renderComponent({
      ...withPrompts(mockPrompts),
      externalChatState: activeChatState,
    })

    mockPrompts.forEach(prompt => {
      expect(
        screen.queryByRole('button', { name: prompt }),
      ).not.toBeInTheDocument()
    })
  })

  it('disables the send button while awaiting a response', async () => {
    const { user } = renderComponent({
      externalChatState: { ...defaultMockChatState, isAwaitingResponse: true },
    })

    await user.type(screen.getByRole('textbox'), 'hello')

    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
  })

  it('text input is present alongside pills', () => {
    renderComponent(withPrompts(mockPrompts))

    expect(screen.getByRole('textbox')).toBeInTheDocument()
    mockPrompts.forEach(prompt => {
      expect(screen.getByRole('button', { name: prompt })).toBeInTheDocument()
    })
  })
})

/**
 * Replaces the Add Files dialog with one whose buttons simulate uploading `report.pdf`, and an
 * upload starting
 */
function mockAddFilesDialogUpload() {
  mockAddFilesDialog.mockImplementation(
    ({
      open,
      onAttachmentUploaded,
      onUploadStateChange,
    }: AddFilesDialogProps) => (
      <>
        {open && (
          <div>
            <span>Add files dialog</span>
            <button
              onClick={() =>
                onAttachmentUploaded(
                  mockChatAttachment({ fileName: 'report.pdf' }),
                )
              }
            >
              Simulate attachment uploaded
            </button>
            <button onClick={() => onUploadStateChange?.('UPLOADING')}>
              Simulate upload started
            </button>
          </div>
        )}
      </>
    ),
  )
}

describe('SynapseChat - allowAttachments', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseChatState.mockReturnValue(defaultMockChatState)
    mockAddFilesDialogUpload()
  })

  it('does not render the attach button or the Add files dialog when allowAttachments is false (default)', () => {
    renderComponent()

    expect(
      screen.queryByRole('button', { name: 'Add files' }),
    ).not.toBeInTheDocument()
    expect(mockAddFilesDialog).not.toHaveBeenCalled()
  })

  it('renders an attach button when allowAttachments is true', () => {
    renderComponent({ allowAttachments: true })

    expect(
      screen.getByRole('button', { name: 'Add files' }),
    ).toBeInTheDocument()
  })

  it('opens the Add Files dialog when the attach button is clicked', async () => {
    const { user } = renderComponent({ allowAttachments: true })

    expect(screen.queryByText('Add files dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add files' }))

    expect(screen.getByText('Add files dialog')).toBeInTheDocument()
  })

  it('renders an attachment chip once a file finishes uploading, and allows removing it', async () => {
    const { user } = renderComponent({ allowAttachments: true })

    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )

    expect(screen.getByText('report.pdf')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remove report.pdf' }))

    expect(screen.queryByText('report.pdf')).not.toBeInTheDocument()
  })

  it('opens the Add Files dialog from the upload widget, attaching uploads to the composer', async () => {
    const { user } = renderComponent({
      allowAttachments: true,
      emptyState: mockEmptyState,
    })

    await user.click(screen.getByRole('button', { name: isUploadCardName }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )

    expect(
      screen.getByRole('button', { name: 'Remove report.pdf' }),
    ).toBeInTheDocument()
  })

  it('sends attachments alongside the message text, then clears both', async () => {
    const { user } = renderComponent({ allowAttachments: true })

    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )
    await user.type(screen.getByRole('textbox'), 'hello')
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(mockSendChat).toHaveBeenCalledTimes(1)
    const [message, attachments] = mockSendChat.mock.calls[0]
    expect(message).toBe('hello')
    expect(attachments).toHaveLength(1)
    expect(attachments[0].associateObjectType).toBe('FileEntity')
    // The uploader's own bare file handle is referenced by id; see buildChatAttachmentAssociation.
    expect(attachments[0].associateObjectId).toBe(attachments[0].fileHandleId)
    expect(screen.getByRole('textbox')).toHaveValue('')
    expect(screen.queryByText('report.pdf')).not.toBeInTheDocument()
  })

  it('does not send while an attachment is uploading', async () => {
    const { user } = renderComponent({ allowAttachments: true })

    await user.type(screen.getByRole('textbox'), 'hello')
    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate upload started' }),
    )
    await user.type(screen.getByRole('textbox'), '{Enter}')

    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
    expect(mockSendChat).not.toHaveBeenCalled()
    expect(screen.getByRole('textbox')).toHaveValue('hello')
  })

  it('sends without an attachments argument when there are no pending attachments', async () => {
    const { user } = renderComponent({ allowAttachments: true })

    await user.type(screen.getByRole('textbox'), 'hello')
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    // No attachments, and no session ID override in an existing session
    expect(mockSendChat).toHaveBeenCalledExactlyOnceWith(
      'hello',
      undefined,
      undefined,
    )
  })

  it('shows a rich attachment chip on the pending message once sent, before the interaction has a jobId', async () => {
    // sendChat is mocked and does not itself append an interaction, so seed one pending
    // interaction (no jobId yet) via externalChatState to stand in for the one `useChatState`
    // would add in onMutate.
    const pendingChatState = {
      ...defaultMockChatState,
      interactions: [{ id: '0', userMessage: 'hello' }],
    }
    const { user } = renderComponent({
      allowAttachments: true,
      externalChatState: pendingChatState,
    })

    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )
    await user.type(screen.getByRole('textbox'), 'hello')
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    // The composer's own inline chip is cleared on send (see the "clears both" test above), but
    // the pending turn in the message list should still show a rich chip, via SynapseChat's
    // lastSentAttachments state.
    expect(screen.getByText('report.pdf')).toBeInTheDocument()
  })

  it('keeps showing the filename once the interaction gains a jobId, while the job is still PROCESSING', async () => {
    // The chat request's requestBody.attachments (a FileHandleAssociation) never carries a
    // filename, so once the job is registered, SynapseChatMessage can only resolve the filename
    // from the server's attachmentStatuses (not yet available while PROCESSING) or from the
    // pendingAttachments that SynapseChat keeps supplying for the last interaction.
    mockAddFilesDialog.mockImplementation(
      ({ open, onAttachmentUploaded }: AddFilesDialogProps) => (
        <>
          {open && (
            <button
              onClick={() =>
                onAttachmentUploaded(
                  mockChatAttachment({
                    fileHandleId: '4242424',
                    fileName: 'report.pdf',
                  }),
                )
              }
            >
              Simulate attachment uploaded
            </button>
          )}
        </>
      ),
    )
    const { user, rerender, queryClient } = renderComponent({
      allowAttachments: true,
    })

    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )
    await user.type(screen.getByRole('textbox'), 'hello')
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    // The async job has now been registered (jobId assigned), but has not finished processing --
    // the response, and thus attachmentStatuses, is not yet available.
    const jobStatus = mockChatJobStatus({
      jobId: 'job-1',
      jobState: 'PROCESSING',
      responseBody: undefined,
      requestBody: {
        ...mockAgentChatRequest,
        attachments: [
          {
            fileHandleId: '4242424',
            associateObjectId: '4242424',
            associateObjectType: FileHandleAssociateType.FileEntity,
          },
        ],
      },
    })
    server.use(
      http.get(`${repoOrigin}${ASYNCHRONOUS_JOB_TOKEN('job-1')}`, () =>
        HttpResponse.json(jobStatus),
      ),
      http.post(`${repoOrigin}${AGENT_CHAT_TRACE(':id')}`, () =>
        HttpResponse.json(mockEmptyTraceEventsResponse),
      ),
    )
    rerender({
      allowAttachments: true,
      externalChatState: {
        ...defaultMockChatState,
        interactions: [{ id: '0', userMessage: 'hello', jobId: 'job-1' }],
        isAwaitingResponse: true,
      },
    })
    // Wait for the job status to be polled into the cache, then verify the filename is retained
    await waitFor(() =>
      expect(
        queryClient.getQueryData(
          MOCK_CONTEXT_VALUE.keyFactory.getAsyncJobStatusQueryKey('job-1'),
        ),
      ).toEqual(jobStatus),
    )

    expect(screen.getByText('report.pdf')).toBeInTheDocument()
    expect(screen.queryByText('4242424')).not.toBeInTheDocument()
  })
})

describe('SynapseChat - sending', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseChatState.mockReturnValue(defaultMockChatState)
  })

  it('sends the trimmed message on Enter, and does not send a blank one', async () => {
    const { user } = renderComponent()
    const textbox = screen.getByRole('textbox')

    await user.type(textbox, '   {Enter}')
    expect(mockSendChat).not.toHaveBeenCalled()

    await user.clear(textbox)
    await user.type(textbox, '  hello  {Enter}')
    expect(mockSendChat).toHaveBeenCalledExactlyOnceWith(
      'hello',
      undefined,
      undefined,
    )
    expect(textbox).toHaveValue('')
  })

  it('does not send on Enter while awaiting a response', async () => {
    const { user } = renderComponent({
      externalChatState: { ...defaultMockChatState, isAwaitingResponse: true },
    })

    await user.type(screen.getByRole('textbox'), 'hello{Enter}')

    expect(mockSendChat).not.toHaveBeenCalled()
    expect(screen.getByRole('textbox')).toHaveValue('hello')
  })
})

/** Holds every file upload in progress until `releaseUploads` is called */
function holdUploads() {
  const { promise: uploadsReleased, resolve: releaseUploads } =
    Promise.withResolvers<void>()
  server.use(
    // Returning nothing passes the request on to the default handler, which completes the upload
    http.post(`${repoOrigin}${FILE}/file/multipart`, async () => {
      await uploadsReleased
    }),
  )
  return { releaseUploads }
}

async function uploadInAddFilesDialog(
  user: ReturnType<typeof userEvent.setup>,
  fileName: string,
) {
  await user.click(screen.getByRole('button', { name: 'Add files' }))
  const dialog = await screen.findByRole('dialog', { name: 'Add files' })
  // The file input has no accessible name to query it by
  const fileInput =
    dialog.querySelector<HTMLInputElement>('input[type="file"]')!
  await user.upload(
    fileInput,
    new File(['contents'], fileName, { type: 'application/pdf' }),
  )
  return dialog
}

async function closeAddFilesDialog(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
) {
  await user.click(within(dialog).getByRole('button', { name: 'Done' }))
  // The dialog finishes its exit transition before the rest of the page is accessible again
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
}

describe('SynapseChat - Add files dialog', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseChatState.mockReturnValue(defaultMockChatState)
    mockAddFilesDialog.mockImplementation(ActualAddFilesDialog)
  })

  it('attaches an upload that finishes after the dialog is closed, and then enables Send', async () => {
    const { releaseUploads } = holdUploads()
    const { user } = renderComponent({ allowAttachments: true })
    await user.type(screen.getByRole('textbox'), 'hello')
    const sendButton = screen.getByRole('button', { name: 'Send message' })

    const dialog = await uploadInAddFilesDialog(user, 'report.pdf')
    await waitFor(() => expect(sendButton).toBeDisabled())
    await closeAddFilesDialog(user, dialog)
    releaseUploads()

    expect(
      await screen.findByRole('button', { name: 'Remove report.pdf' }),
    ).toBeInTheDocument()
    await waitFor(() => expect(sendButton).toBeEnabled())
  })

  it.each(['the Send button', 'a prompt'])(
    'does not list the uploads of a message sent with %s when the dialog opens again',
    async sentWith => {
      // Only the refreshed design sends a clicked prompt
      enableRefreshedDesign()
      const { user, queryClient } = renderComponent({
        allowAttachments: true,
        ...withPrompts(mockPrompts),
      })
      await waitForFeatureFlags(queryClient)

      const dialog = await uploadInAddFilesDialog(user, 'report.pdf')
      expect(
        await within(dialog).findByText('Uploaded 1 Item'),
      ).toBeInTheDocument()
      await closeAddFilesDialog(user, dialog)
      if (sentWith === 'a prompt') {
        await user.click(screen.getByRole('button', { name: mockPrompts[0] }))
      } else {
        await user.type(screen.getByRole('textbox'), 'hello')
        await user.click(screen.getByRole('button', { name: 'Send message' }))
      }
      expect(mockSendChat).toHaveBeenCalledTimes(1)
      await user.click(screen.getByRole('button', { name: 'Add files' }))

      const reopenedDialog = await screen.findByRole('dialog', {
        name: 'Add files',
      })
      expect(
        within(reopenedDialog).queryByText('Uploaded 1 Item'),
      ).not.toBeInTheDocument()
    },
  )

  it('opens the dialog from the ref with the given title, and with its own title from the Add files button', async () => {
    const chatRef = createRef<SynapseChatHandle>()
    const { user } = renderComponent({ allowAttachments: true, ref: chatRef })

    act(() =>
      chatRef.current!.openAddFilesDialog({ title: 'Send Files to Curie' }),
    )
    const dialog = await screen.findByRole('dialog', {
      name: 'Send Files to Curie',
    })
    await closeAddFilesDialog(user, dialog)
    await user.click(screen.getByRole('button', { name: 'Add files' }))

    expect(
      await screen.findByRole('dialog', { name: 'Add files' }),
    ).toBeInTheDocument()
  })

  it('attaches files dropped on fileDropTarget once they upload', async () => {
    renderComponent({ allowAttachments: true, fileDropTarget: document.body })
    const drag = createFileDragEventInit([
      new File(['contents'], 'report.pdf', { type: 'application/pdf' }),
    ])

    fireEvent.dragEnter(document.body, drag)
    fireEvent.drop(document.body, drag)

    expect(
      await screen.findByRole('button', { name: 'Remove report.pdf' }),
    ).toBeInTheDocument()
  })
})

describe('SynapseChat - creating the agent session', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseChatState.mockReturnValue(defaultMockChatState)
    mockAddFilesDialogUpload()
  })

  /**
   * Renders without a session and records the session requests this render makes. Requests from
   * other tests can still be in flight under load, so each render uses its own agent registration
   * ID and only requests with that ID are recorded. With `holdResponse`, each response waits for
   * `release`.
   */
  function renderWithoutSession(
    props?: Partial<SynapseChatProps>,
    { holdResponse = false } = {},
  ) {
    const agentRegistrationId = crypto.randomUUID()
    const { promise: released, resolve: release } =
      Promise.withResolvers<void>()
    if (!holdResponse) {
      release()
    }
    const sessionRequests: CreateAgentSessionRequest[] = []
    server.use(
      http.post(`${repoOrigin}${AGENT_SESSION}`, async ({ request }) => {
        const body = (await request.json()) as CreateAgentSessionRequest
        if (body.agentRegistrationId === agentRegistrationId) {
          sessionRequests.push(body)
        }
        await released
        return HttpResponse.json(mockAgentSession, { status: 201 })
      }),
    )
    const result = renderComponent({
      externalSession: undefined,
      agentRegistrationId,
      ...props,
    })
    return { sessionRequests, release, ...result }
  }

  async function sendMessage(
    user: ReturnType<typeof userEvent.setup>,
    message = 'hello',
  ) {
    await user.type(screen.getByRole('textbox'), message)
    await user.click(screen.getByRole('button', { name: 'Send message' }))
  }

  /** Waits long enough for a request that an effect started to reach its handler */
  async function waitForRequestsToArrive() {
    await act(() => new Promise(resolve => setTimeout(resolve, 50)))
  }

  it('does not create a session on mount, and the composer and prompts are usable', async () => {
    const { user, sessionRequests } = renderWithoutSession(
      withPrompts(mockPrompts),
    )

    await waitForRequestsToArrive()

    expect(sessionRequests).toHaveLength(0)
    await user.type(screen.getByRole('textbox'), 'hi')
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled()
    mockPrompts.forEach(prompt => {
      expect(screen.getByRole('button', { name: prompt })).not.toHaveAttribute(
        'aria-disabled',
      )
    })
  })

  it('creates the session when the first message is sent, then sends the message in it', async () => {
    const { user, sessionRequests, release } = renderWithoutSession(
      {},
      { holdResponse: true },
    )

    await sendMessage(user)
    await waitFor(() => expect(sessionRequests).toHaveLength(1))

    // The message stays in the composer, which can't send again, until it is sent
    expect(mockSendChat).not.toHaveBeenCalled()
    expect(screen.getByRole('textbox')).toHaveValue('hello')
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()

    release()

    await waitFor(() =>
      expect(mockSendChat).toHaveBeenCalledExactlyOnceWith(
        'hello',
        undefined,
        mockAgentSession.sessionId,
      ),
    )
    expect(screen.getByRole('textbox')).toHaveValue('')
    expect(sessionRequests).toHaveLength(1)
  })

  it('sends the first message even if the chat is closed while its session is being created, when the caller keeps the chat state', async () => {
    const { user, sessionRequests, release, unmount } = renderWithoutSession(
      {},
      { holdResponse: true },
    )

    await sendMessage(user)
    await waitFor(() => expect(sessionRequests).toHaveLength(1))
    unmount()
    release()

    await waitFor(() =>
      expect(mockSendChat).toHaveBeenCalledExactlyOnceWith(
        'hello',
        undefined,
        mockAgentSession.sessionId,
      ),
    )
  })

  it('does not send the first message if the chat is closed while its session is being created, when the chat state closes with it', async () => {
    const { user, sessionRequests, release, unmount } = renderWithoutSession(
      { externalChatState: undefined },
      { holdResponse: true },
    )

    await sendMessage(user)
    await waitFor(() => expect(sessionRequests).toHaveLength(1))
    unmount()
    release()

    await waitForRequestsToArrive()
    expect(mockSendChat).not.toHaveBeenCalled()
  })

  it('does not let attachments be removed while their message waits for its session', async () => {
    const { user, sessionRequests, release } = renderWithoutSession(
      { allowAttachments: true },
      { holdResponse: true },
    )
    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )
    expect(
      screen.getByRole('button', { name: 'Remove report.pdf' }),
    ).toBeInTheDocument()

    await sendMessage(user)
    await waitFor(() => expect(sessionRequests).toHaveLength(1))

    expect(
      screen.queryByRole('button', { name: 'Remove report.pdf' }),
    ).not.toBeInTheDocument()

    release()

    await waitFor(() => expect(mockSendChat).toHaveBeenCalledTimes(1))
    expect(mockSendChat.mock.calls[0][1]).toHaveLength(1)
    // The sent attachment leaves the composer
    expect(screen.queryByText('report.pdf')).not.toBeInTheDocument()
  })

  it('keeps edits made while the session is being created in the composer', async () => {
    const { user, sessionRequests, release } = renderWithoutSession(
      {},
      { holdResponse: true },
    )

    await sendMessage(user)
    await waitFor(() => expect(sessionRequests).toHaveLength(1))
    await user.type(screen.getByRole('textbox'), ' again')
    release()

    await waitFor(() =>
      expect(mockSendChat).toHaveBeenCalledExactlyOnceWith(
        'hello',
        undefined,
        mockAgentSession.sessionId,
      ),
    )
    expect(screen.getByRole('textbox')).toHaveValue('hello again')
  })

  it('disables the prompts and the access level menu while the session is being created, and enables them once it exists', async () => {
    const { user, sessionRequests, release } = renderWithoutSession(
      { ...withPrompts(mockPrompts), showAccessLevelMenu: true },
      { holdResponse: true },
    )
    const accessLevelMenu = screen.getByRole('button', {
      name: 'Access Level Menu',
    })
    expect(accessLevelMenu).toBeEnabled()

    await sendMessage(user)
    await waitFor(() => expect(sessionRequests).toHaveLength(1))

    expect(accessLevelMenu).toBeDisabled()
    mockPrompts.forEach(prompt => {
      expect(screen.getByRole('button', { name: prompt })).toHaveAttribute(
        'aria-disabled',
        'true',
      )
    })

    release()

    await waitFor(() => expect(accessLevelMenu).toBeEnabled())
    mockPrompts.forEach(prompt => {
      expect(screen.getByRole('button', { name: prompt })).not.toHaveAttribute(
        'aria-disabled',
      )
    })
  })

  it('creates the session with the access level chosen before it exists', async () => {
    const { user, sessionRequests } = renderWithoutSession({
      showAccessLevelMenu: true,
    })

    await user.click(screen.getByRole('button', { name: 'Access Level Menu' }))
    await user.click(
      screen.getByRole('menuitem', { name: 'Read Your Private Data' }),
    )
    await sendMessage(user)

    await waitFor(() => expect(sessionRequests).toHaveLength(1))
    expect(sessionRequests[0].agentAccessLevel).toBe(
      AgentAccessLevel.READ_YOUR_PRIVATE_DATA,
    )
  })

  it('sends the first message with its attachments once the session is created', async () => {
    const { user, sessionRequests, release } = renderWithoutSession(
      { allowAttachments: true },
      { holdResponse: true },
    )

    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )
    await sendMessage(user)
    await waitFor(() => expect(sessionRequests).toHaveLength(1))
    expect(mockSendChat).not.toHaveBeenCalled()

    release()

    await waitFor(() => expect(mockSendChat).toHaveBeenCalledTimes(1))
    const [message, attachments, sessionId] = mockSendChat.mock.calls[0]
    expect(message).toBe('hello')
    expect(sessionId).toBe(mockAgentSession.sessionId)
    expect(attachments).toHaveLength(1)
    expect(attachments[0].associateObjectId).toBe(attachments[0].fileHandleId)
    expect(attachments[0].associateObjectType).toBe(
      FileHandleAssociateType.FileEntity,
    )
  })

  it('keeps the message and its attachments and shows the error when the session cannot be created, so the user can retry', async () => {
    const { user } = renderWithoutSession({ allowAttachments: true })
    let failSessionCreation = true
    server.use(
      http.post(`${repoOrigin}${AGENT_SESSION}`, () =>
        failSessionCreation
          ? HttpResponse.json(
              { reason: 'The agent is unavailable' },
              { status: 500 },
            )
          : HttpResponse.json(mockAgentSession, { status: 201 }),
      ),
    )

    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )
    await sendMessage(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The agent is unavailable',
    )
    expect(screen.getByRole('textbox')).toHaveValue('hello')
    expect(screen.getByText('report.pdf')).toBeInTheDocument()
    expect(mockSendChat).not.toHaveBeenCalled()

    failSessionCreation = false
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    await waitFor(() => expect(mockSendChat).toHaveBeenCalledTimes(1))
    const [message, attachments, sessionId] = mockSendChat.mock.calls[0]
    expect(message).toBe('hello')
    expect(attachments).toHaveLength(1)
    expect(sessionId).toBe(mockAgentSession.sessionId)
    expect(screen.getByRole('textbox')).toHaveValue('')
    expect(screen.queryByText('report.pdf')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  // A parent that re-renders while the session is being created, with a new session context each
  // time, must not start another session
  it('creates one session on mount for an initial message, however often it re-renders', async () => {
    const { sessionRequests, release, rerender } = renderWithoutSession(
      { initialMessage: 'Start here' },
      { holdResponse: true },
    )
    await waitFor(() => expect(sessionRequests).toHaveLength(1))

    rerender({ sessionContext: { ...mockGridAgentSessionContext } })
    rerender({ sessionContext: { ...mockGridAgentSessionContext } })
    release()

    await waitFor(() =>
      expect(mockSendChat).toHaveBeenCalledExactlyOnceWith(
        'Start here',
        undefined,
        mockAgentSession.sessionId,
      ),
    )
    await waitForRequestsToArrive()
    expect(sessionRequests).toHaveLength(1)
  })

  it('sends an initial message in an existing session without creating another', async () => {
    const { sessionRequests } = renderWithoutSession({
      initialMessage: 'Start here',
      externalSession: mockAgentSession,
    })

    await waitFor(() => expect(mockSendChat).toHaveBeenCalledTimes(1))
    expect(mockSendChat.mock.calls[0][0]).toBe('Start here')
    await waitForRequestsToArrive()
    expect(sessionRequests).toHaveLength(0)
  })

  // An initial message can be one the user sent before logging in, so it must not be lost
  it('puts an initial message in the composer when its session cannot be created, so the user can retry', async () => {
    const { user } = renderWithoutSession({ initialMessage: 'Start here' })
    let failSessionCreation = true
    server.use(
      http.post(`${repoOrigin}${AGENT_SESSION}`, () =>
        failSessionCreation
          ? HttpResponse.json(
              { reason: 'The agent is unavailable' },
              { status: 500 },
            )
          : HttpResponse.json(mockAgentSession, { status: 201 }),
      ),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The agent is unavailable',
    )
    expect(screen.getByRole('textbox')).toHaveValue('Start here')
    expect(mockSendChat).not.toHaveBeenCalled()

    failSessionCreation = false
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    await waitFor(() =>
      expect(mockSendChat).toHaveBeenCalledExactlyOnceWith(
        'Start here',
        undefined,
        mockAgentSession.sessionId,
      ),
    )
    expect(screen.getByRole('textbox')).toHaveValue('')
  })

  it('updates the session when the access level changes after it exists', async () => {
    const updates: { agentAccessLevel?: string }[] = []
    server.use(
      http.put(
        `${repoOrigin}${UPDATE_AGENT_SESSION(mockAgentSession.sessionId)}`,
        async ({ request }) => {
          updates.push((await request.json()) as { agentAccessLevel?: string })
          return HttpResponse.json(mockAgentSession, { status: 200 })
        },
      ),
    )
    const { user } = renderComponent({ showAccessLevelMenu: true })

    await user.click(screen.getByRole('button', { name: 'Access Level Menu' }))
    await user.click(
      screen.getByRole('menuitem', { name: 'Read Your Private Data' }),
    )

    await waitFor(() => expect(updates).toHaveLength(1))
    expect(updates[0].agentAccessLevel).toBe(
      AgentAccessLevel.READ_YOUR_PRIVATE_DATA,
    )
  })
})

/** Finds what each empty state slot shows, so a new slot fails to compile until it is listed */
const EMPTY_STATE_SLOT_QUERIES: Record<
  keyof ChatEmptyState,
  () => HTMLElement[]
> = {
  avatar: () => screen.queryAllByText(MOCK_AVATAR_TEXT),
  greeting: () => screen.queryAllByText(mockEmptyState.greeting),
  orientationText: () => screen.queryAllByText(mockEmptyState.orientationText),
  showUploadWidget: () =>
    screen.queryAllByRole('button', { name: isUploadCardName }),
  suggestedPrompts: () =>
    mockPrompts.flatMap(prompt =>
      screen.queryAllByRole('button', { name: prompt }),
    ),
}
const EMPTY_STATE_SLOTS = Object.keys(
  EMPTY_STATE_SLOT_QUERIES,
) as (keyof ChatEmptyState)[]

describe('SynapseChat - empty state', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseChatState.mockReturnValue(defaultMockChatState)
    mockAddFilesDialogUpload()
  })

  it('shows every slot with the default attachment limits in an empty conversation', () => {
    renderComponent({ allowAttachments: true, emptyState: mockEmptyState })

    EMPTY_STATE_SLOTS.forEach(slot => {
      expect(EMPTY_STATE_SLOT_QUERIES[slot]()).not.toHaveLength(0)
    })
    const uploadWidget = screen.getByRole('button', { name: isUploadCardName })
    expect(uploadWidget).toHaveTextContent(
      '20 files maximum, up to 100 MB per file',
    )
    expect(uploadWidget).toHaveTextContent(
      'Allowed file types: pdf, json, txt, csv, tsv',
    )
  })

  it.each(EMPTY_STATE_SLOTS)(
    'shows the other slots, but not %s, when it is not set',
    unsetSlot => {
      renderComponent({
        allowAttachments: true,
        emptyState: { ...mockEmptyState, [unsetSlot]: undefined },
      })

      EMPTY_STATE_SLOTS.forEach(slot => {
        if (slot === unsetSlot) {
          expect(EMPTY_STATE_SLOT_QUERIES[slot]()).toHaveLength(0)
        } else {
          expect(EMPTY_STATE_SLOT_QUERIES[slot]()).not.toHaveLength(0)
        }
      })
    },
  )

  it('shows no slots without an empty state', () => {
    renderComponent({ allowAttachments: true })

    EMPTY_STATE_SLOTS.forEach(slot => {
      expect(EMPTY_STATE_SLOT_QUERIES[slot]()).toHaveLength(0)
    })
  })

  it('omits the upload widget when attachments are not allowed', () => {
    renderComponent({ emptyState: mockEmptyState })

    expect(screen.getByText(mockEmptyState.greeting)).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: isUploadCardName }),
    ).not.toBeInTheDocument()
  })

  it('keeps the upload widget while more files can be attached, and hides it at the limit', async () => {
    const { user } = renderComponent({
      allowAttachments: true,
      attachmentPolicy: {
        ...DEFAULT_CHAT_ATTACHMENT_POLICY,
        maxAttachments: 2,
      },
      emptyState: mockEmptyState,
    })

    await user.click(screen.getByRole('button', { name: isUploadCardName }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )
    expect(
      screen.getByRole('button', { name: isUploadCardName }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )
    expect(
      screen.queryByRole('button', { name: isUploadCardName }),
    ).not.toBeInTheDocument()
    expect(screen.getByText(mockEmptyState.greeting)).toBeInTheDocument()
  })

  it('hides the empty state once the conversation has started', () => {
    renderComponent({
      allowAttachments: true,
      emptyState: mockEmptyState,
      externalChatState: {
        ...defaultMockChatState,
        interactions: [{ id: '0', userMessage: 'hi' }],
      },
    })

    EMPTY_STATE_SLOTS.forEach(slot => {
      expect(EMPTY_STATE_SLOT_QUERIES[slot]()).toHaveLength(0)
    })
  })

  it('lists the limits of the chat’s attachment policy on the upload widget, and gives the policy to the Add files dialog', () => {
    const attachmentPolicy: ChatAttachmentPolicy = {
      maxAttachments: 3,
      maxFileSizeBytes: 10 * 1024 * 1024,
      acceptedContentTypes: ['application/pdf', 'application/json'],
      listedContentTypes: ['application/pdf'],
    }
    renderComponent({
      allowAttachments: true,
      attachmentPolicy,
      emptyState: mockEmptyState,
    })

    const uploadWidget = screen.getByRole('button', { name: isUploadCardName })
    expect(uploadWidget).toHaveTextContent(
      '3 files maximum, up to 10 MB per file',
    )
    expect(uploadWidget).toHaveTextContent('Allowed file types: pdf')
    expect(mockAddFilesDialog.mock.lastCall?.[0]).toMatchObject({
      attachmentPolicy,
    })
  })
})

describe('SynapseChat - curie variant greeting', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseChatState.mockReturnValue(defaultMockChatState)
  })

  it.each([false, true])(
    'shows the Curie greeting without an empty state, when GRID_AGENT_SIDEBAR is %s',
    async isRefreshedDesign => {
      if (isRefreshedDesign) {
        enableRefreshedDesign()
      }
      const { queryClient } = renderComponent({ variant: 'curie' })
      await waitForFeatureFlags(queryClient)

      expect(screen.getByText(CURIE_GREETING)).toBeInTheDocument()
    },
  )

  it.each([false, true])(
    'replaces the Curie greeting with the caller’s empty state, when GRID_AGENT_SIDEBAR is %s',
    async isRefreshedDesign => {
      if (isRefreshedDesign) {
        enableRefreshedDesign()
      }
      const { queryClient } = renderComponent({
        variant: 'curie',
        emptyState: mockEmptyState,
      })
      await waitForFeatureFlags(queryClient)

      expect(screen.getByText(mockEmptyState.greeting)).toBeInTheDocument()
      expect(screen.queryByText(CURIE_GREETING)).not.toBeInTheDocument()
    },
  )

  it('hides the Curie greeting once the conversation has started', async () => {
    enableRefreshedDesign()
    const { queryClient } = renderComponent({
      variant: 'curie',
      externalChatState: {
        ...defaultMockChatState,
        interactions: [{ id: '0', userMessage: 'hi' }],
      },
    })
    await waitForFeatureFlags(queryClient)

    expect(screen.queryByText(CURIE_GREETING)).not.toBeInTheDocument()
  })
})

async function waitForFeatureFlags(queryClient: QueryClient) {
  await waitFor(() =>
    expect(
      queryClient.getQueryState(
        MOCK_CONTEXT_VALUE.keyFactory.getFeatureFlagQueryKey(),
      )?.status,
    ).toBe('success'),
  )
}

describe('SynapseChat - refreshed design', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseChatState.mockReturnValue(defaultMockChatState)
    mockAddFilesDialogUpload()
  })

  /** Waits for the feature flags to turn on the refreshed design */
  async function findRefreshedSendIcon() {
    return within(
      screen.getByRole('button', { name: 'Send message' }),
    ).findByTestId('SendOutlinedIcon')
  }

  async function attachReport(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )
  }

  it('stacks the prompts as pills and uses upload and send icons while GRID_AGENT_SIDEBAR is on', async () => {
    enableRefreshedDesign()
    renderComponent({ allowAttachments: true, ...withPrompts(mockPrompts) })

    expect(await findRefreshedSendIcon()).toBeInTheDocument()
    expect(
      within(screen.getByRole('button', { name: 'Add files' })).getByTestId(
        'FileUploadOutlinedIcon',
      ),
    ).toBeInTheDocument()
    mockPrompts.forEach(prompt => {
      expect(
        within(screen.getByRole('button', { name: prompt })).getByTestId(
          'ChevronRightIcon',
        ),
      ).toBeInTheDocument()
    })
  })

  it('sends a clicked prompt as the user’s message, with the composer’s attachments, while GRID_AGENT_SIDEBAR is on', async () => {
    enableRefreshedDesign()
    const { user } = renderComponent({
      allowAttachments: true,
      ...withPrompts(mockPrompts),
    })
    await findRefreshedSendIcon()
    await attachReport(user)
    await user.type(screen.getByRole('textbox'), 'a draft')

    await user.click(screen.getByRole('button', { name: mockPrompts[1] }))

    expect(mockSendChat).toHaveBeenCalledExactlyOnceWith(
      mockPrompts[1],
      [expect.objectContaining({ associateObjectType: 'FileEntity' })],
      undefined,
    )
    // The prompt took the attachments with it, and leaves the draft for the next message
    expect(screen.queryByText('report.pdf')).not.toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveValue('a draft')
  })

  it('disables the prompts while an attachment is uploading, while GRID_AGENT_SIDEBAR is on', async () => {
    enableRefreshedDesign()
    const { user } = renderComponent({
      allowAttachments: true,
      ...withPrompts(mockPrompts),
    })
    await findRefreshedSendIcon()

    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate upload started' }),
    )

    mockPrompts.forEach(prompt => {
      expect(screen.getByRole('button', { name: prompt })).toHaveAttribute(
        'aria-disabled',
        'true',
      )
    })
  })

  it('keeps the original chips and icons while GRID_AGENT_SIDEBAR is off', async () => {
    const { queryClient } = renderComponent({
      allowAttachments: true,
      ...withPrompts(mockPrompts),
    })
    await waitForFeatureFlags(queryClient)

    expect(
      within(screen.getByRole('button', { name: 'Send message' })).getByTestId(
        'ArrowUpwardIcon',
      ),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('button', { name: 'Add files' })).getByTestId(
        'AddIcon',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('ChevronRightIcon')).not.toBeInTheDocument()
  })
})

describe('SynapseChat - inputPlaceholder', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseChatState.mockReturnValue(defaultMockChatState)
  })

  it('shows inputPlaceholder in the message input', () => {
    renderComponent({ chatbotName: 'Helper', inputPlaceholder: 'Ask me' })

    expect(screen.getByPlaceholderText('Ask me')).toBeInTheDocument()
    expect(
      screen.queryByPlaceholderText('Message Helper'),
    ).not.toBeInTheDocument()
  })

  it('names the chatbot in the placeholder by default', () => {
    renderComponent({ chatbotName: 'Helper' })

    expect(screen.getByPlaceholderText('Message Helper')).toBeInTheDocument()
  })
})

describe('SynapseChat - anonymous session creation', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseChatState.mockReturnValue(defaultMockChatState)
  })

  /** Renders without a session and sends a first message, which creates the session */
  async function renderAndSendFirstMessage(
    isAuthenticated: boolean,
    props?: Partial<SynapseChatProps>,
  ) {
    const user = userEvent.setup()
    render(
      <SynapseChat {...defaultProps} externalSession={undefined} {...props} />,
      {
        wrapper: createWrapper({ isAuthenticated }),
      },
    )
    await user.type(screen.getByRole('textbox'), FIRST_MESSAGE)
    await user.click(screen.getByRole('button', { name: 'Send message' }))
  }

  const FIRST_MESSAGE = 'Which datasets mention ALS?'
  const unauthorizedReason = 'This agent is not available to anonymous users.'

  function mockSessionCreationFailure(status: number, reason: string) {
    server.use(
      http.post(`${repoOrigin}${AGENT_SESSION}`, () =>
        HttpResponse.json({ reason }, { status }),
      ),
    )
  }

  it('invokes onSessionCreationUnauthenticated with the unsent message when an anonymous session is rejected', async () => {
    const onSessionCreationUnauthenticated = vi.fn()
    mockSessionCreationFailure(403, unauthorizedReason)

    await renderAndSendFirstMessage(false, { onSessionCreationUnauthenticated })

    await waitFor(() =>
      expect(onSessionCreationUnauthenticated).toHaveBeenCalledExactlyOnceWith(
        FIRST_MESSAGE,
      ),
    )
  })

  it('does not invoke the callback for authenticated users', async () => {
    const onSessionCreationUnauthenticated = vi.fn()
    mockSessionCreationFailure(403, unauthorizedReason)

    await renderAndSendFirstMessage(true, { onSessionCreationUnauthenticated })

    // The inline error is shown once session creation has failed
    await screen.findByRole('alert')
    expect(onSessionCreationUnauthenticated).not.toHaveBeenCalled()
  })

  it('does not invoke the callback for non-authorization errors', async () => {
    const onSessionCreationUnauthenticated = vi.fn()
    mockSessionCreationFailure(400, 'boom')

    await renderAndSendFirstMessage(false, { onSessionCreationUnauthenticated })

    // The inline error is shown once session creation has failed
    await screen.findByRole('alert')
    expect(onSessionCreationUnauthenticated).not.toHaveBeenCalled()
  })

  it('suppresses the inline error when deferring an anonymous user to login', async () => {
    const onSessionCreationUnauthenticated = vi.fn()
    mockSessionCreationFailure(403, unauthorizedReason)

    await renderAndSendFirstMessage(false, { onSessionCreationUnauthenticated })

    await waitFor(() =>
      expect(onSessionCreationUnauthenticated).toHaveBeenCalledTimes(1),
    )
    // Flush the remaining state updates from the failed mutation before asserting absence
    await act(async () => {})

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the inline error when there is no login fallback', async () => {
    mockSessionCreationFailure(403, unauthorizedReason)

    await renderAndSendFirstMessage(false)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      unauthorizedReason,
    )
  })
})

describe('SynapseChat - scrollContainer', () => {
  const scrollIntoViewMock = vi.fn()
  const scrollToMock = vi.fn()

  // The newest message, still waiting for its response, is scrolled into view when it mounts
  const pendingChatState = {
    ...defaultMockChatState,
    interactions: [{ id: '0', userMessage: 'hi' }],
    isAwaitingResponse: true,
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseChatState.mockReturnValue(defaultMockChatState)
    window.HTMLElement.prototype.scrollIntoView = scrollIntoViewMock
    window.HTMLElement.prototype.scrollTo = scrollToMock
  })

  it('scrolls only the message list to a new message with the messageList container', () => {
    renderComponent({
      scrollContainer: 'messageList',
      externalChatState: pendingChatState,
    })

    expect(scrollToMock).toHaveBeenCalledOnce()
    expect(scrollIntoViewMock).not.toHaveBeenCalled()
  })

  it('scrolls a new message into view with the browser by default', () => {
    renderComponent({ externalChatState: pendingChatState })

    expect(scrollIntoViewMock).toHaveBeenCalledExactlyOnceWith({
      behavior: 'smooth',
      block: 'start',
    })
    expect(scrollToMock).not.toHaveBeenCalled()
  })
})
