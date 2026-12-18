import {
  UpdateWikiPageInput,
  useUpdateWikiPage,
} from '@/synapse-queries/wiki/useWiki'
import type {
  WikiOwnerType,
  WikiPageReference,
} from '@/synapse-queries/wiki/WikiPageReference'
import {
  NAVIGATE_AWAY_CONFIRMATION_MESSAGE,
  useGlobalIsEditingContext,
} from '@/utils/context/GlobalIsEditingContext'
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined'
import { Alert, Box, Button, TextField } from '@mui/material'
import { ObjectType, WikiPage } from '@sage-bionetworks/synapse-types'
import { noop, xor } from 'lodash-es'
import {
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import ConfirmationDialog from '../ConfirmationDialog'
import { DialogBase } from '../DialogBase'
import { SynapseSpinner } from '../LoadingScreen/LoadingScreen'
import {
  MarkdownEditor,
  MarkdownEditorHandle,
  MarkdownEditorSelection,
} from '../Markdown/MarkdownEditor'
import {
  FORMATTING_GUIDE_TITLE,
  WikiFormattingGuide,
} from './WikiFormattingGuide'
import styles from './WikiMarkdownEditor.module.scss'
import {
  WikiMarkdownEditorContext,
  WikiMarkdownEditorContextType,
} from './WikiMarkdownEditorContext'
import type { WikiWidgetAttachmentChanges } from './widgets/WikiWidgetDialogProps'

export const EDIT_WIKI_TITLE = 'Edit Wiki Markdown'
export const UNSAVED_CHANGES = 'Unsaved Changes'
export const ERROR_SAVING_WIKI =
  'Could not save your changes. It is recommended that you copy your version of the wiki text so that it is not lost. '

export type WikiMarkdownEditorProps = {
  open: boolean
  ownerObjectType: ObjectType
  ownerObjectId: string
  wikiPage: WikiPage
  onCancel?: () => void
  onSave?: () => void
  /**
   * Shows a "Delete Page" button that calls this. The caller confirms and deletes the page; the page is still being
   * edited until then, so the caller clears the editing state once the page is deleted, before it navigates away.
   */
  onDelete?: () => void
  /** Rendered in the editor's toolbar; it can edit the page through `useWikiMarkdownEditorContext` */
  insertMenu?: ReactNode
  /** Previews the page's headings as plain HTML headings, as the page shows them (see `MarkdownSynapse`) */
  plainHeadings?: boolean
}

function applyAttachmentChanges(
  fileHandleIds: string[],
  { added = [], removed = [] }: WikiWidgetAttachmentChanges,
): string[] {
  const updated = new Set([...fileHandleIds, ...added])
  removed.forEach(id => updated.delete(id))
  return [...updated]
}

export function WikiMarkdownEditor(props: WikiMarkdownEditorProps) {
  const {
    open,
    ownerObjectId,
    ownerObjectType,
    wikiPage,
    onCancel = noop,
    onSave = noop,
    onDelete,
    insertMenu,
    plainHeadings,
  } = props

  const [title, setTitle] = useState(wikiPage.title)
  const [markdown, setMarkdown] = useState<string>(wikiPage.markdown)
  const [attachmentFileHandleIds, setAttachmentFileHandleIds] = useState<
    string[]
  >(wikiPage.attachmentFileHandleIds ?? [])
  const [selection, setSelection] = useState<MarkdownEditorSelection>({
    start: 0,
    end: 0,
  })
  const [showConfirmCancelDialog, setShowConfirmCancelDialog] =
    useState<boolean>(false)
  const [showFormattingGuide, setShowFormattingGuide] = useState(false)
  const editorRef = useRef<MarkdownEditorHandle>(null)

  const { setIsEditing } = useGlobalIsEditingContext()
  useEffect(() => {
    if (!open) {
      return
    }
    setIsEditing(true)
    return () => setIsEditing(false)
  }, [open, setIsEditing])

  const isDirty =
    title !== wikiPage.title ||
    markdown !== wikiPage.markdown ||
    xor(attachmentFileHandleIds, wikiPage.attachmentFileHandleIds ?? [])
      .length > 0

  const cancel = () => {
    setIsEditing(false)
    onCancel()
  }

  const handleCancel = () => {
    if (isDirty) {
      setShowConfirmCancelDialog(true)
    } else {
      cancel()
    }
  }

  const {
    mutate: updateWikiPage,
    isPending: isUpdatingWikiPage,
    error: errorUpdatingWikiPage,
  } = useUpdateWikiPage({
    onSuccess: () => {
      setIsEditing(false)
      onSave()
    },
  })

  const save = () => {
    const input: UpdateWikiPageInput = {
      ownerObjectId,
      ownerObjectType,
      wikiPage: { ...wikiPage, title, markdown, attachmentFileHandleIds },
    }
    updateWikiPage(input)
  }

  const wikiPageReference: WikiPageReference = useMemo(
    () => ({
      // The page exists, so its owner is one that can have a wiki
      ownerObjectType: ownerObjectType as WikiOwnerType,
      ownerObjectId,
      wikiPageId: wikiPage.id,
    }),
    [ownerObjectType, ownerObjectId, wikiPage.id],
  )

  // Extensions keep this object, so it reaches the editor when they call it rather than when they render
  const editor: MarkdownEditorHandle = useMemo(
    () => ({
      insertAtCursor: text => editorRef.current?.insertAtCursor(text),
      replaceRange: (start, end, text) =>
        editorRef.current?.replaceRange(start, end, text),
      getSelection: () =>
        editorRef.current?.getSelection() ?? { start: 0, end: 0 },
      openMentionPicker: () => editorRef.current?.openMentionPicker(),
    }),
    [],
  )

  const updateAttachments = useCallback(
    (changes: WikiWidgetAttachmentChanges) =>
      setAttachmentFileHandleIds(ids => applyAttachmentChanges(ids, changes)),
    [],
  )

  // Keeps the previous object while the selection is unchanged, so the context's consumers don't re-render
  const updateSelection = useCallback(
    (newSelection: MarkdownEditorSelection) =>
      setSelection(current =>
        current.start === newSelection.start && current.end === newSelection.end
          ? current
          : newSelection,
      ),
    [],
  )

  const editorContext: WikiMarkdownEditorContextType = useMemo(
    () => ({
      wikiPage: wikiPageReference,
      markdown,
      selection,
      editor,
      updateAttachments,
    }),
    [wikiPageReference, markdown, selection, editor, updateAttachments],
  )

  return (
    <DialogBase
      open={open}
      onCancel={handleCancel}
      maxWidth={'xl'}
      fullWidth={true}
      title={EDIT_WIKI_TITLE}
      content={
        <WikiMarkdownEditorContext.Provider value={editorContext}>
          {isUpdatingWikiPage && <SynapseSpinner />}
          <Box className={styles.editorLayout}>
            <Box className={styles.editorColumn}>
              {wikiPage.parentWikiId && (
                <TextField
                  label="Title"
                  placeholder="Title"
                  fullWidth
                  sx={{ mb: 2 }}
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                />
              )}
              <MarkdownEditor
                text={markdown}
                setText={setMarkdown}
                editorRef={editorRef}
                onSelectionChange={updateSelection}
                commands="wiki"
                previewWikiPage={wikiPageReference}
                plainHeadings={plainHeadings}
                toolbarExtras={
                  <>
                    {insertMenu}
                    <Button
                      size="small"
                      startIcon={<HelpOutlineOutlined />}
                      onClick={() => setShowFormattingGuide(true)}
                    >
                      {FORMATTING_GUIDE_TITLE}
                    </Button>
                  </>
                }
              />
            </Box>
            {showFormattingGuide && (
              <WikiFormattingGuide
                onClose={() => setShowFormattingGuide(false)}
              />
            )}
          </Box>
          <ConfirmationDialog
            open={showConfirmCancelDialog}
            title={UNSAVED_CHANGES}
            content={NAVIGATE_AWAY_CONFIRMATION_MESSAGE}
            onCancel={() => setShowConfirmCancelDialog(false)}
            onConfirm={() => {
              setShowConfirmCancelDialog(false)
              cancel()
            }}
          />
          {errorUpdatingWikiPage && (
            <Alert severity="error">
              {ERROR_SAVING_WIKI + errorUpdatingWikiPage.reason}
            </Alert>
          )}
        </WikiMarkdownEditorContext.Provider>
      }
      actions={
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'row-reverse',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              gap: 1,
            }}
          >
            <Button
              variant="outlined"
              disabled={isUpdatingWikiPage}
              onClick={handleCancel}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              color="primary"
              disabled={isUpdatingWikiPage}
              onClick={save}
            >
              {isUpdatingWikiPage ? 'Saving...' : 'Save'}
            </Button>
          </Box>
          {onDelete && (
            <Button
              variant="contained"
              color="error"
              disabled={isUpdatingWikiPage}
              onClick={onDelete}
            >
              Delete Page
            </Button>
          )}
        </Box>
      }
    />
  )
}

export default WikiMarkdownEditor
