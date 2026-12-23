import { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import { Stack } from '@mui/material'
import { FileHandle } from '@sage-bionetworks/synapse-types'
import { Dispatch, ReactNode, SetStateAction, useCallback } from 'react'
import { useWikiAttachmentFileHandles } from '../../attachments/useWikiAttachmentFileHandles'
import { WikiAttachmentsList } from '../../attachments/WikiAttachmentsList'
import {
  WikiAttachmentUpload,
  WikiAttachmentUploadProps,
} from '../../attachments/WikiAttachmentUpload'

export const UNABLE_TO_INSERT_ATTACHMENT_MESSAGE =
  'Unable to insert attachment.'

/** What the user did with the page's attachments in a widget dialog */
export type WikiAttachmentChoice = {
  /** The existing attachment picked in the list */
  selectedFileName?: string
  /** The file uploaded in the dialog, which takes the place of the list */
  uploaded?: Pick<FileHandle, 'id' | 'fileName'>
  /** File handles of the attachments removed from the list */
  removedIds: string[]
}

// Until the user picks one, the list shows the first attachment still listed as selected.
function useSelectedAttachmentFileName(
  wikiPage: WikiPageReference,
  choice: WikiAttachmentChoice,
  enabled = true,
): string | undefined {
  const { fileNames } = useWikiAttachmentFileHandles({
    wikiPage,
    pendingRemovedIds: choice.removedIds,
    enabled,
  })
  return choice.selectedFileName ?? fileNames[0]
}

/**
 * The file name a widget should show: the uploaded file's, else the attachment selected in the list.
 * `enabled` false skips reading the page's attachments, for dialogs not showing the chooser.
 */
export function useChosenAttachmentFileName(
  wikiPage: WikiPageReference,
  choice: WikiAttachmentChoice,
  enabled = true,
): string | undefined {
  const selectedFileName = useSelectedAttachmentFileName(
    wikiPage,
    choice,
    enabled,
  )
  return choice.uploaded?.fileName ?? selectedFileName
}

export type WikiAttachmentChooserProps = {
  wikiPage: WikiPageReference
  choice: WikiAttachmentChoice
  onChange: Dispatch<SetStateAction<WikiAttachmentChoice>>
} & Pick<WikiAttachmentUploadProps, 'buttonText' | 'accept' | 'validateFile'>

/**
 * Picks one of the page's attachments, removes some, or uploads a new one, as SynapseWebClient's Image and Attachment
 * editors did. The list is hidden once a file is uploaded.
 */
export function WikiAttachmentChooser(
  props: WikiAttachmentChooserProps,
): ReactNode {
  const { wikiPage, choice, onChange, buttonText, accept, validateFile } = props
  const selectedFileName = useSelectedAttachmentFileName(wikiPage, choice)
  const onSelect = useCallback(
    (selectedFileName: string | undefined) =>
      onChange(current => ({ ...current, selectedFileName })),
    [onChange],
  )
  return (
    <Stack sx={{ gap: 2 }}>
      {!choice.uploaded && (
        <WikiAttachmentsList
          wikiPage={wikiPage}
          pendingRemovedIds={choice.removedIds}
          selectedFileName={selectedFileName}
          onSelect={onSelect}
          onRemove={fileHandleIds =>
            onChange(current => ({
              ...current,
              removedIds: [...current.removedIds, ...fileHandleIds],
            }))
          }
        />
      )}
      <WikiAttachmentUpload
        buttonText={buttonText}
        accept={accept}
        validateFile={validateFile}
        onUploaded={uploaded => onChange(current => ({ ...current, uploaded }))}
      />
    </Stack>
  )
}
