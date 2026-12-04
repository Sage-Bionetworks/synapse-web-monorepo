import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { FILE } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http } from 'msw'
import { createRef, useState } from 'react'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from '../../utils/constants'
import { ChatAttachment } from '../../utils/types'
import {
  AddFilesDialog,
  AddFilesDialogProps,
} from '../AddFilesDialog/AddFilesDialog'
import {
  ChatInputArea,
  ChatInputAreaHandle,
  ChatInputAreaProps,
} from './ChatInputArea'

vi.mock('../AddFilesDialog/AddFilesDialog', () => ({ AddFilesDialog: vi.fn() }))

const { AddFilesDialog: ActualAddFilesDialog } = await vi.importActual<
  typeof import('../AddFilesDialog/AddFilesDialog')
>('../AddFilesDialog/AddFilesDialog')

const mockAddFilesDialog = vi.mocked(AddFilesDialog)

const repoOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

const mockUploadedAttachment = {
  fileHandleId: '9999991',
  fileName: 'report.pdf',
  contentType: 'application/pdf',
  sizeBytes: 1024,
}

function renderChatInputArea(
  props: Partial<
    Omit<
      ChatInputAreaProps,
      'value' | 'onValueChange' | 'attachments' | 'onAttachmentsChange'
    >
  > & {
    initialValue?: string
  } = {},
) {
  const user = userEvent.setup()
  const onSend = props.onSend ?? vi.fn()
  const handleRef = createRef<ChatInputAreaHandle>()

  function Harness() {
    const [value, setValue] = useState(props.initialValue ?? '')
    const [attachments, setAttachments] = useState<ChatAttachment[]>([])
    return (
      <ChatInputArea
        value={value}
        onValueChange={setValue}
        attachments={attachments}
        onAttachmentsChange={setAttachments}
        onSend={onSend}
        placeholder={props.placeholder}
        disabled={props.disabled}
        allowAttachments={props.allowAttachments}
        attachmentPolicy={
          props.attachmentPolicy ?? DEFAULT_CHAT_ATTACHMENT_POLICY
        }
        onUploadingChange={props.onUploadingChange}
        refreshedDesign={props.refreshedDesign}
        ref={handleRef}
      />
    )
  }

  render(<Harness />, { wrapper: createWrapper() })
  return {
    user,
    onSend,
    sendMessage: (message: string) =>
      act(() => handleRef.current!.sendMessage(message)),
    openAddFilesDialog: (
      ...args: Parameters<ChatInputAreaHandle['openAddFilesDialog']>
    ) => act(() => handleRef.current!.openAddFilesDialog(...args)),
  }
}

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

describe('ChatInputArea', () => {
  beforeEach(() => {
    vi.clearAllMocks()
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
                onClick={() => onAttachmentUploaded(mockUploadedAttachment)}
              >
                Simulate attachment uploaded
              </button>
              <button onClick={() => onUploadStateChange?.('UPLOADING')}>
                Simulate upload starting
              </button>
            </div>
          )}
        </>
      ),
    )
  })

  it('sends the trimmed message when Enter is pressed without Shift', async () => {
    const { user, onSend } = renderChatInputArea()

    await user.type(screen.getByRole('textbox'), '  hello  {Enter}')

    expect(onSend).toHaveBeenCalledExactlyOnceWith('hello', [])
  })

  it('does not send when Shift+Enter is pressed', async () => {
    const { user, onSend } = renderChatInputArea()

    await user.type(screen.getByRole('textbox'), 'hello')
    await user.keyboard('{Shift>}{Enter}{/Shift}')

    expect(onSend).not.toHaveBeenCalled()
  })

  it('disables the send button when the input is empty or whitespace-only', () => {
    renderChatInputArea({ initialValue: '   ' })

    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
  })

  it.each([
    {
      refreshedDesign: false,
      attachIcon: 'AddIcon',
      sendIcon: 'ArrowUpwardIcon',
    },
    {
      refreshedDesign: true,
      attachIcon: 'FileUploadOutlinedIcon',
      sendIcon: 'SendOutlinedIcon',
    },
  ])(
    'uses the $attachIcon and $sendIcon icons when refreshedDesign is $refreshedDesign',
    ({ refreshedDesign, attachIcon, sendIcon }) => {
      renderChatInputArea({ allowAttachments: true, refreshedDesign })

      expect(
        within(screen.getByRole('button', { name: 'Add files' })).getByTestId(
          attachIcon,
        ),
      ).toBeInTheDocument()
      expect(
        within(
          screen.getByRole('button', { name: 'Send message' }),
        ).getByTestId(sendIcon),
      ).toBeInTheDocument()
    },
  )

  it('names the listed file types in the Add files tooltip, and passes the policy to the dialog', async () => {
    const attachmentPolicy = {
      ...DEFAULT_CHAT_ATTACHMENT_POLICY,
      listedContentTypes: ['application/pdf', 'text/csv'],
    }
    const { user } = renderChatInputArea({
      allowAttachments: true,
      attachmentPolicy,
    })

    await user.hover(screen.getByRole('button', { name: 'Add files' }))

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Upload files (pdf, csv)',
    )
    expect(mockAddFilesDialog.mock.lastCall?.[0]).toMatchObject({
      attachmentPolicy,
    })
  })

  it('disables the send button when disabled', () => {
    renderChatInputArea({ initialValue: 'hello', disabled: true })

    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
  })

  it('disables the send button while an attachment is uploading', async () => {
    const { user } = renderChatInputArea({
      initialValue: 'hello',
      allowAttachments: true,
    })

    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate upload starting' }),
    )

    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
  })

  it('prevents the default form submission when the send button is clicked', async () => {
    const { user, onSend } = renderChatInputArea({ initialValue: 'hello' })
    const form = screen.getByRole('textbox').closest('form')!
    let capturedEvent: Event | undefined
    form.addEventListener('submit', event => {
      capturedEvent = event
    })

    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(capturedEvent?.defaultPrevented).toBe(true)
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it('hides the attachment strip and the add-files button, and never renders the dialog, when allowAttachments is false', () => {
    renderChatInputArea({ allowAttachments: false })

    expect(
      screen.queryByRole('button', { name: 'Add files' }),
    ).not.toBeInTheDocument()
    expect(mockAddFilesDialog).not.toHaveBeenCalled()
  })

  it('sends attachments alongside the message, and keeps them until the caller clears them', async () => {
    const { user, onSend } = renderChatInputArea({
      initialValue: 'hello',
      allowAttachments: true,
    })

    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )
    expect(screen.getByText('report.pdf')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(onSend).toHaveBeenCalledExactlyOnceWith('hello', [
      mockUploadedAttachment,
    ])
    expect(screen.getByText('report.pdf')).toBeInTheDocument()
  })

  it('sends a message from sendMessage with the composer’s attachments, leaving the typed text', async () => {
    const { user, onSend, sendMessage } = renderChatInputArea({
      initialValue: 'a draft',
      allowAttachments: true,
    })
    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )

    sendMessage('  Summarize this document ')

    expect(onSend).toHaveBeenCalledExactlyOnceWith('Summarize this document', [
      mockUploadedAttachment,
    ])
    expect(screen.getByRole('textbox')).toHaveValue('a draft')
  })

  it('opens the Add files dialog from openAddFilesDialog with the given title, and with its own title from the Add files button', async () => {
    const { user, openAddFilesDialog } = renderChatInputArea({
      allowAttachments: true,
    })

    openAddFilesDialog({ title: 'Send Files to Curie' })

    expect(screen.getByText('Add files dialog')).toBeInTheDocument()
    expect(mockAddFilesDialog.mock.lastCall![0]).toMatchObject({
      open: true,
      title: 'Send Files to Curie',
    })

    act(() => mockAddFilesDialog.mock.lastCall![0].onClose())
    await user.click(screen.getByRole('button', { name: 'Add files' }))

    expect(mockAddFilesDialog.mock.lastCall![0].open).toBe(true)
    expect(mockAddFilesDialog.mock.lastCall![0].title).toBeUndefined()
  })

  it('does not send a message from sendMessage while disabled', () => {
    const { onSend, sendMessage } = renderChatInputArea({ disabled: true })

    sendMessage('Summarize this document')

    expect(onSend).not.toHaveBeenCalled()
  })

  it('reports an upload starting, and does not send a message from sendMessage until it finishes', async () => {
    const onUploadingChange = vi.fn()
    const { user, onSend, sendMessage } = renderChatInputArea({
      allowAttachments: true,
      onUploadingChange,
    })

    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate upload starting' }),
    )
    sendMessage('Summarize this document')

    expect(onUploadingChange).toHaveBeenLastCalledWith(true)
    expect(onSend).not.toHaveBeenCalled()
  })

  it('removing an attachment chip does not submit the message, even with text present', async () => {
    const { user, onSend } = renderChatInputArea({
      initialValue: 'hello',
      allowAttachments: true,
    })

    await user.click(screen.getByRole('button', { name: 'Add files' }))
    await user.click(
      screen.getByRole('button', { name: 'Simulate attachment uploaded' }),
    )

    await user.click(screen.getByRole('button', { name: 'Remove report.pdf' }))

    expect(screen.queryByText('report.pdf')).not.toBeInTheDocument()
    expect(onSend).not.toHaveBeenCalled()
  })

  describe('with the real Add files dialog', () => {
    beforeEach(() => {
      mockAddFilesDialog.mockImplementation(ActualAddFilesDialog)
    })

    it('attaches an upload that finishes after the dialog is closed, and then enables Send', async () => {
      const { releaseUploads } = holdUploads()
      const { user } = renderChatInputArea({
        initialValue: 'hello',
        allowAttachments: true,
      })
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

    it.each(['the Send button', 'sendMessage'])(
      'does not list the uploads of a message sent with %s when the dialog opens again',
      async sentWith => {
        const { user, onSend, sendMessage } = renderChatInputArea({
          initialValue: 'hello',
          allowAttachments: true,
        })

        const dialog = await uploadInAddFilesDialog(user, 'report.pdf')
        expect(
          await within(dialog).findByText('Uploaded 1 Item'),
        ).toBeInTheDocument()
        await closeAddFilesDialog(user, dialog)
        if (sentWith === 'sendMessage') {
          sendMessage('Summarize this document')
        } else {
          await user.click(screen.getByRole('button', { name: 'Send message' }))
        }
        expect(onSend).toHaveBeenCalledTimes(1)
        await user.click(screen.getByRole('button', { name: 'Add files' }))

        const reopenedDialog = await screen.findByRole('dialog', {
          name: 'Add files',
        })
        expect(
          within(reopenedDialog).queryByText('Uploaded 1 Item'),
        ).not.toBeInTheDocument()
      },
    )
  })
})
