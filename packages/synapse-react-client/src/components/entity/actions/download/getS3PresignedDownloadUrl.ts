import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { ExternalObjectStoreFileHandle } from '@sage-bionetworks/synapse-types'

/** How long a presigned download link stays valid */
export const S3_PRESIGNED_DOWNLOAD_URL_EXPIRES_IN_SECONDS = 200

export type S3Credentials = {
  accessKeyId: string
  secretAccessKey: string
}

/**
 * Signs, in the browser, a link that downloads a file in an S3-compatible bucket that Synapse cannot read.
 * The keys sign the link locally; they are never sent to Synapse.
 */
export function getS3PresignedDownloadUrl(
  fileHandle: Pick<
    ExternalObjectStoreFileHandle,
    'endpointUrl' | 'bucket' | 'fileKey' | 'fileName'
  >,
  { accessKeyId, secretAccessKey }: S3Credentials,
): Promise<string> {
  // Object stores other than AWS ignore the region, but SigV4 requires one.
  const client = new S3Client({
    endpoint: fileHandle.endpointUrl,
    region: 'us-east-1',
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
  })
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: fileHandle.bucket,
      Key: fileHandle.fileKey,
      ResponseContentDisposition: `attachment; filename="${fileHandle.fileName}"`,
    }),
    { expiresIn: S3_PRESIGNED_DOWNLOAD_URL_EXPIRES_IN_SECONDS },
  )
}
