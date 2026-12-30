import {
  FileHandleAssociateType,
  instanceOfFileHandleAssociateType,
  type SynapseClient,
} from '@sage-bionetworks/synapse-client'
/** A presigned URL is returned as text when `redirect=false`; anything else means Synapse didn't give one */
function asUrl(value: unknown): string {
  if (typeof value !== 'string' || !URL.canParse(value)) {
    throw new Error('Synapse did not return a file URL')
  }
  return value
}

/** The presigned URL of a file handle the user owns */
export async function getFileHandleTemporaryUrl(
  client: SynapseClient,
  fileHandleId: string,
  signal?: AbortSignal,
): Promise<string> {
  return asUrl(
    await client.fileServicesClient.getFileV1FileHandleHandleIdUrl(
      { handleId: fileHandleId, redirect: false },
      { signal },
    ),
  )
}

/** The presigned URL of a file handle, authorized through the object it is attached to */
export async function getAssociatedFileUrl(
  client: SynapseClient,
  association: {
    fileHandleId: string
    associateObjectId: string
    associateObjectType: FileHandleAssociateType
  },
  signal?: AbortSignal,
): Promise<string> {
  return asUrl(
    await client.fileServicesClient.getFileV1FileId(
      {
        id: association.fileHandleId,
        fileAssociateId: association.associateObjectId,
        fileAssociateType: association.associateObjectType,
        redirect: false,
      },
      { signal },
    ),
  )
}

export function parseFileHandleAssociateType(
  value: string | null,
): FileHandleAssociateType | undefined {
  return value !== null && instanceOfFileHandleAssociateType(value)
    ? (value as FileHandleAssociateType)
    : undefined
}
