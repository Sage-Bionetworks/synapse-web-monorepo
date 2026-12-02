import {
  getAllowedFileTypesLabel,
  getAttachmentLimitations,
  getContentTypeLabel,
} from './attachmentLabels'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from './constants'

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
})
