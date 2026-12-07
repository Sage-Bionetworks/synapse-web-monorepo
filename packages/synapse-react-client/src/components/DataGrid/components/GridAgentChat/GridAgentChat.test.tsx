import { mockAgentSession } from '@/mocks/chat/mockChat'
import { getChatbotHandlers } from '@/mocks/msw/handlers/chatHandlers'
import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { AGENT_SESSION } from '@/utils/APIConstants'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  CURIE_INPUT_PLACEHOLDER,
  CURIE_ORIENTATION_TEXT,
  CURIE_SUGGESTED_PROMPTS,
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
})
