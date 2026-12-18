import {
  Alert,
  Box,
  IconButton,
  Menu,
  MenuItem,
  SxProps,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  FocusEvent,
  ReactNode,
  Ref,
  SyntheticEvent,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import {
  commandList,
  CommandListType,
  MARKDOWN_COMMANDS_DATA,
} from '@sage-bionetworks/synapse-types'
import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import IconSvg, { IconName } from '../IconSvg/IconSvg'
import MarkdownSynapse from './MarkdownSynapse'
import { UserMentionModal } from './UserMentionModal'
import { startCase } from 'lodash-es'

const MarkdownEditorTabs = ['WRITE', 'PREVIEW'] as const

export type MarkdownEditorSelection = { start: number; end: number }

/** Edits the editor's text at its cursor, for toolbar extensions such as widget dialogs. */
export type MarkdownEditorHandle = {
  /** Inserts `text` at the cursor (at the end if the cursor is out of range) and moves the cursor after it */
  insertAtCursor(text: string): void
  /** Replaces the text from `start` (inclusive) to `end` (exclusive) and moves the cursor after the new text */
  replaceRange(start: number, end: number, text: string): void
  /** The textarea's selection, or its last one while the preview is showing */
  getSelection(): MarkdownEditorSelection
  /** Opens the user and team picker, whose pick is written at the cursor as an `@` mention */
  openMentionPicker(): void
}

export type MarkdownEditorProps = {
  placeholder?: string
  text: string
  setText: (text: string) => void
  editorRef?: Ref<MarkdownEditorHandle>
  /** Called when the user moves the textarea's cursor or selection, and when an edit places it */
  onSelectionChange?: (selection: MarkdownEditorSelection) => void
  /** Rendered after the built-in toolbar buttons while writing */
  toolbarExtras?: ReactNode
  /** The wiki page whose attachments and widgets the preview renders the text with */
  previewWikiPage?: WikiPageReference
  /**
   * The formatting buttons: the forum's (default), or the wiki's as SynapseWebClient's wiki editor had them,
   * which toggle off when the selection is already formatted and have no link or image templates.
   */
  commands?: 'forum' | 'wiki'
  /** Previews the text's headings as plain HTML headings, for a page that shows them so (see `MarkdownSynapse`) */
  plainHeadings?: boolean
}

/** The size of the editor's toolbar icon buttons, for toolbar extensions to match */
export const TOOLBAR_BUTTON_SX: SxProps = { width: '32px', height: '32px' }

export const SINGLE_LINE_COMMAND_MESSAGE =
  'This command only supports single line operations.\nPlease select text within a single line and try again.'

/** A wiki formatting command: the selection is wrapped in its tags, or unwrapped when they already surround it. */
type WikiFormattingCommand = {
  label: string
  tooltip?: string
  icon: IconName
  startTag: string
  endTag: string
  /** Whether the selection may span several lines */
  multiline?: boolean
}

const CODE_FENCE = '\n```\n'

// The commands, tags and tooltips of SynapseWebClient's wiki editor
const WIKI_FORMATTING_COMMANDS: WikiFormattingCommand[] = [
  { label: 'Bold', icon: 'bold', startTag: '**', endTag: '**' },
  { label: 'Italic', icon: 'italic', startTag: '_', endTag: '_' },
  {
    label: 'Strike-through',
    icon: 'strikethrough',
    startTag: '--',
    endTag: '--',
  },
  {
    label: 'Code Block',
    tooltip: 'Optionally specify the language for syntax highlighting.',
    icon: 'code',
    startTag: CODE_FENCE,
    endTag: CODE_FENCE,
    multiline: true,
  },
  {
    label: 'TeX',
    tooltip: 'LaTeX math equation.',
    icon: 'latex',
    startTag: String.raw`$$\(`,
    endTag: String.raw`\)$$`,
  },
  { label: 'Subscript', icon: 'subscript', startTag: '~', endTag: '~' },
  { label: 'Superscript', icon: 'superscript', startTag: '^', endTag: '^' },
]

type WikiHeadingCommand = WikiFormattingCommand & { fontSize: number }

// Headings have no space after the `#`s, as SynapseWebClient wrote them; the menu shows each at its size
const WIKI_HEADING_COMMANDS: WikiHeadingCommand[] = [
  36, 30, 24, 18, 14, 12,
].map((fontSize, index) => ({
  label: `Heading ${index + 1}`,
  icon: 'title',
  startTag: '#'.repeat(index + 1),
  endTag: '',
  fontSize,
}))

type SurroundResult =
  | { text: string; selection: MarkdownEditorSelection }
  | { error: string }

function surroundSelection(
  text: string,
  { start, end }: MarkdownEditorSelection,
  { startTag, endTag, multiline }: WikiFormattingCommand,
): SurroundResult {
  const selected = text.substring(start, end)
  if (!multiline && selected.includes('\n')) {
    return { error: SINGLE_LINE_COMMAND_MESSAGE }
  }
  const tagsStart = start - startTag.length
  const tagsEnd = end + endTag.length
  const isWrapped =
    tagsStart >= 0 &&
    text.substring(tagsStart, start) === startTag &&
    text.substring(end, tagsEnd) === endTag
  // The formatted text stays selected, so the same command undoes it
  if (isWrapped) {
    return {
      text: text.substring(0, tagsStart) + selected + text.substring(tagsEnd),
      selection: { start: tagsStart, end: tagsStart + selected.length },
    }
  }
  return {
    text:
      text.substring(0, start) +
      startTag +
      selected +
      endTag +
      text.substring(end),
    selection: { start: start + startTag.length, end: end + startTag.length },
  }
}

function WikiFormattingButtons({
  onCommand,
}: {
  onCommand: (command: WikiFormattingCommand) => void
}) {
  const [headingMenuAnchor, setHeadingMenuAnchor] =
    useState<HTMLElement | null>(null)
  return (
    <>
      {WIKI_FORMATTING_COMMANDS.map(command => (
        <Tooltip key={command.label} title={command.tooltip ?? command.label}>
          <IconButton
            size="small"
            aria-label={command.label}
            onClick={() => onCommand(command)}
            sx={TOOLBAR_BUTTON_SX}
          >
            <IconSvg sx={{ fontSize: 'inherit' }} icon={command.icon} />
          </IconButton>
        </Tooltip>
      ))}
      <Tooltip title="Heading">
        <IconButton
          size="small"
          aria-label="Heading"
          aria-haspopup="menu"
          aria-expanded={headingMenuAnchor ? 'true' : undefined}
          onClick={e => setHeadingMenuAnchor(e.currentTarget)}
          sx={TOOLBAR_BUTTON_SX}
        >
          <IconSvg sx={{ fontSize: 'inherit' }} icon="title" />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={headingMenuAnchor}
        open={headingMenuAnchor !== null}
        onClose={() => setHeadingMenuAnchor(null)}
      >
        {WIKI_HEADING_COMMANDS.map(command => (
          <MenuItem
            key={command.label}
            onClick={() => {
              setHeadingMenuAnchor(null)
              onCommand(command)
            }}
          >
            <Typography sx={{ fontSize: command.fontSize }}>
              {command.label}
            </Typography>
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

export function MarkdownEditor({
  placeholder,
  text,
  setText,
  editorRef,
  onSelectionChange,
  toolbarExtras,
  previewWikiPage,
  commands = 'forum',
  plainHeadings,
}: MarkdownEditorProps) {
  const [currentTab, setCurrentTab] = useState<number>(0)
  const [selectionStart, setSelectionStart] = useState<number>(0)
  const [isShowingTagModal, setIsShowingTagModal] = useState<boolean>(false)
  const [tagModalWithKeyboard, setTagModalWithKeyboard] =
    useState<boolean>(false)
  const [commandError, setCommandError] = useState<string>()
  const textAreaRef = useRef<HTMLTextAreaElement>(null)
  // The textarea unmounts while the preview shows, so its selection is remembered for edits made then
  const lastSelectionRef = useRef<MarkdownEditorSelection>({ start: 0, end: 0 })
  // An edit's selection can only be placed once the parent renders the text the edit produced
  const pendingSelectionRef = useRef<{
    text: string
    selection: MarkdownEditorSelection
  } | null>(null)

  // A passive effect, so the textarea takes focus after a closing toolbar menu or dialog has restored focus to its
  // button. The selection is placed first, so focus listeners see where the edit left the cursor.
  useEffect(() => {
    const pending = pendingSelectionRef.current
    const input = textAreaRef.current
    if (pending?.text === text && input) {
      pendingSelectionRef.current = null
      input.setSelectionRange(pending.selection.start, pending.selection.end)
      input.focus()
    }
  }, [text])

  // The selection is reported with the edit, so listeners see the new text and cursor together
  const editAndPlaceSelection = (
    newText: string,
    selection: MarkdownEditorSelection,
  ) => {
    lastSelectionRef.current = selection
    pendingSelectionRef.current = { text: newText, selection }
    onSelectionChange?.(selection)
    setText(newText)
  }

  useImperativeHandle(editorRef, () => {
    const getSelection = (): MarkdownEditorSelection => {
      const input = textAreaRef.current
      return input
        ? { start: input.selectionStart, end: input.selectionEnd }
        : lastSelectionRef.current
    }
    const replaceRange = (start: number, end: number, insertedText: string) => {
      const clampedStart = Math.min(Math.max(start, 0), text.length)
      const clampedEnd = Math.min(Math.max(end, clampedStart), text.length)
      const cursor = clampedStart + insertedText.length
      editAndPlaceSelection(
        text.substring(0, clampedStart) +
          insertedText +
          text.substring(clampedEnd),
        { start: cursor, end: cursor },
      )
    }
    return {
      getSelection,
      replaceRange,
      insertAtCursor: insertedText => {
        const { start } = getSelection()
        replaceRange(start, start, insertedText)
      },
      openMentionPicker: () => setIsShowingTagModal(true),
    }
  })

  /**
   * Updates the position of the cursor. This must occur within `useEffect` because we need to ensure that the
   * cursor position is updated after the state of `text` is updated.
   */
  useEffect(() => {
    const input = textAreaRef.current
    if (input) {
      input.setSelectionRange(selectionStart, selectionStart)
    }
  }, [textAreaRef, selectionStart])

  useEffect(() => {
    textAreaRef.current?.focus()
  }, [isShowingTagModal])

  const handleUserTag = (user: string) => {
    const textVal = textAreaRef.current
    if (textVal) {
      const start = textVal.selectionStart
      const mention = `${tagModalWithKeyboard ? '' : '@'}${user.replaceAll(/\s/g, '')}`
      const cursor = start + mention.length
      editAndPlaceSelection(
        text.substring(0, start) + mention + text.substring(start),
        { start: cursor, end: cursor },
      )
    }
    setTagModalWithKeyboard(false)
  }

  const handleTagModal = (text: string) => {
    const start = textAreaRef.current?.selectionStart
    if (start && start > 0 && text.charAt(start - 1) === '@') {
      setTagModalWithKeyboard(true)
      setIsShowingTagModal(true)
    }
  }
  const handleCommands = (command: CommandListType) => {
    const textVal = textAreaRef.current
    if (textVal) {
      const start = textVal.selectionStart
      const end = textVal.selectionEnd
      const selected = text.substring(start, end)
      const textBeforeSelection = text.substring(0, start)
      const textAfterSelection = text.substring(end, text.length)

      const openSyntax = MARKDOWN_COMMANDS_DATA[command].openSyntax
      const closeSyntax = MARKDOWN_COMMANDS_DATA[command].closeSyntax

      switch (command) {
        case 'code': {
          const newText: string[] = []
          newText.push(
            textBeforeSelection,
            openSyntax,
            selected,
            closeSyntax,
            textAfterSelection,
          )

          setText(newText.join('\r\n'))
          textVal.focus()
          // adds 2 due to new line
          setSelectionStart(start + openSyntax.length + 2)
          break
        }
        case 'title':
        case 'bold':
        case 'italic':
        case 'strikethrough':
        case 'latex':
        case 'subscript':
        case 'superscript':
        case 'link':
        case 'image': {
          const newText = `${textBeforeSelection}${openSyntax}${selected}${closeSyntax}${textAfterSelection}`
          textVal.focus()
          setSelectionStart(start + openSyntax.length)
          setText(newText)
        }
      }
    }
  }

  const handleWikiCommand = (command: WikiFormattingCommand) => {
    const input = textAreaRef.current
    if (!input) {
      return
    }
    const result = surroundSelection(
      text,
      { start: input.selectionStart, end: input.selectionEnd },
      command,
    )
    if ('error' in result) {
      setCommandError(result.error)
      input.focus()
      return
    }
    setCommandError(undefined)
    editAndPlaceSelection(result.text, result.selection)
  }

  return (
    <div className="MarkdownEditor">
      <div className="MarkdownEditorControls">
        <Tabs
          textColor="secondary"
          indicatorColor="secondary"
          value={currentTab}
          onChange={(_e, newValue) => setCurrentTab(newValue)}
        >
          {MarkdownEditorTabs.map(tabName => {
            return <Tab label={tabName} key={tabName} />
          })}
        </Tabs>
        {MarkdownEditorTabs[currentTab] === 'WRITE' && (
          <div className="MarkdownEditorControlsToolbar">
            {commands === 'wiki' ? (
              <WikiFormattingButtons onCommand={handleWikiCommand} />
            ) : (
              commandList.map(type => {
                return (
                  <IconButton
                    size={'small'}
                    key={type}
                    onClick={() => handleCommands(type)}
                    sx={TOOLBAR_BUTTON_SX}
                  >
                    <IconSvg
                      sx={{ fontSize: 'inherit' }}
                      icon={type}
                      label={startCase(type)}
                    />
                  </IconButton>
                )
              })
            )}
            <IconButton
              size={'small'}
              onClick={() => setIsShowingTagModal(true)}
              sx={TOOLBAR_BUTTON_SX}
            >
              <IconSvg
                sx={{ fontSize: 'inherit' }}
                icon="tag"
                label="Mention"
              />
            </IconButton>
            {toolbarExtras}
          </div>
        )}
      </div>
      {MarkdownEditorTabs[currentTab] === 'WRITE' && commandError && (
        <Alert
          severity="error"
          onClose={() => setCommandError(undefined)}
          sx={{ whiteSpace: 'pre-line', my: 1 }}
        >
          {commandError}
        </Alert>
      )}
      <div>
        {MarkdownEditorTabs[currentTab] === 'WRITE' ? (
          <TextField
            onChange={e => {
              setText(e.target.value)
              setCommandError(undefined)
              handleTagModal(e.target.value)
            }}
            style={{ width: '100%' }}
            multiline
            minRows={6}
            value={text}
            inputRef={textAreaRef}
            placeholder={placeholder}
            sx={{
              textarea: {
                resize: 'vertical',
              },
            }}
            slotProps={{
              htmlInput: {
                ['aria-label']: 'markdown',
                onSelect: (e: SyntheticEvent<HTMLTextAreaElement>) =>
                  onSelectionChange?.({
                    start: e.currentTarget.selectionStart,
                    end: e.currentTarget.selectionEnd,
                  }),
                onBlur: (e: FocusEvent<HTMLTextAreaElement>) => {
                  lastSelectionRef.current = {
                    start: e.currentTarget.selectionStart,
                    end: e.currentTarget.selectionEnd,
                  }
                },
              },
            }}
          />
        ) : (
          <Box sx={{ mx: 1, my: 2 }}>
            {text ? (
              <MarkdownSynapse
                markdown={text}
                ownerId={previewWikiPage?.ownerObjectId}
                wikiId={previewWikiPage?.wikiPageId}
                objectType={previewWikiPage?.ownerObjectType}
                plainHeadings={plainHeadings}
              />
            ) : (
              <Typography>Nothing to preview</Typography>
            )}
          </Box>
        )}
      </div>

      <UserMentionModal
        show={isShowingTagModal}
        onClose={() => setIsShowingTagModal(false)}
        handleUserTag={handleUserTag}
      />
    </div>
  )
}
