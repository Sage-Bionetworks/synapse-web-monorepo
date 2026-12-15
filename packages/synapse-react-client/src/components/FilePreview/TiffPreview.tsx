import { useGetTiffPreviewPng } from '@/synapse-queries/file/useFiles'
import { calculateFriendlyFileSize } from '@/utils/functions/calculateFriendlyFileSize'
import { Alert } from '@mui/material'
import { SynapseSpinner } from '../LoadingScreen/LoadingScreen'
import { FilePreviewRendererProps } from './FilePreviewRendererProps'
import {
  isWithinPreviewSizeLimit,
  MAX_TIFF_PREVIEW_SIZE,
} from './previewLimits'

export const IMAGE_FAILED_TO_LOAD = 'Image failed to load: '

export function getTiffTooLargeMessage(contentSize: number | undefined) {
  return `The TIFF preview was not shown because the file size (${calculateFriendlyFileSize(contentSize)}) exceeds the maximum preview size (${calculateFriendlyFileSize(MAX_TIFF_PREVIEW_SIZE)})`
}

/**
 * Renders the first image of a TIFF file, which browsers cannot show natively, as a PNG.
 */
export default function TiffPreview(props: FilePreviewRendererProps) {
  const { fileHandle, fileHandleAssociation } = props
  const isWithinSizeLimit = isWithinPreviewSizeLimit(
    fileHandle,
    MAX_TIFF_PREVIEW_SIZE,
  )

  const { pngUrl, width, height, queryResult } = useGetTiffPreviewPng(
    fileHandleAssociation,
    { enabled: isWithinSizeLimit },
  )
  const { error } = queryResult

  if (!isWithinSizeLimit) {
    return (
      <Alert severity="error">
        {getTiffTooLargeMessage(fileHandle.contentSize)}
      </Alert>
    )
  }
  if (error) {
    return (
      <Alert severity="error">
        {IMAGE_FAILED_TO_LOAD}
        {error.message}
      </Alert>
    )
  }
  if (pngUrl == null) {
    return <SynapseSpinner />
  }
  return (
    <img
      alt=""
      src={pngUrl}
      width={width}
      height={height}
      style={{ maxWidth: '100%', height: 'auto' }}
    />
  )
}
