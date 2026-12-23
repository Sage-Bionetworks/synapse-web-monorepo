import { getExtension } from '@/utils/ContentTypeUtils'
import { useWikiPageAttachmentLinks } from './useWikiPageAttachmentLinks'
import { WikiAttachmentLink } from './WikiAttachmentLink'

/** Extensions of the files whose previews are images, as SynapseWebClient recognized them */
const IMAGE_FILE_EXTENSIONS = new Set([
  'bmp',
  'gif',
  'jpe',
  'jpeg',
  'jpg',
  'pjpeg',
  'png',
])

export type MarkdownAttachmentPreviewProps = {
  fileName: string
}

/**
 * The `previewattachment` widget: an inline link that downloads a file attached to the wiki page. An image shows as
 * its preview; any other file as its name.
 */
export default function MarkdownAttachmentPreview({
  fileName,
}: MarkdownAttachmentPreviewProps) {
  const extension = getExtension(fileName)
  const isImage = extension !== null && IMAGE_FILE_EXTENSIONS.has(extension)
  const [attachment] = useWikiPageAttachmentLinks(fileName) ?? []
  if (!attachment) {
    return null
  }
  return <WikiAttachmentLink attachment={attachment} showPreview={isImage} />
}
