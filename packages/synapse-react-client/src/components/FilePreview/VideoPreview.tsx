import { useGetPresignedFileUrl } from '@/synapse-queries/file/useFiles'
import { Alert, Skeleton } from '@mui/material'
import SynapseVideoElement from '../widgets/SynapseVideoElement'
import { FilePreviewRendererProps } from './FilePreviewRendererProps'
import { PREVIEW_VIDEO_HEIGHT, PREVIEW_VIDEO_WIDTH } from './previewLimits'

// Shrinks the player below its nominal width in a narrow preview panel, keeping its aspect ratio
const videoStyle = { maxWidth: '100%', height: 'auto' }

/**
 * Plays a video file (mp4, ogg or webm).
 */
export default function VideoPreview(props: FilePreviewRendererProps) {
  const { fileHandleAssociation } = props

  // The player streams from the presigned URL, so the file is not downloaded up front
  const { data: videoUrl, error } = useGetPresignedFileUrl(
    fileHandleAssociation,
  )

  if (error) {
    return <Alert severity="error">{error.message}</Alert>
  }
  if (!videoUrl) {
    return (
      <Skeleton
        variant="rectangular"
        width={PREVIEW_VIDEO_WIDTH}
        height={PREVIEW_VIDEO_HEIGHT}
      />
    )
  }
  return (
    <SynapseVideoElement
      src={videoUrl}
      width={PREVIEW_VIDEO_WIDTH}
      height={PREVIEW_VIDEO_HEIGHT}
      style={videoStyle}
    />
  )
}
