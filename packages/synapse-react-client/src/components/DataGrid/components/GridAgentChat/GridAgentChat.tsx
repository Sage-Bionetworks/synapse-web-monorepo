import { ReactComponent as CurieAvatarHead } from '@/assets/illustrations/curie_avatar_head.svg'
import GridAgentSidebar from '@/components/DataGrid/components/GridAgentSidebar/GridAgentSidebar'
import { GridSize } from '@/components/DataGrid/utils/gridCellUsage'
import {
  getGridUploadSizeWarning,
  GRID_CELL_LIMIT_ADVICE,
} from '@/components/DataGrid/utils/gridUploadSizeWarning'
import DraggableDialog from '@/components/DraggableDialog/DraggableDialog'
import SynapseChat, {
  CURIE_EMPTY_STATE_AVATAR,
  SynapseChatHandle,
  SynapseChatProps,
} from '@/components/SynapseChat/SynapseChat'
import { useChatState } from '@/components/SynapseChat/useChatState'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from '@/components/SynapseChat/utils/constants'
import {
  ChatAttachmentAdvice,
  ChatAttachmentPolicy,
} from '@/components/SynapseChat/utils/types'
import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import {
  AgentSession,
  GridAgentSessionContext,
} from '@sage-bionetworks/synapse-client'
import { AgentAccessLevel } from '@sage-bionetworks/synapse-types'
import { memo, Ref, useMemo, useState } from 'react'

/** Curie allows fewer files per message than the backend, and names only the types in its design */
export const GRID_AGENT_ATTACHMENT_POLICY: ChatAttachmentPolicy = {
  ...DEFAULT_CHAT_ATTACHMENT_POLICY,
  maxAttachments: 10,
  // JSON is still accepted
  listedContentTypes: [
    'application/pdf',
    'text/csv',
    'text/tab-separated-values',
    'text/plain',
  ],
}

/** The cell limit, and a warning about message files that could take a grid of `gridSize` past it */
export function getGridAgentAttachmentAdvice(
  gridSize: GridSize,
): ChatAttachmentAdvice {
  return {
    notes: [GRID_CELL_LIMIT_ADVICE],
    getWarning: files =>
      getGridUploadSizeWarning(
        gridSize,
        files.map(file => ({
          name: file.fileName,
          type: file.contentType,
          size: file.sizeBytes,
        })),
      ),
  }
}

export const CURIE_SUGGESTED_PROMPTS = [
  'Summarize this document',
  'Explain what each column means',
  'Fill in annotations from an uploaded document',
  'What has been changed recently?',
  'Interview me to fill in missing values',
]

export const CURIE_INPUT_PLACEHOLDER =
  'Ask a question, upload a document, or describe what to change'

export const CURIE_ORIENTATION_TEXT =
  'I’m here to help with your annotations. Ask me questions, ask for changes, or upload documents and I’ll fill in the details.'

/** Curie's empty state, prompts and placeholder in the refreshed chat design */
export function getCurieChatProps(
  chatbotName: string,
): Pick<SynapseChatProps, 'emptyState' | 'inputPlaceholder'> {
  return {
    inputPlaceholder: CURIE_INPUT_PLACEHOLDER,
    emptyState: {
      avatar: CURIE_EMPTY_STATE_AVATAR,
      greeting: `Hi, I’m ${chatbotName}!`,
      showUploadWidget: true,
      orientationText: CURIE_ORIENTATION_TEXT,
      suggestedPrompts: CURIE_SUGGESTED_PROMPTS,
    },
  }
}

/** The prompts shown without the refreshed chat design, i.e. while GRID_AGENT_SIDEBAR is off */
export const LEGACY_SUGGESTED_PROMPTS = [
  'Help me fill this out',
  'Help me understand this',
  'Find missing fields',
]

const LEGACY_CHAT_PROPS: Pick<SynapseChatProps, 'emptyState'> = {
  emptyState: { suggestedPrompts: LEGACY_SUGGESTED_PROMPTS },
}

// The dialog's content padding sits below the composer, which sticks to the bottom
const DIALOG_TEXTBOX_POSITION_OFFSET = '16px'

export type GridAgentChatProps = {
  gridSessionId: string
  usersReplicaId: number
  /** The grid's size, from `getGridSize`, to warn about files that could make it too large */
  gridSize: GridSize
  /**
   * The agent's name, shown in the chat's greeting or placeholder and in its disclaimer, and as the
   * title of the dialog variant. The sidebar variant is titled "AI Assistant".
   */
  chatbotName?: string
  initialMessage?: string
  open: boolean
  onClose: () => void
  /** Optional ID to use a different agent registered in Synapse */
  agentRegistrationId?: string
  ref?: Ref<SynapseChatHandle>
} & (
  | {
      /**
       * `dialog` shows the chat in a draggable dialog, which the caller opens. `sidebar` docks it in
       * a GridAgentSidebar, so render it in the `sidebar` slot of SynapseGridLayout.
       * @default 'dialog'
       */
      variant?: 'dialog'
      onOpen?: never
    }
  | {
      variant: 'sidebar'
      /** Called from the button that reopens the closed sidebar */
      onOpen: () => void
    }
)

/**
 * Chat with the grid agent about a grid session. The agent session is created when the user sends
 * their first message, and the conversation is kept while the chat is closed and reopened.
 *
 * Memoized because it renders inside SynapseGrid, which re-renders on every grid model change,
 * including selection moves; the chat only needs to re-render when its own props change.
 */
export const GridAgentChat = memo(function GridAgentChat({
  gridSessionId,
  usersReplicaId,
  gridSize,
  chatbotName = 'Grid Assistant',
  initialMessage,
  open,
  onClose,
  agentRegistrationId,
  variant,
  onOpen,
  ref,
}: GridAgentChatProps) {
  // Storing state for the chat session here preserves chat history while the dialog is opened and closed.
  const [agentSession, setAgentSession] = useState<AgentSession | undefined>()
  const chatState = useChatState(agentSession)

  // SynapseChat creates its agent session with this context, so it keeps the same reference across
  // renders that don't change it
  const sessionContext: GridAgentSessionContext = useMemo(
    () => ({
      concreteType:
        'org.sagebionetworks.repo.model.agent.GridAgentSessionContext',
      gridSessionId,
      usersReplicaId,
      experimental: true,
    }),
    [gridSessionId, usersReplicaId],
  )

  // The flag that docks the chat in the sidebar also turns on Curie's refreshed chat design
  const isRefreshedDesign = useGetFeatureFlag(
    FeatureFlagEnum.GRID_AGENT_SIDEBAR,
  )
  const contentChatProps = useMemo(
    () =>
      isRefreshedDesign ? getCurieChatProps(chatbotName) : LEGACY_CHAT_PROPS,
    [isRefreshedDesign, chatbotName],
  )

  const attachmentAdvice = useMemo(
    () => getGridAgentAttachmentAdvice(gridSize),
    [gridSize],
  )

  const isSidebar = variant === 'sidebar'
  const [sidebarElement, setSidebarElement] = useState<HTMLElement | null>(null)
  const chat = (
    <SynapseChat
      ref={ref}
      agentAvatar={<CurieAvatarHead width={35} height="auto" />}
      agentRegistrationId={agentRegistrationId}
      chatbotName={chatbotName}
      initialMessage={initialMessage}
      sessionContext={sessionContext}
      hideTitle={true}
      showAccessLevelMenu={false}
      defaultAgentAccessLevel={AgentAccessLevel.WRITE_YOUR_PRIVATE_DATA}
      // The sidebar's chat fills it, so new messages scroll within the chat and leave the page
      // around the docked sidebar still
      scrollContainer={variant === 'sidebar' ? 'messageList' : 'page'}
      // lift state: allow GridAgentChat to control the agent session and interactions
      externalSession={agentSession}
      setExternalSession={setAgentSession}
      externalChatState={chatState}
      allowAttachments={true}
      attachmentPolicy={GRID_AGENT_ATTACHMENT_POLICY}
      attachmentAdvice={attachmentAdvice}
      // Files dropped anywhere on the open sidebar are attached; a closed one takes no drops
      fileDropTarget={isSidebar && open ? sidebarElement : null}
      textboxPositionOffset={
        isSidebar ? undefined : DIALOG_TEXTBOX_POSITION_OFFSET
      }
      {...contentChatProps}
    />
  )

  if (isSidebar) {
    return (
      <GridAgentSidebar
        ref={setSidebarElement}
        open={open}
        onOpen={onOpen}
        onClose={onClose}
      >
        {chat}
      </GridAgentSidebar>
    )
  }

  return (
    <DraggableDialog open={open} onClose={onClose} title={chatbotName}>
      {chat}
    </DraggableDialog>
  )
})

export default GridAgentChat
