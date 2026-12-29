import { useGetWikiAttachments } from '@/synapse-queries/wiki/useWiki'
import { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import { implementsCloudProviderFileHandleInterface } from '@/utils/types/IsType'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { useMemo } from 'react'

export type UseWikiAttachmentFileHandlesArgs = {
  wikiPage: WikiPageReference
  /** IDs of saved attachments removed in this edit session but not yet saved */
  pendingRemovedIds: readonly string[]
  /** Whether to fetch the attachments; defaults to true */
  enabled?: boolean
}

export type UseWikiAttachmentFileHandlesResult = {
  /** The file names of the attachments that remain, in the page's order */
  fileNames: string[]
  /** The IDs of the file handles with each file name, which widget markup cannot tell apart */
  fileHandleIdsByFileName: ReadonlyMap<string, string[]>
  isLoading: boolean
  error: SynapseClientError | null
}

/**
 * The saved attachments of a wiki page being edited, less the ones removed in the edit session, one entry per file
 * name. Preview file handles, which Synapse generates for some attachments, are left out.
 */
export function useWikiAttachmentFileHandles({
  wikiPage,
  pendingRemovedIds,
  enabled = true,
}: UseWikiAttachmentFileHandlesArgs): UseWikiAttachmentFileHandlesResult {
  const { data, isLoading, error } = useGetWikiAttachments(wikiPage, {
    enabled,
  })

  const savedAttachments = data?.list
  const fileHandleIdsByFileName = useMemo(() => {
    const removedIds = new Set(pendingRemovedIds)
    const idsByFileName = new Map<string, string[]>()
    for (const fileHandle of savedAttachments ?? []) {
      const isPreview =
        implementsCloudProviderFileHandleInterface(fileHandle) &&
        fileHandle.isPreview
      if (!removedIds.has(fileHandle.id) && !isPreview) {
        const { fileName, id } = fileHandle
        idsByFileName.set(fileName, [
          ...(idsByFileName.get(fileName) ?? []),
          id,
        ])
      }
    }
    return idsByFileName
  }, [savedAttachments, pendingRemovedIds])

  const fileNames = useMemo(
    () => [...fileHandleIdsByFileName.keys()],
    [fileHandleIdsByFileName],
  )

  return { fileNames, fileHandleIdsByFileName, isLoading, error }
}
