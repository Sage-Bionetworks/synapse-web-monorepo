import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from '../../utils/constants'
import { ChatAttachment } from '../../utils/types'
import {
  AddFilesDialog,
  AddFilesDialogProps,
} from '../AddFilesDialog/AddFilesDialog'
import { ChatInputArea, ChatInputAreaProps } from './ChatInputArea'

vi.mock('../AddFilesDialog/AddFilesDialog', () => ({ AddFilesDialog: vi.fn() }))

const mockAddFilesDialog = vi.mocked(AddFilesDialog)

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
        refreshedDesign={props.refreshedDesign}
      />
    )
  }

  render(<Harness />)
  return { user, onSend }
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
})
