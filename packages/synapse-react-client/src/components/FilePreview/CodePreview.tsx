import MarkdownCodeBlock from '@/components/Markdown/MarkdownCodeBlock'
import { FilePreviewRendererProps } from './FilePreviewRendererProps'
import PreviewTextLoader from './PreviewTextLoader'

/** Shows the start of a source code file in a code block with a copy button. */
export default function CodePreview(props: FilePreviewRendererProps) {
  return (
    <PreviewTextLoader {...props}>
      {text => (
        <MarkdownCodeBlock code={text}>
          <code>{text}</code>
        </MarkdownCodeBlock>
      )}
    </PreviewTextLoader>
  )
}
