import { FileSelectionErrorReason } from '@/components/file/upload/validateFileSelection'
import {
  AttachmentErrorMessage,
  getAllowedFileTypesLabel,
  getAttachmentErrorMessage,
  getAttachmentLimitations,
  getContentTypeLabel,
} from './attachmentLabels'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from './constants'
import { ChatAttachmentPolicy } from './types'

describe('attachmentLabels', () => {
  it('describes the default policy, which matches the backend', () => {
    expect(getAttachmentLimitations(DEFAULT_CHAT_ATTACHMENT_POLICY)).toEqual([
      '20 files maximum, up to 100 MB per file',
      'Allowed file types: pdf, json, txt, csv, tsv',
    ])
  })

  it('names only the listed content types, in their listed order', () => {
    expect(
      getAllowedFileTypesLabel({
        ...DEFAULT_CHAT_ATTACHMENT_POLICY,
        listedContentTypes: ['text/csv', 'application/pdf'],
      }),
    ).toBe('csv, pdf')
  })

  it.each(DEFAULT_CHAT_ATTACHMENT_POLICY.acceptedContentTypes)(
    'has a label for the accepted type %s',
    contentType => {
      expect(getContentTypeLabel(contentType)).not.toBe('FILE')
    },
  )

  it.each([undefined, '', 'image/png'])(
    'labels the content type %j as FILE',
    contentType => {
      expect(getContentTypeLabel(contentType)).toBe('FILE')
    },
  )

  describe('getAttachmentErrorMessage', () => {
    const tenFilePolicy: ChatAttachmentPolicy = {
      ...DEFAULT_CHAT_ATTACHMENT_POLICY,
      maxAttachments: 10,
      listedContentTypes: [
        'application/pdf',
        'text/csv',
        'text/tab-separated-values',
        'text/plain',
      ],
    }

    it.each<[FileSelectionErrorReason, AttachmentErrorMessage]>([
      [
        'unsupportedType',
        {
          title: 'Invalid file format',
          detail: 'Allowed file types: pdf, csv, tsv, txt',
        },
      ],
      [
        'tooManyFiles',
        {
          title: 'Too many files',
          detail: '10 files maximum, up to 100 MB per file',
        },
      ],
      [
        'fileTooLarge',
        {
          title: 'File is too large',
          detail: '10 files maximum, up to 100 MB per file',
        },
      ],
    ])(
      'titles a %s error and states the limit it breaks',
      (reason, expected) => {
        expect(getAttachmentErrorMessage(reason, tenFilePolicy)).toEqual(
          expected,
        )
      },
    )
  })
})
