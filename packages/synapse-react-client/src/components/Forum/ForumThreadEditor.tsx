import { usePostReply, usePutReply } from '@/synapse-queries/forum/useReply'
import {
  useCreateThread,
  useUpdateThread,
} from '@/synapse-queries/forum/useThread'
import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import {
  NAVIGATE_AWAY_CONFIRMATION_MESSAGE,
  useGlobalIsEditingContext,
} from '@/utils/context/GlobalIsEditingContext'
import { Alert, Box, TextField } from '@mui/material'
import { useEffect, useState } from 'react'
import {
  ConfirmationButtons,
  ConfirmationDialog,
} from '../ConfirmationDialog/ConfirmationDialog'
import { DialogBase } from '../DialogBase'
import { ErrorBanner } from '../error/ErrorBanner'
import { MarkdownEditor } from '../Markdown/MarkdownEditor'
import { displayToast } from '../ToastMessage/ToastMessage'
import { UNSAVED_CHANGES } from '../WikiMarkdownEditor/WikiMarkdownEditor'

export const TITLE_REQUIRED = 'Title is required.'
export const MESSAGE_REQUIRED = 'Message is required.'
export const RESTORE_DRAFT_TITLE = 'Restore draft?'
export const RESTORE_DRAFT_MESSAGE =
  'Would you like to continue writing where you left off?'

type EditorMode = 'newThread' | 'editThread' | 'newReply' | 'editReply'

const DIALOG_TITLE: Record<EditorMode, string> = {
  newThread: 'New Thread',
  editThread: 'Edit Thread',
  newReply: 'New Reply',
  editReply: 'Edit Reply',
}

export const SUCCESS_TOAST: Record<
  EditorMode,
  { title: string; message: string }
> = {
  newThread: {
    title: 'Thread created',
    message: 'A new thread has been created.',
  },
  editThread: { title: 'Thread edited', message: 'A thread has been edited.' },
  newReply: { title: 'Reply created', message: 'A reply has been created.' },
  editReply: { title: 'Reply edited', message: 'A reply has been edited.' },
}

type DraftKeys = { title?: string; message: string }
type Draft = { title: string; message: string }

/**
 * The sessionStorage keys SWC uses for the draft of a new thread (`forumId`) or a new reply (`threadId`).
 * A draft is written on Save and removed when the save succeeds, so it survives only a failed save.
 */
export function getForumDraftKeys(
  isReply: boolean,
  id: string,
  userId: string,
): DraftKeys {
  return isReply
    ? { message: `${id}_${userId}_reply` }
    : { title: `${id}_${userId}_title`, message: `${id}_${userId}_message` }
}

function readDraft(keys: DraftKeys): Draft | null {
  const message = sessionStorage.getItem(keys.message)
  const title = keys.title ? sessionStorage.getItem(keys.title) : ''
  if (message == null || title == null) {
    return null
  }
  return { title, message }
}

function writeDraft(keys: DraftKeys, draft: Draft) {
  if (keys.title) {
    sessionStorage.setItem(keys.title, draft.title)
  }
  sessionStorage.setItem(keys.message, draft.message)
}

function removeDraft(keys: DraftKeys) {
  if (keys.title) {
    sessionStorage.removeItem(keys.title)
  }
  sessionStorage.removeItem(keys.message)
}

function getEditorMode(
  isReply: boolean,
  initialTitle?: string,
  initialText?: string,
): EditorMode {
  if (isReply) {
    return initialText ? 'editReply' : 'newReply'
  }
  return initialTitle ? 'editThread' : 'newThread'
}

export type ForumThreadEditorProps = {
  initialTitle?: string
  initialText?: string
  /** The forum ID for a new thread, the thread ID for an edited thread or a new reply, the reply ID for an edited reply */
  id: string
  /** Called after a successful save and when the user cancels */
  onClose: () => void
  /** Called after a successful save, before `onClose` */
  onSaved?: () => void
  isReply: boolean
} & (
  | { isDialog: false; openDialog?: never }
  | { isDialog: true; openDialog: boolean }
)

/**
 * Creates or edits a discussion thread or reply, inline or in a dialog.
 */
export function ForumThreadEditor(props: ForumThreadEditorProps) {
  const { isDialog, openDialog } = props
  const [openCount, setOpenCount] = useState(0)
  const [wasOpen, setWasOpen] = useState(openDialog)

  // Each time the dialog opens it starts from the current initial values, and checks for a draft again.
  if (openDialog !== wasOpen) {
    setWasOpen(openDialog)
    if (openDialog) {
      setOpenCount(count => count + 1)
    }
  }

  return (
    <ForumThreadEditorForm
      key={openCount}
      {...props}
      isOpen={!isDialog || openDialog}
    />
  )
}

type ForumThreadEditorFormProps = ForumThreadEditorProps & {
  isOpen: boolean
}

function ForumThreadEditorForm(props: ForumThreadEditorFormProps) {
  const {
    initialText = '',
    initialTitle = '',
    id,
    onClose,
    onSaved,
    isReply,
    isDialog,
    isOpen,
  } = props
  const mode = getEditorMode(isReply, initialTitle, initialText)
  const isThread = mode === 'newThread' || mode === 'editThread'

  const [title, setTitle] = useState(initialTitle)
  const [text, setText] = useState(initialText)
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  const [showConfirmCancel, setShowConfirmCancel] = useState(false)

  const { data: currentUserProfile } = useGetCurrentUserProfile()
  const userId = currentUserProfile?.ownerId
  const draftKeys =
    userId && (mode === 'newThread' || mode === 'newReply')
      ? getForumDraftKeys(isReply, id, userId)
      : undefined

  // undefined: not checked yet; null: no draft, or the user has answered the prompt
  const [pendingDraft, setPendingDraft] = useState<Draft | null | undefined>(
    undefined,
  )
  if (isOpen && draftKeys && pendingDraft === undefined) {
    setPendingDraft(readDraft(draftKeys))
  }

  const isDirty = title !== initialTitle || text !== initialText
  const { setIsEditing } = useGlobalIsEditingContext()
  const isEditing = isOpen && isDirty
  useEffect(() => {
    if (!isEditing) {
      return
    }
    setIsEditing(true)
    return () => setIsEditing(false)
  }, [isEditing, setIsEditing])

  const onSuccess = () => {
    if (draftKeys) {
      removeDraft(draftKeys)
    }
    setIsEditing(false)
    const toast = SUCCESS_TOAST[mode]
    displayToast(toast.message, 'success', { title: toast.title })
    onSaved?.()
    onClose()
  }

  const createThread = useCreateThread({ onSuccess })
  const updateThread = useUpdateThread({ onSuccess })
  const createReply = usePostReply({ onSuccess })
  const updateReply = usePutReply({ onSuccess })
  const activeMutation = {
    newThread: createThread,
    editThread: updateThread,
    newReply: createReply,
    editReply: updateReply,
  }[mode]
  const { isPending, error } = activeMutation

  const onSave = () => {
    const errors = [
      ...(isThread && !title.trim() ? [TITLE_REQUIRED] : []),
      ...(!text.trim() ? [MESSAGE_REQUIRED] : []),
    ]
    setValidationErrors(errors)
    if (errors.length > 0) {
      return
    }
    if (draftKeys) {
      writeDraft(draftKeys, { title, message: text })
    }
    switch (mode) {
      case 'newThread':
        createThread.mutate({ forumId: id, title, messageMarkdown: text })
        break
      case 'editThread':
        updateThread.mutate({ threadId: id, title, messageMarkdown: text })
        break
      case 'newReply':
        createReply.mutate({ threadId: id, messageMarkdown: text })
        break
      case 'editReply':
        updateReply.mutate({ replyId: id, messageMarkdown: text })
        break
    }
  }

  const onCancel = () => {
    if (isDirty) {
      setShowConfirmCancel(true)
    } else {
      onClose()
    }
  }

  const onAnswerDraftPrompt = (restore: boolean) => {
    if (pendingDraft && restore) {
      setTitle(pendingDraft.title)
      setText(pendingDraft.message)
    }
    if (draftKeys) {
      removeDraft(draftKeys)
    }
    setPendingDraft(null)
  }

  const editorContent = (
    <div>
      {isThread && (
        <TextField
          fullWidth
          sx={{ my: 1 }}
          placeholder="Title"
          slotProps={{ htmlInput: { 'aria-label': 'Title' } }}
          value={title}
          onChange={e => setTitle(e.target.value)}
        />
      )}
      <MarkdownEditor
        placeholder={'Write a reply...'}
        text={text}
        setText={setText}
      />
      {validationErrors.length > 0 && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {validationErrors.join(' ')}
        </Alert>
      )}
      <ErrorBanner error={error} />
      <ConfirmationDialog
        open={Boolean(pendingDraft)}
        title={RESTORE_DRAFT_TITLE}
        content={RESTORE_DRAFT_MESSAGE}
        onConfirm={() => onAnswerDraftPrompt(true)}
        onCancel={() => onAnswerDraftPrompt(false)}
        confirmButtonProps={{ children: 'Yes' }}
        cancelButtonProps={{ children: 'No' }}
      />
      <ConfirmationDialog
        open={showConfirmCancel}
        title={UNSAVED_CHANGES}
        content={NAVIGATE_AWAY_CONFIRMATION_MESSAGE}
        onCancel={() => setShowConfirmCancel(false)}
        onConfirm={() => {
          setShowConfirmCancel(false)
          setIsEditing(false)
          onClose()
        }}
      />
    </div>
  )

  const confirmButtonProps = {
    children: isPending ? 'Saving' : 'Post',
    disabled: isPending,
  }

  if (isDialog) {
    return (
      <DialogBase
        maxWidth="md"
        open={isOpen}
        onCancel={onCancel}
        title={DIALOG_TITLE[mode]}
        content={editorContent}
        actions={
          <ConfirmationButtons
            onCancel={onCancel}
            onConfirm={onSave}
            confirmButtonProps={confirmButtonProps}
          />
        }
      />
    )
  }

  return (
    <>
      {editorContent}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, my: 1 }}>
        <ConfirmationButtons
          onCancel={onCancel}
          onConfirm={onSave}
          confirmButtonProps={confirmButtonProps}
        />
      </Box>
    </>
  )
}
