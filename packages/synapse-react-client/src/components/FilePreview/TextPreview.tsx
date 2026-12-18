import { Box } from '@mui/material'
import { FilePreviewRendererProps } from './FilePreviewRendererProps'
import PreviewTextLoader from './PreviewTextLoader'

/** Shows the start of a text file as-is; used for plain text previews and the content listing of a ZIP file. */
export default function TextPreview(props: FilePreviewRendererProps) {
  return (
    <PreviewTextLoader {...props}>
      {text => (
        <Box component="pre" sx={{ overflow: 'auto', whiteSpace: 'pre' }}>
          {text}
        </Box>
      )}
    </PreviewTextLoader>
  )
}
