import { ChatState, useChatState } from '@/components/SynapseChat/useChatState'
import {
  useCreateAgentSession,
  useUpdateAgentSession,
} from '@/synapse-queries/chat/useChat'
import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { SynapseClientError, useSynapseContext } from '@/utils'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { FileUploadHandle } from '@/components/file/upload/BasicFileHandleUpload'
import { Alert, Box, List, ListItem, Typography } from '@mui/material'
import {
  AgentSession,
  FileHandleAssociateType,
  GridAgentSessionContext,
} from '@sage-bionetworks/synapse-client'
import { AgentAccessLevel } from '@sage-bionetworks/synapse-types'
import { useIsMounted } from '@react-hookz/web'
import {
  Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { SkeletonParagraph } from '../Skeleton'
import { displayToast } from '../ToastMessage'
import AccessLevelMenu from './AccessLevelMenu'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from './utils/constants'
import {
  ChatAttachment,
  ChatAttachmentPolicy,
  ChatEmptyState,
} from './utils/types'
import {
  AddFilesDialog,
  AddFilesDialogProps,
} from './components/AddFilesDialog/AddFilesDialog'
import { ChatFileDropZone } from './components/ChatFileDropZone/ChatFileDropZone'
import { ChatInputArea } from './components/ChatInputArea/ChatInputArea'
import {
  ChatWelcome,
  hasChatWelcomeContent,
} from './components/ChatWelcome/ChatWelcome'
import { SuggestedPrompts } from './components/SuggestedPrompts/SuggestedPrompts'
import SynapseChatMessage from './SynapseChatMessage'
import SmartToyTwoTone from '@mui/icons-material/SmartToyTwoTone'
import { UserCard } from '../UserCard/UserCard'
import {
  ChatScrollBlock,
  scrollMessageIntoListView,
  scrollMessageIntoPageView,
} from './utils/scrollChatMessage'
import { useApplicationSessionContext } from '@/utils/AppUtils'
import { ReactComponent as CurieAvatar } from '@/assets/illustrations/curie_avatar.svg'
import { ReactComponent as CurieAvatarHead } from '@/assets/illustrations/curie_avatar_head.svg'

export const CURIE_GREETING = 'Hi! How can I help you today?'

/** Curie's avatar at the size the empty state shows it */
export const CURIE_EMPTY_STATE_AVATAR = (
  <CurieAvatar width={88} height="auto" aria-hidden />
)

/** The empty state of the `curie` variant, when the caller sets none */
export const CURIE_VARIANT_EMPTY_STATE: ChatEmptyState = {
  avatar: CURIE_EMPTY_STATE_AVATAR,
  greeting: CURIE_GREETING,
}

const CURIE_ACCESS_LEVEL_SUFFIX: Record<AgentAccessLevel, string> = {
  [AgentAccessLevel.PUBLICLY_ACCESSIBLE]: ' and can only read public data.',
  [AgentAccessLevel.READ_YOUR_PRIVATE_DATA]:
    ' and can read your public and private data in Synapse on your behalf.',
  [AgentAccessLevel.WRITE_YOUR_PRIVATE_DATA]:
    ' and can read and write your public and private data in Synapse on your behalf.',
}

const DEFAULT_AVATAR = (
  <Box
    sx={{
      p: '3px',
      borderRadius: '50%',
      borderStyle: 'solid',
      borderWidth: '1px',
      borderColor: 'grey.300',
      mt: '10px',
      height: '31px',
    }}
  >
    <SmartToyTwoTone sx={{ color: 'secondary.main' }} />
  </Box>
)

const CURIE_AVATAR = (
  <Box
    sx={{
      mt: '10px',
      height: '30px',
      width: '30px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <CurieAvatarHead />
  </Box>
)

export type SynapseChatProps = {
  /**
   * A message sent as soon as the chat mounts, which creates the agent session right away. Without
   * one, the session is created when the user sends their first message.
   */
  initialMessage?: string
  agentRegistrationId?: string // if provided, use this agent
  chatbotName?: string // optional name of this chatbot agent
  variant?: 'default' | 'curie'
  hideTitle?: boolean
  textboxPositionOffset?: string // when embedded in a form, the textbox (form) stuck to the bottom may need to be offset due to container padding (dialog content for example!)
  /**
   * What scrolls to bring a new message into view. `messageList` scrolls only the chat's message
   * list, so the page around a chat with a bounded height, such as one docked in a sidebar, stays
   * still. `page` scrolls every scrolling ancestor, for a chat that grows with its conversation.
   * @default 'page'
   */
  scrollContainer?: 'page' | 'messageList'
  /* optional session context for the agent session */
  sessionContext?: GridAgentSessionContext
  /* The current session, if state is lifted out of this component */
  externalSession?: AgentSession
  /* A callback invoked to bootstrap the current session, if state is to be lifted out of this component */
  setExternalSession?: (s: AgentSession | undefined) => void
  /* The current chat history, if state is lifted out of this component */
  externalChatState?: ChatState
  // default access level for the agent session.
  defaultAgentAccessLevel?: AgentAccessLevel
  // Whether to show the access level menu for the agent session.
  showAccessLevelMenu?: boolean
  /**
   * Optional callback invoked once when a chat response is received from the server.
   * Use this for side effects such as navigation based on the response content.
   * Called in the mutation onSuccess handler so it runs exactly once per response.
   */
  onChatResponse?: (responseText: string) => void
  /**
   * What the chat shows before the first message is sent. The `curie` variant shows a greeting by
   * default.
   */
  emptyState?: ChatEmptyState
  /** Optional custom avatar for the chatbot agent */
  agentAvatar?: React.ReactNode
  /**
   * Whether to allow the user to attach local files to their chat message.
   * @default false
   */
  allowAttachments?: boolean
  /**
   * The limits on the files the user can attach, when `allowAttachments` is on. Defaults to the
   * backend's limits.
   */
  attachmentPolicy?: ChatAttachmentPolicy
  /**
   * While set and `allowAttachments` is on, files dragged anywhere over the page cover the chat with
   * a drop zone, and files dropped on this element are attached to the message. While unset or
   * null, dragging files over the page does nothing.
   */
  fileDropTarget?: HTMLElement | null
  /**
   * Invoked when creating the agent session fails because the current (anonymous) user is not
   * authorized to start a session with this agent. Callers should use this to prompt the user to
   * log in, and can keep `unsentMessage` to send once they have. When omitted, the session creation
   * error is shown inline instead.
   */
  onSessionCreationUnauthenticated?: (unsentMessage: string) => void
  /** Placeholder for the message input. Defaults to a prompt naming the chatbot. */
  inputPlaceholder?: string
  ref?: Ref<SynapseChatHandle>
}

/** How the Add files dialog looks when it opens from outside the chat */
export type AddFilesDialogOptions = Pick<AddFilesDialogProps, 'title'>

export type SynapseChatHandle = {
  /**
   * Opens the composer's Add files dialog, attaching uploaded files to the next message. Does
   * nothing unless `allowAttachments` is on.
   */
  openAddFilesDialog: (options?: AddFilesDialogOptions) => void
}

type OutgoingMessage = {
  message: string
  attachments: ChatAttachment[]
}

/**
 * Whether creating a session failed because an anonymous user may not chat with this agent. A
 * registration that the ACT has not opened to anonymous chat rejects them with a 401 or 403.
 */
function isAnonymousUserTurnedAway(
  error: SynapseClientError,
  isAuthenticated: boolean,
) {
  return !isAuthenticated && (error.status === 401 || error.status === 403)
}

export function SynapseChat({
  initialMessage,
  agentRegistrationId,
  chatbotName = 'SynapseChat',
  variant = 'default',
  agentAvatar,
  hideTitle = false,
  textboxPositionOffset = '0px',
  scrollContainer = 'page',
  sessionContext,
  externalSession,
  setExternalSession,
  externalChatState,
  showAccessLevelMenu = true,
  onChatResponse,
  emptyState,
  allowAttachments = false,
  attachmentPolicy = DEFAULT_CHAT_ATTACHMENT_POLICY,
  fileDropTarget = null,
  onSessionCreationUnauthenticated,
  inputPlaceholder,
  ref,
}: SynapseChatProps) {
  const { isAuthenticated } = useSynapseContext()
  const { userId } = useApplicationSessionContext()
  // The refreshed design of the empty state, prompts and composer ships with the grid's AI
  // Assistant sidebar, and applies to every chat
  const refreshedDesign = useGetFeatureFlag(FeatureFlagEnum.GRID_AGENT_SIDEBAR)

  const baseDisclaimerText = chatbotName + ' can make mistakes'

  const resolvedAgentAvatar =
    agentAvatar ?? (variant === 'curie' ? CURIE_AVATAR : DEFAULT_AVATAR)

  const userAvatar = (
    <UserCard ownerId={userId} size="AVATAR" avatarSize="MEDIUM" />
  )
  const [localAgentSession, setLocalAgentSession] = useState<AgentSession>()
  const agentSession = externalSession ?? localAgentSession
  const setAgentSession = setExternalSession ?? setLocalAgentSession

  const {
    mutateAsync: createAgentSession,
    isPending: isCreatingAgentSession,
    error: createAgentSessionError,
  } = useCreateAgentSession({
    onSuccess: newAgentSession => setAgentSession(newAgentSession),
  })

  const { mutate: updateAgentSession } = useUpdateAgentSession({
    onSuccess: updatedAgentSession => setAgentSession(updatedAgentSession),
    onError: err =>
      displayToast(
        `Unable to update the agent session: ${err.message}`,
        'danger',
      ),
  })
  const [agentAccessLevel, setAgentAccessLevel] = useState<AgentAccessLevel>(
    sessionContext
      ? AgentAccessLevel.WRITE_YOUR_PRIVATE_DATA
      : AgentAccessLevel.PUBLICLY_ACCESSIBLE,
  )

  const internalChatState = useChatState(agentSession, onChatResponse)
  const chatState = externalChatState ?? internalChatState
  const { interactions, isAwaitingResponse, sendChat } = chatState

  const isConversationEmpty = interactions.length === 0
  // Without the refreshed design, the curie variant keeps its original greeting beside its avatar
  const resolvedEmptyState =
    emptyState ??
    (refreshedDesign && variant === 'curie'
      ? CURIE_VARIANT_EMPTY_STATE
      : undefined)
  const showLegacyCurieGreeting =
    isConversationEmpty && !resolvedEmptyState && variant === 'curie'

  const curieAccessLevelSuffix =
    variant === 'curie' ? CURIE_ACCESS_LEVEL_SUFFIX[agentAccessLevel] : ''
  const disclaimerText = baseDisclaimerText + curieAccessLevelSuffix

  const messageListRef = useRef<HTMLDivElement>(null)
  const scrollToMessageElement = useCallback(
    (element: HTMLElement, block: ChatScrollBlock) => {
      if (scrollContainer === 'messageList' && messageListRef.current) {
        scrollMessageIntoListView(element, messageListRef.current, block)
      } else {
        scrollMessageIntoPageView(element, block)
      }
    },
    [scrollContainer],
  )

  // Only interactions added after this component instance mounted should play the entry
  // animation. Callers may lift state so history survives a `Dialog` closing, but the
  // `Dialog` unmounts its children, so every reopen would otherwise re-animate the whole
  // conversation.
  const presentAtMountRef = useRef<Set<string> | undefined>(undefined)
  if (presentAtMountRef.current === undefined) {
    presentAtMountRef.current = new Set(interactions.map(i => i.id))
  }
  const presentAtMount = presentAtMountRef.current

  // The composer's text and attachments, which are cleared only once the message is sent
  const [userChatTextfieldValue, setUserChatTextfieldValue] = useState('')
  const [composerAttachments, setComposerAttachments] = useState<
    ChatAttachment[]
  >([])
  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false)
  const [isAddFilesDialogOpen, setIsAddFilesDialogOpen] = useState(false)
  const [addFilesDialogOptions, setAddFilesDialogOptions] =
    useState<AddFilesDialogOptions>({})
  // Each message gets a new Add files dialog, so it lists only that message's uploads
  const [addFilesDialogKey, setAddFilesDialogKey] = useState(0)
  const uploaderRef = useRef<FileUploadHandle>(null)

  const openAddFilesDialog = (options: AddFilesDialogOptions = {}) => {
    setAddFilesDialogOptions(options)
    setIsAddFilesDialogOpen(true)
  }
  useImperativeHandle(ref, () => ({ openAddFilesDialog }))

  const isBusy = isCreatingAgentSession || isAwaitingResponse
  const canSend = !isBusy && !isUploadingAttachments

  const canAttachMoreFiles =
    allowAttachments &&
    composerAttachments.length < attachmentPolicy.maxAttachments
  const welcomeProps = {
    avatar: resolvedEmptyState?.avatar,
    greeting: resolvedEmptyState?.greeting,
    orientationText: resolvedEmptyState?.orientationText,
    onUploadClick:
      resolvedEmptyState?.showUploadWidget && canAttachMoreFiles
        ? () => openAddFilesDialog()
        : undefined,
  }
  const showWelcome = isConversationEmpty && hasChatWelcomeContent(welcomeProps)
  const suggestedPrompts = isConversationEmpty
    ? (resolvedEmptyState?.suggestedPrompts ?? [])
    : []

  // A copy of the attachments sent with the last interaction, so it can still show rich
  // (name/type) chips after the composer's attachments are cleared. This is passed to
  // the last interaction for its entire lifetime -- sent, then processing, then completed -- as a
  // fallback filename source, since the request body (FileHandleAssociation) never carries a
  // filename and the server-resolved filename (attachmentStatuses) only arrives once the job
  // completes. It's simply overwritten on the next send.
  const [lastSentAttachments, setLastSentAttachments] = useState<
    ChatAttachment[]
  >([])

  // Restore chat session history, if exists.
  // TODO: currently only a single page is restored.  Add support for multiple pages (and detect the user scrolling up to restore the next page of results older)
  // const {
  //   data: sessionHistoryInfiniteData,
  // } = //, hasNextPage: hasMoreSessionHistory, fetchNextPage: fetchNextSessionHistoryPage, isLoading: isSessionHistoryLoading } =
  //   useGetAgentChatSessionHistoryInfinite(
  //     {
  //       sessionId: agentSession?.sessionId,
  //     },
  //     {
  //       enabled: !!agentSession,
  //     },
  //   )

  // const sessionHistory = useMemo(
  //   () =>
  //     sessionHistoryInfiniteData?.pages
  //       .flatMap(page => page.page)
  //       /* Note: session history is ordered from most recent to least recent in each page, so reverse the order when restoring the chat interface */
  //       .reverse() ?? [],
  //   [sessionHistoryInfiniteData],
  // )

  const sendMessage = useCallback(
    ({ message, attachments }: OutgoingMessage, sessionId?: string) => {
      sendChat(
        message,
        attachments.length
          ? attachments.map(attachment => ({
              fileHandleId: attachment.fileHandleId,
              // The backend short-circuits the FileHandleAssociation auth check for a user's own
              // uploaded file handle, so associateObjectId/associateObjectType are not totally
              // accurate here. FileHandleAssociateType has no dedicated value for "the uploader's
              // own bare file handle", so this stubs associateObjectId to the fileHandleId itself
              // and the FileEntity associate type, which supports the short-circuit path.
              associateObjectId: attachment.fileHandleId,
              associateObjectType: FileHandleAssociateType.FileEntity,
            }))
          : undefined,
        sessionId,
      )
      setLastSentAttachments(attachments)
    },
    [sendChat],
  )

  // The caller prompts an anonymous user who was turned away to log in, instead of an error showing
  const isDeferredToLogin = useCallback(
    (error: unknown) =>
      !!onSessionCreationUnauthenticated &&
      error instanceof SynapseClientError &&
      isAnonymousUserTurnedAway(error, isAuthenticated),
    [onSessionCreationUnauthenticated, isAuthenticated],
  )

  // Clears a sent message from the composer, keeping anything edited while its session was created
  const clearSentMessage = useCallback(
    ({ message, attachments }: OutgoingMessage) => {
      setUserChatTextfieldValue(current =>
        current.trim() === message ? '' : current,
      )
      setComposerAttachments(current =>
        current === attachments ? [] : current,
      )
    },
    [],
  )

  const isMounted = useIsMounted()
  const startSessionAndSend = useCallback(
    async (outgoing: OutgoingMessage) => {
      let newAgentSession: AgentSession
      try {
        newAgentSession = await createAgentSession({
          agentAccessLevel,
          agentRegistrationId,
          sessionContext,
        })
      } catch (error) {
        if (isDeferredToLogin(error)) {
          onSessionCreationUnauthenticated?.(outgoing.message)
        }
        return
      }
      // Unlike a `mutate` callback, this still runs after the chat closes. A caller that keeps the
      // chat state across close and reopen (GridAgentChat) still gets the message; a chat whose
      // state closed with it has nowhere to show the message or its response, so it isn't sent.
      if (!isMounted() && !externalChatState) {
        return
      }
      // The new session reaches `agentSession` only on the next render, so its ID is passed directly
      sendMessage(outgoing, newAgentSession.sessionId)
      clearSentMessage(outgoing)
    },
    [
      createAgentSession,
      agentAccessLevel,
      agentRegistrationId,
      sessionContext,
      isDeferredToLogin,
      onSessionCreationUnauthenticated,
      isMounted,
      externalChatState,
      sendMessage,
      clearSentMessage,
    ],
  )

  // The initial message is sent once per mount, so it starts at most one session however often
  // this effect's dependencies change while that session is being created
  const initialMessageSentRef = useRef(false)
  useEffect(() => {
    if (!initialMessage || initialMessageSentRef.current) {
      return
    }
    initialMessageSentRef.current = true
    const outgoing = { message: initialMessage, attachments: [] }
    if (agentSession) {
      sendMessage(outgoing)
    } else {
      // Like a typed first message, it waits in the composer, so the user can retry it if its
      // session can't be created
      setUserChatTextfieldValue(initialMessage)
      void startSessionAndSend(outgoing)
    }
  }, [initialMessage, agentSession, sendMessage, startSessionAndSend])

  /** Sends `message` with the composer's attachments, unless a message can't be sent right now */
  const send = (message: string) => {
    const trimmedMessage = message.trim()
    if (!canSend || !trimmedMessage) {
      return
    }
    const outgoing = {
      message: trimmedMessage,
      attachments: composerAttachments,
    }
    if (agentSession) {
      sendMessage(outgoing)
      clearSentMessage(outgoing)
    } else {
      // The message stays in the composer until it is sent, so a failed session creation keeps it
      void startSessionAndSend(outgoing)
    }
    setAddFilesDialogKey(key => key + 1)
  }

  // Without the refreshed design, clicking a prompt fills in the composer instead of sending it
  const handlePromptSelect = refreshedDesign ? send : setUserChatTextfieldValue
  // A sent prompt goes out with the composer's attachments, so it waits for them to finish uploading
  const arePromptsDisabled = refreshedDesign ? !canSend : isCreatingAgentSession

  const sessionCreationError = isDeferredToLogin(createAgentSessionError)
    ? null
    : createAgentSessionError

  return (
    <Box
      sx={{
        // The file drop zone covers the chat
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: variant === 'curie' ? 'flex-start' : 'space-between',
        gap: variant === 'curie' ? '20px' : '0',
        maxWidth: '1100px',
        mx: 'auto',
        height: '100%',
      }}
    >
      {!hideTitle && (
        <Typography
          variant="headline1"
          sx={{
            p: '20px',
            borderBottom: '1px solid',
            borderColor: 'grey.300',
            position: 'sticky',
            top: '0px',
            backgroundColor: 'white',
            zIndex: 1,
          }}
        >
          {chatbotName}
        </Typography>
      )}
      {showAccessLevelMenu && variant !== 'curie' && isAuthenticated && (
        <AccessLevelMenu
          initAccessLevel={agentAccessLevel}
          // A change while the session is being created would apply to neither the request nor the session
          disabled={isCreatingAgentSession}
          onChange={newAccessLevel => {
            setAgentAccessLevel(newAccessLevel)
            // Without a session yet, the new level applies when the session is created
            if (agentSession) {
              updateAgentSession({
                agentAccessLevel: newAccessLevel,
                sessionId: agentSession.sessionId!,
              })
            }
          }}
        />
      )}
      {sessionCreationError && (
        <Alert severity={'error'} sx={{ my: 2 }}>
          {sessionCreationError.reason}
        </Alert>
      )}
      {isCreatingAgentSession && <SkeletonParagraph numRows={10} />}
      {!isCreatingAgentSession && (
        <Box
          ref={messageListRef}
          sx={{
            flexGrow: 1,
            // Without this, the list can't shrink below its content, so a tall conversation
            // overflows the chat and slides under the sticky composer instead of scrolling here
            minHeight: 0,
            overflowY: 'auto',
            mb: variant === 'curie' ? 0 : 2,
          }}
        >
          <List
            sx={{
              flex: 1,
              overflowY: 'auto',
              pt: '20px',
              ...(variant === 'curie' && { pt: 0, pb: 0, gap: '20px' }),
              display: 'flex',
              flexDirection: 'column',
              ...((showLegacyCurieGreeting || showWelcome) && {
                minHeight: '100%',
                justifyContent: 'flex-end',
              }),
            }}
          >
            {/* {sessionHistory &&
            sessionHistory.map((interaction, index) => {
              return (
                <SynapseChatInteraction
                  key={index}
                  userMessage={interaction.usersRequestText}
                  chatResponseText={interaction.agentResponseText}
                />
              )
            })} */}
            {showLegacyCurieGreeting && (
              <ListItem
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '50px auto',
                  columnGap: '16px',
                  justifyItems: 'start',
                  alignItems: 'start',
                  p: 0,
                }}
              >
                {resolvedAgentAvatar}
                <Typography sx={{ justifySelf: 'start', mt: '14px' }}>
                  {CURIE_GREETING}
                </Typography>
              </ListItem>
            )}
            {showWelcome && (
              <ListItem sx={{ p: 0 }}>
                <ChatWelcome
                  {...welcomeProps}
                  attachmentPolicy={attachmentPolicy}
                />
              </ListItem>
            )}
            {interactions.map((interaction, index) => {
              const isLast = index === interactions.length - 1
              return (
                <SynapseChatMessage
                  agentAvatar={resolvedAgentAvatar}
                  userAvatar={userAvatar}
                  key={interaction.id}
                  userMessage={interaction.userMessage}
                  chatJobId={interaction.jobId}
                  showLoadingIcon={variant !== 'curie'}
                  onSendChat={sendChat}
                  scrollIntoView={isLast}
                  scrollToElement={scrollToMessageElement}
                  animateEntry={!presentAtMount.has(interaction.id)}
                  isAwaitingResponse={isAwaitingResponse}
                  pendingAttachments={
                    // Only one interaction can be in flight at a time (the composer is disabled
                    // while isAwaitingResponse), so lastSentAttachments always corresponds to
                    // whichever interaction is last.
                    isLast ? lastSentAttachments : undefined
                  }
                />
              )
            })}
          </List>
        </Box>
      )}
      <Box
        sx={{
          position: 'sticky',
          bottom: variant === 'curie' ? '0px' : textboxPositionOffset,
          backgroundColor: 'white',
        }}
      >
        {suggestedPrompts.length > 0 && (
          <SuggestedPrompts
            prompts={suggestedPrompts}
            onSelect={handlePromptSelect}
            disabled={arePromptsDisabled}
            refreshedDesign={refreshedDesign}
          />
        )}
        <Box sx={{ mt: '5px' }}>
          <ChatInputArea
            value={userChatTextfieldValue}
            onValueChange={setUserChatTextfieldValue}
            attachments={composerAttachments}
            onRemoveAttachment={fileHandleId =>
              setComposerAttachments(prev =>
                prev.filter(a => a.fileHandleId !== fileHandleId),
              )
            }
            onSend={() => send(userChatTextfieldValue)}
            canSend={canSend}
            // While busy, the attachments may already be on their way with a message
            canEditAttachments={!isBusy}
            placeholder={
              inputPlaceholder ??
              (variant === 'curie' ? 'Ask anything' : `Message ${chatbotName}`)
            }
            allowAttachments={allowAttachments}
            attachmentPolicy={attachmentPolicy}
            onAddFilesClick={() => openAddFilesDialog()}
            refreshedDesign={refreshedDesign}
          />
          {allowAttachments && (
            <AddFilesDialog
              key={addFilesDialogKey}
              {...addFilesDialogOptions}
              ref={uploaderRef}
              open={isAddFilesDialogOpen}
              onClose={() => setIsAddFilesDialogOpen(false)}
              currentAttachmentCount={composerAttachments.length}
              attachmentPolicy={attachmentPolicy}
              onAttachmentUploaded={attachment =>
                setComposerAttachments(prev => [...prev, attachment])
              }
              onUploadStateChange={state =>
                setIsUploadingAttachments(state === 'UPLOADING')
              }
            />
          )}
        </Box>
      </Box>
      <Typography variant="smallText1" sx={{ pt: '8px', textAlign: 'center' }}>
        {disclaimerText}
      </Typography>
      {allowAttachments && (
        <ChatFileDropZone
          target={fileDropTarget}
          // Like the composer's Add files button, which takes no files while a message is on its way
          disabled={isBusy}
          attachmentPolicy={attachmentPolicy}
          currentAttachmentCount={composerAttachments.length}
          onDropFiles={files => uploaderRef.current?.handleUploads(files)}
        />
      )}
    </Box>
  )
}

export default SynapseChat
