import { FILE_DROP_ZONE_LABEL } from '@/components/FileDropOverlay/FileDropOverlay'
import overlayStyles from '@/components/FileDropOverlay/FileDropOverlay.module.scss'
import { FileSelectionErrorReason } from '@/components/file/upload/validateFileSelection'
import {
  createFileDragEventInit,
  createFileOfSize,
} from '@/testutils/FileDragTestUtils'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { getAttachmentErrorMessage } from '../../utils/attachmentLabels'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from '../../utils/constants'
import { ChatAttachmentPolicy } from '../../utils/types'
import {
  ChatFileDropZone,
  ChatFileDropZoneProps,
  DISMISS_DROP_ERROR_LABEL,
  DROP_FILES_TEXT,
} from './ChatFileDropZone'
import styles from './ChatFileDropZone.module.scss'

const POLICY: ChatAttachmentPolicy = {
  ...DEFAULT_CHAT_ATTACHMENT_POLICY,
  maxAttachments: 3,
}
const CSV_FILE = new File(['a,b'], 'data.csv', { type: 'text/csv' })
const ZIP_FILE = new File(['PK'], 'archive.zip', { type: 'application/zip' })
const OVERSIZED_PDF = createFileOfSize(
  'scan.pdf',
  'application/pdf',
  POLICY.maxFileSizeBytes + 1,
)
const CHAT_LABEL = 'Chat'

/** Renders the drop zone in a chat-sized target, as a sidebar does */
type ChatWithDropZoneProps = Omit<ChatFileDropZoneProps, 'target'> & {
  hasTarget: boolean
}

function ChatWithDropZone(props: ChatWithDropZoneProps) {
  const { hasTarget, ...dropZoneProps } = props
  const [target, setTarget] = useState<HTMLElement | null>(null)
  return (
    <section aria-label={CHAT_LABEL} ref={setTarget}>
      <ChatFileDropZone target={hasTarget ? target : null} {...dropZoneProps} />
    </section>
  )
}

function renderDropZone(overrides: Partial<ChatWithDropZoneProps> = {}) {
  const onDropFiles = vi.fn()
  render(
    <ChatWithDropZone
      hasTarget={true}
      attachmentPolicy={POLICY}
      currentAttachmentCount={0}
      onDropFiles={onDropFiles}
      {...overrides}
    />,
  )
  return {
    user: userEvent.setup(),
    onDropFiles,
    chat: screen.getByRole('region', { name: CHAT_LABEL }),
  }
}

const fileDrag = createFileDragEventInit
const queryDropZone = () =>
  screen.queryByRole('region', { name: FILE_DROP_ZONE_LABEL })

function expectError(reason: FileSelectionErrorReason) {
  const { title, detail } = getAttachmentErrorMessage(reason, POLICY)
  const alert = screen.getByRole('alert')
  expect(alert).toHaveTextContent(title)
  expect(alert).toHaveTextContent(detail)
}

describe('ChatFileDropZone', () => {
  it('shows nothing until files are dragged over the page', () => {
    renderDropZone()

    expect(queryDropZone()).not.toBeInTheDocument()
  })

  it('shows the limits, without the active state, while files are dragged over the page', () => {
    renderDropZone()

    fireEvent.dragEnter(document.body, fileDrag([CSV_FILE]))

    const dropZone = queryDropZone()
    expect(dropZone).toHaveTextContent(DROP_FILES_TEXT)
    expect(dropZone).toHaveTextContent('3 files maximum, up to 100 MB per file')
    expect(dropZone).not.toHaveClass(overlayStyles.active)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the active state while files are dragged over the target', () => {
    const { chat } = renderDropZone()

    fireEvent.dragEnter(chat, fileDrag([CSV_FILE]))

    expect(queryDropZone()).toHaveClass(overlayStyles.active)
  })

  it('shows an invalid file format error while a file of a type the policy does not accept is dragged', () => {
    const { chat } = renderDropZone()

    fireEvent.dragEnter(chat, fileDrag([ZIP_FILE]))

    expectError('unsupportedType')
    expect(queryDropZone()).toHaveClass(styles.error)
  })

  it('shows a too many files error while more files are dragged than the message has room for, counting attached files', () => {
    const { chat } = renderDropZone({ currentAttachmentCount: 2 })

    fireEvent.dragEnter(chat, fileDrag([CSV_FILE, CSV_FILE]))

    expectError('tooManyFiles')
    expect(queryDropZone()).toHaveClass(styles.error)
  })

  it('checks the type of a dragged file whose type the browser cannot tell yet once it is dropped', () => {
    const { chat, onDropFiles } = renderDropZone()
    const dragOfUntypedFile = {
      dataTransfer: {
        ...fileDrag([ZIP_FILE]).dataTransfer,
        items: [{ kind: 'file', type: '' }],
      },
    }

    fireEvent.dragEnter(chat, dragOfUntypedFile)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    fireEvent.drop(chat, dragOfUntypedFile)
    expectError('unsupportedType')
    expect(onDropFiles).not.toHaveBeenCalled()
  })

  it('attaches files dropped on the target that are within the limits, and goes away', () => {
    const { chat, onDropFiles } = renderDropZone()
    fireEvent.dragEnter(chat, fileDrag([CSV_FILE]))

    fireEvent.drop(chat, fileDrag([CSV_FILE]))

    expect(onDropFiles).toHaveBeenCalledExactlyOnceWith([CSV_FILE])
    expect(queryDropZone()).not.toBeInTheDocument()
  })

  it('shows a file too large error only once a file over the size limit is dropped', () => {
    const { chat, onDropFiles } = renderDropZone()

    fireEvent.dragEnter(chat, fileDrag([OVERSIZED_PDF]))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    fireEvent.drop(chat, fileDrag([OVERSIZED_PDF]))
    expectError('fileTooLarge')
    expect(onDropFiles).not.toHaveBeenCalled()
  })

  it('keeps an error from a drop until it is dismissed', async () => {
    const { chat, user } = renderDropZone()
    fireEvent.dragEnter(chat, fileDrag([ZIP_FILE]))
    fireEvent.drop(chat, fileDrag([ZIP_FILE]))

    await user.click(
      screen.getByRole('button', { name: DISMISS_DROP_ERROR_LABEL }),
    )

    expect(queryDropZone()).not.toBeInTheDocument()
  })

  it('dismisses an error from a drop with Escape', async () => {
    const { chat, user } = renderDropZone()
    fireEvent.dragEnter(chat, fileDrag([ZIP_FILE]))
    fireEvent.drop(chat, fileDrag([ZIP_FILE]))

    expect(
      screen.getByRole('button', { name: DISMISS_DROP_ERROR_LABEL }),
    ).toHaveFocus()
    await user.keyboard('{Escape}')

    expect(queryDropZone()).not.toBeInTheDocument()
  })

  it('replaces an error from a drop with the limits when another drag starts', () => {
    const { chat } = renderDropZone()
    fireEvent.dragEnter(chat, fileDrag([ZIP_FILE]))
    fireEvent.drop(chat, fileDrag([ZIP_FILE]))

    fireEvent.dragEnter(document.body, fileDrag([CSV_FILE]))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(queryDropZone()).toHaveTextContent(DROP_FILES_TEXT)
  })

  it('attaches nothing, and shows no error, for files dropped outside the target', () => {
    const { onDropFiles } = renderDropZone()
    fireEvent.dragEnter(document.body, fileDrag([ZIP_FILE]))

    fireEvent.drop(document.body, fileDrag([ZIP_FILE]))

    expect(onDropFiles).not.toHaveBeenCalled()
    expect(queryDropZone()).not.toBeInTheDocument()
  })

  it('shows nothing, and attaches nothing, while disabled', () => {
    const { chat, onDropFiles } = renderDropZone({ disabled: true })

    fireEvent.dragEnter(chat, fileDrag([CSV_FILE]))
    expect(queryDropZone()).not.toBeInTheDocument()

    fireEvent.drop(chat, fileDrag([CSV_FILE]))
    expect(onDropFiles).not.toHaveBeenCalled()
  })

  it('shows nothing while there is no target', () => {
    renderDropZone({ hasTarget: false })

    fireEvent.dragEnter(document.body, fileDrag([CSV_FILE]))

    expect(queryDropZone()).not.toBeInTheDocument()
  })
})
