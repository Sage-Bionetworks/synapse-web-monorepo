import { useGetNotebookPreviewHtml } from '@/synapse-queries/file/useFiles'
import { Alert } from '@mui/material'
import { useMemo } from 'react'
import { SynapseSpinner } from '../LoadingScreen/LoadingScreen'
import { FilePreviewRendererProps } from './FilePreviewRendererProps'
import HtmlPreview from './HtmlPreview/HtmlPreview'
import { wrapNotebookHtml } from './notebookCss'
import {
  getHtmlPreviewTooLargeText,
  isWithinPreviewSizeLimit,
  MAX_HTML_PREVIEW_SIZE,
} from './previewLimits'

/**
 * Renders a Jupyter notebook (.ipynb) as HTML converted by the stack's nbconvert service.
 */
export default function NotebookPreview(props: FilePreviewRendererProps) {
  const { fileHandle, fileHandleAssociation } = props
  const isWithinSizeLimit = isWithinPreviewSizeLimit(
    fileHandle,
    MAX_HTML_PREVIEW_SIZE,
  )

  const { data: convertedHtml, error } = useGetNotebookPreviewHtml(
    fileHandleAssociation,
    { enabled: isWithinSizeLimit },
  )
  const notebookHtml = useMemo(
    () => (convertedHtml == null ? undefined : wrapNotebookHtml(convertedHtml)),
    [convertedHtml],
  )

  if (!isWithinSizeLimit) {
    return (
      <Alert severity="error">
        {getHtmlPreviewTooLargeText(fileHandle.contentSize)}
      </Alert>
    )
  }
  if (error) {
    return <Alert severity="error">{error.message}</Alert>
  }
  if (notebookHtml == null) {
    return <SynapseSpinner />
  }
  return (
    <HtmlPreview
      rawHtml={notebookHtml}
      createdByUserId={fileHandle.createdBy}
    />
  )
}
