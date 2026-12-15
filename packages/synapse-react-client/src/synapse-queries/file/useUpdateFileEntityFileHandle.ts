import { invalidateAllQueriesForEntity } from '@/synapse-queries/QueryFilterUtils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  Entity as GeneratedEntity,
  FileHandleCopyResultFailureCodeEnum,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import { FileEntity } from '@sage-bionetworks/synapse-types'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'

export type UpdateFileEntityFileHandleVariables = {
  /** The entity to save, with any other changes (e.g. its name) already applied */
  fileEntity: FileEntity
  /** The file name the copied file handle gets */
  newFileName: string
  /** The content type the copied file handle gets */
  newContentType?: string
}

const FILE_HANDLE_COPY_FAILURE_STATUS: Record<
  FileHandleCopyResultFailureCodeEnum,
  number
> = {
  NOT_FOUND: 404,
  UNAUTHORIZED: 403,
}

export function getFileHandleCopyFailureMessage(
  failureCode?: FileHandleCopyResultFailureCodeEnum,
): string {
  return `The file could not be copied${failureCode ? ` (${failureCode})` : ''}.`
}

/**
 * Changes the file name and/or content type of a FileEntity's data file. File handles are immutable, so the file
 * handle is copied with the new values and the entity is updated to point to the copy.
 */
export function useUpdateFileEntityFileHandle(
  options?: Partial<
    UseMutationOptions<
      FileEntity,
      SynapseClientError,
      UpdateFileEntityFileHandleVariables
    >
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<
    FileEntity,
    SynapseClientError,
    UpdateFileEntityFileHandleVariables
  >({
    ...options,
    mutationFn: async ({ fileEntity, newFileName, newContentType }) => {
      const { copyResults = [] } =
        await synapseClient.fileServicesClient.postFileV1FilehandlesCopy({
          batchFileHandleCopyRequest: {
            copyRequests: [
              {
                originalFile: {
                  fileHandleId: fileEntity.dataFileHandleId,
                  associateObjectId: fileEntity.id,
                  associateObjectType: 'FileEntity',
                },
                newFileName,
                newContentType,
              },
            ],
          },
        })
      if (copyResults.length !== 1) {
        throw new SynapseClientError(
          500,
          'Copy file handle resulted in unexpected response list size.',
          'postFileV1FilehandlesCopy',
        )
      }
      const [{ failureCode, newFileHandle }] = copyResults
      if (failureCode || !newFileHandle?.id) {
        throw new SynapseClientError(
          failureCode ? FILE_HANDLE_COPY_FAILURE_STATUS[failureCode] : 500,
          getFileHandleCopyFailureMessage(failureCode),
          'postFileV1FilehandlesCopy',
        )
      }

      // The copy carries the file name, so an override on the entity would hide it
      const entity = {
        ...fileEntity,
        dataFileHandleId: newFileHandle.id,
        fileNameOverride: undefined,
      }
      const updatedEntity =
        await synapseClient.entityServicesClient.putRepoV1EntityId({
          id: fileEntity.id!,
          entity: entity as GeneratedEntity,
        })
      return updatedEntity as FileEntity
    },
    onSuccess: async (updatedEntity, variables, ...rest) => {
      const entityDataQueryKey = keyFactory.getEntityQueryKey(updatedEntity.id!)
      queryClient.setQueryData(entityDataQueryKey, updatedEntity)
      await invalidateAllQueriesForEntity(
        queryClient,
        keyFactory,
        updatedEntity.id!,
        entityDataQueryKey,
      )
      await options?.onSuccess?.(updatedEntity, variables, ...rest)
    },
  })
}
