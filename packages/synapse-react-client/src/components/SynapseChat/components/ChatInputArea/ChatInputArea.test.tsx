import { mockChatAttachment } from '@/mocks/chat/mockChat'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from '../../utils/constants'
import { ChatAttachment } from '../../utils/types'
import { ChatInputArea, ChatInputAreaProps } from './ChatInputArea'

function renderChatInputArea(
  props: Partial<
    Omit<
      ChatInputAreaProps,
      'value' | 'onValueChange' | 'attachments' | 'onRemoveAttachment'
    >
  > & {
    initialValue?: string
    initialAttachments?: ChatAttachment[]
  } = {},
) {
  const user = userEvent.setup()
  const onSend = vi.fn()
  const onAddFilesClick = vi.fn()

  function Harness() {
    const [value, setValue] = useState(props.initialValue ?? '')
    const [attachments, setAttachments] = useState(
      props.initialAttachments ?? [],
    )
    return (
      <ChatInputArea
        value={value}
        onValueChange={setValue}
        attachments={attachments}
        onRemoveAttachment={fileHandleId =>
          setAttachments(prev =>
            prev.filter(a => a.fileHandleId !== fileHandleId),
          )
        }
        onSend={onSend}
        canSend={props.canSend ?? true}
        canEditAttachments={props.canEditAttachments}
        placeholder={props.placeholder}
        allowAttachments={props.allowAttachments}
        attachmentPolicy={
          props.attachmentPolicy ?? DEFAULT_CHAT_ATTACHMENT_POLICY
        }
        onAddFilesClick={onAddFilesClick}
        refreshedDesign={props.refreshedDesign}
      />
    )
  }

  render(<Harness />, { wrapper: createWrapper() })
  return { user, onSend, onAddFilesClick }
}

describe('ChatInputArea', () => {
  it('sends when Enter is pressed without Shift', async () => {
    const { user, onSend } = renderChatInputArea()

    await user.type(screen.getByRole('textbox'), 'hello{Enter}')

    expect(onSend).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('textbox')).toHaveValue('hello')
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

  it('disables the send button when a message cannot be sent', () => {
    renderChatInputArea({ initialValue: 'hello', canSend: false })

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

  it('names the listed file types in the Add files tooltip', async () => {
    const { user } = renderChatInputArea({
      allowAttachments: true,
      attachmentPolicy: {
        ...DEFAULT_CHAT_ATTACHMENT_POLICY,
        listedContentTypes: ['application/pdf', 'text/csv'],
      },
    })

    await user.hover(screen.getByRole('button', { name: 'Add files' }))

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Upload files (pdf, csv)',
    )
  })

  it('asks the caller to add files when the Add files button is clicked', async () => {
    const { user, onAddFilesClick } = renderChatInputArea({
      allowAttachments: true,
    })

    await user.click(screen.getByRole('button', { name: 'Add files' }))

    expect(onAddFilesClick).toHaveBeenCalledTimes(1)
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

  it('hides the attachment strip and the add-files button when allowAttachments is false', () => {
    renderChatInputArea({
      allowAttachments: false,
      initialAttachments: [mockChatAttachment({ fileName: 'report.pdf' })],
    })

    expect(
      screen.queryByRole('button', { name: 'Add files' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('report.pdf')).not.toBeInTheDocument()
  })

  it('removing an attachment chip does not submit the message, even with text present', async () => {
    const { user, onSend } = renderChatInputArea({
      initialValue: 'hello',
      allowAttachments: true,
      initialAttachments: [mockChatAttachment({ fileName: 'report.pdf' })],
    })

    await user.click(screen.getByRole('button', { name: 'Remove report.pdf' }))

    expect(screen.queryByText('report.pdf')).not.toBeInTheDocument()
    expect(onSend).not.toHaveBeenCalled()
  })

  it('does not let attachments be added or removed when canEditAttachments is false', () => {
    renderChatInputArea({
      allowAttachments: true,
      canEditAttachments: false,
      initialAttachments: [mockChatAttachment({ fileName: 'report.pdf' })],
    })

    expect(screen.getByRole('button', { name: 'Add files' })).toBeDisabled()
    expect(screen.getByText('report.pdf')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Remove report.pdf' }),
    ).not.toBeInTheDocument()
  })
})
