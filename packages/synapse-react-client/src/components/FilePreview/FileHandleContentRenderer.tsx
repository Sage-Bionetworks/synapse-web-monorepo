import { useGetPresignedUrlContent } from '@/synapse-queries/file/useFiles'
import { Alert } from '@mui/material'
import { BatchFileRequest } from '@sage-bionetworks/synapse-types'
import { lazy, Suspense, useMemo } from 'react'
import { SynapseSpinner } from '../LoadingScreen/LoadingScreen'
import CodePreview from './CodePreview'
import DelimitedTextPreview from './DelimitedTextPreview'
import { FilePreviewRendererProps } from './FilePreviewRendererProps'
import HtmlPreview from './HtmlPreview/HtmlPreview'
import ImagePreview from './ImagePreview'
import MarkdownPreview from './MarkdownPreview'
import PdfPreview from './PdfPreview'
import {
  getHtmlPreviewTooLargeText,
  isWithinPreviewSizeLimit,
  MAX_HTML_PREVIEW_SIZE,
} from './previewLimits'
import { PreviewRendererType } from './PreviewRendererType'
import TextPreview from './TextPreview'
import TiffPreview from './TiffPreview'
import VideoPreview from './VideoPreview'

// Loaded on first use so the notebook stylesheet stays out of the chunks of every other preview
const NotebookPreview = lazy(() => import('./NotebookPreview'))

/**
 * Downloads a file handle's contents as text and renders it as sanitized HTML.
 */
function HtmlPreviewLoader(props: FilePreviewRendererProps) {
  const { fileHandle, fileHandleAssociation } = props
  const exceedsMaxSize = !isWithinPreviewSizeLimit(
    fileHandle,
    MAX_HTML_PREVIEW_SIZE,
  )

  const batchFileRequest: BatchFileRequest = useMemo(
    () => ({
      requestedFiles: [fileHandleAssociation],
      includePreSignedURLs: true,
      includeFileHandles: false,
      includePreviewPreSignedURLs: false,
    }),
    [fileHandleAssociation],
  )

  const { data: content, isLoading } = useGetPresignedUrlContent(
    fileHandle,
    batchFileRequest,
    MAX_HTML_PREVIEW_SIZE,
    { throwOnError: true, enabled: !exceedsMaxSize },
  )

  if (exceedsMaxSize) {
    return (
      <Alert severity="error">
        {getHtmlPreviewTooLargeText(fileHandle.contentSize)}
      </Alert>
    )
  }

  if (isLoading) {
    return <SynapseSpinner />
  }

  return (
    <HtmlPreview rawHtml={content!} createdByUserId={fileHandle.createdBy} />
  )
}

export type FileHandleContentRendererProps = FilePreviewRendererProps & {
  /** Informs how to render the file data */
  previewType: PreviewRendererType
}

/**
 * Renders the contents of a file handle. Each supported preview type is responsible for retrieving the file data in
 * whichever form it needs.
 */
export default function FileHandleContentRenderer(
  props: FileHandleContentRendererProps,
) {
  const { previewType, ...rendererProps } = props

  switch (previewType) {
    case PreviewRendererType.PLAINTEXT:
    case PreviewRendererType.ZIP:
      return <TextPreview {...rendererProps} />
    case PreviewRendererType.CODE:
      return <CodePreview {...rendererProps} />
    case PreviewRendererType.MARKDOWN:
      return <MarkdownPreview {...rendererProps} />
    case PreviewRendererType.CSV:
      return <DelimitedTextPreview {...rendererProps} delimiter="," />
    case PreviewRendererType.TAB:
      return <DelimitedTextPreview {...rendererProps} delimiter={'\t'} />
    case PreviewRendererType.IMAGE:
      return <ImagePreview {...rendererProps} />
    case PreviewRendererType.TIFF:
      return <TiffPreview {...rendererProps} />
    case PreviewRendererType.VIDEO:
      return <VideoPreview {...rendererProps} />
    case PreviewRendererType.HTML:
      return <HtmlPreviewLoader {...rendererProps} />
    case PreviewRendererType.IPYNB:
      return (
        <Suspense fallback={<SynapseSpinner />}>
          <NotebookPreview {...rendererProps} />
        </Suspense>
      )
    case PreviewRendererType.PDF:
      return <PdfPreview {...rendererProps} />
    case PreviewRendererType.NONE:
      return null
    default: {
      const unhandledType: never = previewType
      throw new Error(`Unhandled preview type: ${String(unhandledType)}`)
    }
  }
}
