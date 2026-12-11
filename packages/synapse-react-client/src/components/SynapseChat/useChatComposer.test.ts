import { mockChatAttachment } from '@/mocks/chat/mockChat'
import { act, renderHook } from '@testing-library/react'
import {
  ChatComposer,
  OutgoingMessage,
  useChatComposer,
} from './useChatComposer'

type ComposerResult = { current: ChatComposer }

function renderComposer({ isBusy = false } = {}) {
  return renderHook(({ isBusy }) => useChatComposer(isBusy), {
    initialProps: { isBusy },
  })
}

function attachFile(result: ComposerResult, fileName: string) {
  const attachment = mockChatAttachment({ fileName })
  act(() => result.current.addFilesDialogProps.onAttachmentUploaded(attachment))
  return attachment
}

function startUpload(result: ComposerResult) {
  act(() =>
    result.current.addFilesDialogProps.onUploadStateChange?.('UPLOADING'),
  )
}

function prepareSend(result: ComposerResult, message: string) {
  let outgoing: OutgoingMessage | undefined
  act(() => {
    outgoing = result.current.prepareSend(message)
  })
  return outgoing
}

describe('useChatComposer', () => {
  it.each([
    {
      isBusy: false,
      isUploading: false,
      canSend: true,
      canEditAttachments: true,
    },
    {
      isBusy: false,
      isUploading: true,
      canSend: false,
      canEditAttachments: true,
    },
    {
      isBusy: true,
      isUploading: false,
      canSend: false,
      canEditAttachments: false,
    },
    {
      isBusy: true,
      isUploading: true,
      canSend: false,
      canEditAttachments: false,
    },
  ])(
    'has canSend $canSend and canEditAttachments $canEditAttachments when isBusy is $isBusy and a file uploading is $isUploading',
    ({ isBusy, isUploading, canSend, canEditAttachments }) => {
      const { result } = renderComposer({ isBusy })
      if (isUploading) {
        startUpload(result)
      }

      expect(result.current.canSend).toBe(canSend)
      expect(result.current.canEditAttachments).toBe(canEditAttachments)
    },
  )

  it('can send again once the upload completes', () => {
    const { result } = renderComposer()
    startUpload(result)

    act(() =>
      result.current.addFilesDialogProps.onUploadStateChange?.('COMPLETE'),
    )

    expect(result.current.canSend).toBe(true)
  })

  it('prepares the trimmed message with the attachments, keeps both in the composer, and gives the next message a new Add files dialog', () => {
    const { result } = renderComposer()
    const attachment = attachFile(result, 'report.pdf')
    act(() => result.current.setText('  hello  '))
    const dialogKey = result.current.addFilesDialogKey

    const outgoing = prepareSend(result, result.current.text)

    expect(outgoing).toEqual({ message: 'hello', attachments: [attachment] })
    expect(result.current.text).toBe('  hello  ')
    expect(result.current.attachments).toEqual([attachment])
    expect(result.current.addFilesDialogKey).not.toBe(dialogKey)
  })

  it.each([
    { reason: 'is blank', message: '   ', isBusy: false, isUploading: false },
    {
      reason: 'is on its way',
      message: 'hello',
      isBusy: true,
      isUploading: false,
    },
    {
      reason: 'is uploading',
      message: 'hello',
      isBusy: false,
      isUploading: true,
    },
  ])(
    'does not prepare a message while it $reason, and keeps the Add files dialog',
    ({ message, isBusy, isUploading }) => {
      const { result } = renderComposer({ isBusy })
      if (isUploading) {
        startUpload(result)
      }
      const dialogKey = result.current.addFilesDialogKey

      expect(prepareSend(result, message)).toBeUndefined()
      expect(result.current.addFilesDialogKey).toBe(dialogKey)
    },
  )

  it('clears a sent message and its attachments from the composer', () => {
    const { result } = renderComposer()
    attachFile(result, 'report.pdf')
    act(() => result.current.setText('hello '))
    const outgoing = prepareSend(result, result.current.text)!

    act(() => result.current.clearSentMessage(outgoing))

    expect(result.current.text).toBe('')
    expect(result.current.attachments).toEqual([])
  })

  it('keeps text edited after the message was prepared', () => {
    const { result } = renderComposer()
    act(() => result.current.setText('hello'))
    const outgoing = prepareSend(result, result.current.text)!

    act(() => result.current.setText('hello again'))
    act(() => result.current.clearSentMessage(outgoing))

    expect(result.current.text).toBe('hello again')
  })

  // While a message waits for its session, the chat's handle and the empty state's upload widget
  // can still attach files, which go with the next message
  it('keeps files attached after the message was prepared, and clears only the sent ones', () => {
    const { result } = renderComposer()
    const report = attachFile(result, 'report.pdf')
    act(() => result.current.setText('hello'))
    const outgoing = prepareSend(result, result.current.text)!

    const notes = attachFile(result, 'notes.txt')
    act(() => result.current.clearSentMessage(outgoing))

    expect(outgoing.attachments).toEqual([report])
    expect(result.current.attachments).toEqual([notes])
  })

  it('attaches uploaded files, counts them for the Add files dialog, and removes them', () => {
    const { result } = renderComposer()
    const report = attachFile(result, 'report.pdf')
    const notes = attachFile(result, 'notes.txt')

    expect(result.current.attachments).toEqual([report, notes])
    expect(result.current.addFilesDialogProps.currentAttachmentCount).toBe(2)

    act(() => result.current.removeAttachment(report.fileHandleId))

    expect(result.current.attachments).toEqual([notes])
    expect(result.current.addFilesDialogProps.currentAttachmentCount).toBe(1)
  })

  it('opens the Add files dialog with the given options, and closes it', () => {
    const { result } = renderComposer()
    expect(result.current.addFilesDialogProps.open).toBe(false)

    act(() =>
      result.current.openAddFilesDialog({ title: 'Send Files to Curie' }),
    )

    expect(result.current.addFilesDialogProps).toMatchObject({
      open: true,
      title: 'Send Files to Curie',
    })

    act(() => result.current.addFilesDialogProps.onClose())

    expect(result.current.addFilesDialogProps.open).toBe(false)
  })
})
