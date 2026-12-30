import { useGetStablePresignedUrl } from '@/synapse-queries/file/useFiles'
import { Link } from '@mui/material'
import { FileHandleAssociateType } from '@sage-bionetworks/synapse-types'
import { WikiPageAttachmentLink } from './useWikiPageAttachmentLinks'

const NO_PREVIEW = {
  fileHandleId: '',
  associateObjectId: '',
  associateObjectType: FileHandleAssociateType.WikiAttachment,
}

export type WikiAttachmentLinkProps = {
  attachment: WikiPageAttachmentLink
  /** Show the attachment's preview image, once it loads, instead of its name */
  showPreview: boolean
  className?: string
  imageClassName?: string
}

/** A link that downloads a wiki page attachment, showing its preview image or, without one, its name. */
export function WikiAttachmentLink({
  attachment: { fileHandle, downloadUrl, preview },
  showPreview,
  className,
  imageClassName,
}: WikiAttachmentLinkProps) {
  const previewImage = useGetStablePresignedUrl(preview ?? NO_PREVIEW, false, {
    enabled: showPreview && preview !== undefined,
  })
  const previewUrl = showPreview ? previewImage?.dataUrl : undefined
  return (
    <Link href={downloadUrl} className={className}>
      {previewUrl ? (
        <img
          className={imageClassName}
          src={previewUrl}
          alt={fileHandle.fileName}
        />
      ) : (
        fileHandle.fileName
      )}
    </Link>
  )
}
