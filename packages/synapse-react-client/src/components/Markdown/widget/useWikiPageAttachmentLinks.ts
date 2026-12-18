import { useWikiContext } from '@/components/Markdown/SynapseWikiContext'
import { getPortalFileHandleServletUrl } from '@/synapse-client/SynapseClient'
import { implementsCloudProviderFileHandleInterface } from '@/utils/types/IsType'
import {
  FileHandle,
  FileHandleAssociateType,
  FileHandleAssociation,
} from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'

export type WikiPageAttachmentLink = {
  fileHandle: FileHandle
  /** A stable link that downloads the attachment */
  downloadUrl: string
  /** The preview Synapse generated for the attachment, if it has one */
  preview?: FileHandleAssociation
}

/**
 * The attachments of the wiki page in view, without the previews Synapse generated for them, each with a download
 * link and its preview, if any. Undefined until the page's attachments have loaded.
 *
 * @param fileName if set, only the attachment with this name
 */
export function useWikiPageAttachmentLinks(
  fileName?: string,
): WikiPageAttachmentLink[] | undefined {
  const { wikiId, wikiPage, fileHandles } = useWikiContext()
  const wikiPageId = wikiId ?? wikiPage?.id
  return useMemo(() => {
    if (!wikiPageId || !fileHandles) {
      return undefined
    }
    return fileHandles.list
      .filter(
        fileHandle =>
          !(
            implementsCloudProviderFileHandleInterface(fileHandle) &&
            fileHandle.isPreview
          ) &&
          (fileName === undefined || fileHandle.fileName === fileName),
      )
      .map(fileHandle => {
        const previewId =
          implementsCloudProviderFileHandleInterface(fileHandle) &&
          fileHandle.previewId
        return {
          fileHandle,
          downloadUrl: getPortalFileHandleServletUrl(
            fileHandle.id,
            wikiPageId,
            FileHandleAssociateType.WikiAttachment,
          ),
          // Synapse lists an attachment's preview among the page's attachments, so the page grants access to it
          preview: previewId
            ? {
                fileHandleId: previewId,
                associateObjectId: wikiPageId,
                associateObjectType: FileHandleAssociateType.WikiAttachment,
              }
            : undefined,
        }
      })
  }, [wikiPageId, fileHandles, fileName])
}
