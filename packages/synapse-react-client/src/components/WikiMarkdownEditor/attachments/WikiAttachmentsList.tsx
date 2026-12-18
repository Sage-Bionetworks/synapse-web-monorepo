import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import Close from '@mui/icons-material/Close'
import {
  FormControlLabel,
  IconButton,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material'
import { useId } from 'react'
import { useWikiAttachmentFileHandles } from './useWikiAttachmentFileHandles'

export const NO_ATTACHMENTS_MESSAGE = 'No attachments.'

export type WikiAttachmentsListProps = {
  wikiPage: WikiPageReference
  /** IDs of saved attachments removed in this edit session but not yet saved */
  pendingRemovedIds: readonly string[]
  /** The attachment shown as picked; the parent defaults it to the first of `useWikiAttachmentFileHandles`' file names */
  selectedFileName?: string
  /** Called with the attachment the user picks, or with `undefined` when the user removes the picked one */
  onSelect: (fileName: string | undefined) => void
  /** Called with the IDs of every file handle that has the file name the user removed */
  onRemove: (fileHandleIds: string[]) => void
}

/**
 * The attachments of a wiki page being edited, one per file name, to pick one of or remove.
 */
export function WikiAttachmentsList({
  wikiPage,
  pendingRemovedIds,
  selectedFileName,
  onSelect,
  onRemove,
}: WikiAttachmentsListProps) {
  const radioGroupName = useId()
  const { fileNames, fileHandleIdsByFileName, isLoading, error } =
    useWikiAttachmentFileHandles({ wikiPage, pendingRemovedIds })

  if (isLoading) {
    return <SynapseSpinner />
  }
  if (error) {
    return <ErrorBanner error={error} />
  }
  if (fileNames.length === 0) {
    return <Typography>{NO_ATTACHMENTS_MESSAGE}</Typography>
  }

  function removeAttachment(fileName: string) {
    onRemove(fileHandleIdsByFileName.get(fileName)!)
    if (fileName === selectedFileName) {
      onSelect(undefined)
    }
  }

  return (
    <RadioGroup
      aria-label="Attachments"
      name={radioGroupName}
      value={selectedFileName ?? null}
      onChange={(_event, fileName) => onSelect(fileName)}
    >
      {fileNames.map(fileName => (
        <Stack key={fileName} direction="row" sx={{ alignItems: 'center' }}>
          <FormControlLabel
            value={fileName}
            control={<Radio />}
            label={fileName}
          />
          <IconButton
            size="small"
            aria-label={`Remove ${fileName}`}
            onClick={() => removeAttachment(fileName)}
          >
            <Close fontSize="small" />
          </IconButton>
        </Stack>
      ))}
    </RadioGroup>
  )
}
