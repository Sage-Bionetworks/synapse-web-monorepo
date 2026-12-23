import { useGetPreviewText } from '@/synapse-queries/file/useFiles'
import { Alert, Skeleton } from '@mui/material'
import { ReactNode } from 'react'
import { FilePreviewRendererProps } from './FilePreviewRendererProps'
import { PREVIEW_PLACEHOLDER_HEIGHT } from './previewLimits'

export const getPreviewDownloadFailedText = (name: string) =>
  `Unable to directly download a preview for ${name}`

export type PreviewTextLoaderProps = FilePreviewRendererProps & {
  /** Renders the preview text once it has loaded */
  children: (text: string) => ReactNode
}

/** Downloads the text a preview shows, rendering a placeholder while it loads and an alert if it cannot be loaded. */
export default function PreviewTextLoader(props: PreviewTextLoaderProps) {
  const { fileHandle, fileHandleAssociation, entityName, children } = props
  const { data: text, error } = useGetPreviewText(fileHandleAssociation)

  if (error) {
    return (
      <Alert severity="error">
        {error.message ||
          getPreviewDownloadFailedText(entityName ?? fileHandle.fileName)}
      </Alert>
    )
  }
  if (text == null) {
    return (
      <Skeleton
        variant="rectangular"
        width="100%"
        height={PREVIEW_PLACEHOLDER_HEIGHT}
      />
    )
  }
  return children(text)
}
