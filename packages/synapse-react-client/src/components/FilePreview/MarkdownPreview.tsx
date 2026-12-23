import MarkdownSynapse from '@/components/Markdown/MarkdownSynapse'
import { FilePreviewRendererProps } from './FilePreviewRendererProps'
import PreviewTextLoader from './PreviewTextLoader'

/** Renders the start of a Markdown file as Synapse Markdown. */
export default function MarkdownPreview(props: FilePreviewRendererProps) {
  return (
    <PreviewTextLoader {...props}>
      {text => <MarkdownSynapse markdown={text} />}
    </PreviewTextLoader>
  )
}
