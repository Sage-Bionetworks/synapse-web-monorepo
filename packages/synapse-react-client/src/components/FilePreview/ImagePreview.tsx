import { useGetStablePresignedUrl } from '@/synapse-queries/file/useFiles'
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  Skeleton,
} from '@mui/material'
import { useState } from 'react'
import { FilePreviewRendererProps } from './FilePreviewRendererProps'
import {
  PREVIEW_IMAGE_GC_TIME_MS,
  PREVIEW_PLACEHOLDER_HEIGHT,
} from './previewLimits'

export const IMAGE_PREVIEW_ERROR = 'Unable to load image preview'
export const SHOW_FULL_SCREEN_LABEL = 'Show the image full screen'
export const FULL_SCREEN_DIALOG_LABEL = 'Image full screen'

const imageStyle = { display: 'block', maxWidth: '100%', maxHeight: '100%' }

/**
 * Renders an image file. Clicking the image shows it full screen; clicking it there, or Close, returns.
 */
export default function ImagePreview(props: FilePreviewRendererProps) {
  const { fileHandleAssociation } = props
  const [isFullScreen, setIsFullScreen] = useState(false)
  const [failedToRender, setFailedToRender] = useState(false)

  // The file is fetched into an object URL so the presigned URL, which expires, is never the image's source
  const stablePresignedUrl = useGetStablePresignedUrl(
    fileHandleAssociation,
    false,
    { gcTime: PREVIEW_IMAGE_GC_TIME_MS },
  )
  const imageUrl = stablePresignedUrl?.dataUrl
  const fetchError = stablePresignedUrl?.queryResult.error

  if (fetchError || failedToRender) {
    return <Alert severity="error">{IMAGE_PREVIEW_ERROR}</Alert>
  }
  if (!imageUrl) {
    return (
      <Skeleton
        variant="rectangular"
        width="100%"
        height={PREVIEW_PLACEHOLDER_HEIGHT}
      />
    )
  }

  const closeFullScreen = () => setIsFullScreen(false)
  return (
    <>
      <ButtonBase
        aria-label={SHOW_FULL_SCREEN_LABEL}
        onClick={() => setIsFullScreen(true)}
        sx={{ display: 'block', maxWidth: '100%' }}
      >
        <img
          alt=""
          src={imageUrl}
          style={imageStyle}
          onError={() => setFailedToRender(true)}
        />
      </ButtonBase>
      <Dialog
        fullScreen
        open={isFullScreen}
        onClose={closeFullScreen}
        slotProps={{ paper: { 'aria-label': FULL_SCREEN_DIALOG_LABEL } }}
      >
        <DialogContent>
          {/* The full screen image is a second way to close, like GWT's; Close is the accessible one */}
          <Box onClick={closeFullScreen} sx={{ cursor: 'pointer' }}>
            <img alt="" src={imageUrl} style={imageStyle} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" onClick={closeFullScreen}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
