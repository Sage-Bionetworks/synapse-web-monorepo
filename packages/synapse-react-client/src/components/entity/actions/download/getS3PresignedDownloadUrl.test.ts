import { mockExternalObjectStoreFileHandle } from '@/mocks/mock_file_handle'
import {
  getS3PresignedDownloadUrl,
  S3_PRESIGNED_DOWNLOAD_URL_EXPIRES_IN_SECONDS,
} from './getS3PresignedDownloadUrl'

describe('getS3PresignedDownloadUrl', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-01-02T03:04:05Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('signs a path-style GET link for the object that downloads it under its file name', async () => {
    const url = new URL(
      await getS3PresignedDownloadUrl(mockExternalObjectStoreFileHandle, {
        accessKeyId: 'AKIDEXAMPLE',
        secretAccessKey: 'secret',
      }),
    )

    expect(url.origin).toBe(mockExternalObjectStoreFileHandle.endpointUrl)
    expect(url.pathname).toBe(
      `/${mockExternalObjectStoreFileHandle.bucket}/${mockExternalObjectStoreFileHandle.fileKey}`,
    )
    expect(url.searchParams.get('X-Amz-Algorithm')).toBe('AWS4-HMAC-SHA256')
    expect(url.searchParams.get('X-Amz-Credential')).toBe(
      'AKIDEXAMPLE/20260102/us-east-1/s3/aws4_request',
    )
    expect(url.searchParams.get('X-Amz-Date')).toBe('20260102T030405Z')
    expect(url.searchParams.get('X-Amz-Expires')).toBe(
      String(S3_PRESIGNED_DOWNLOAD_URL_EXPIRES_IN_SECONDS),
    )
    expect(url.searchParams.get('response-content-disposition')).toBe(
      `attachment; filename="${mockExternalObjectStoreFileHandle.fileName}"`,
    )
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/)
  })

  it('signs with the secret key, so a different key gives a different signature', async () => {
    const sign = async (secretAccessKey: string) =>
      new URL(
        await getS3PresignedDownloadUrl(mockExternalObjectStoreFileHandle, {
          accessKeyId: 'AKIDEXAMPLE',
          secretAccessKey,
        }),
      ).searchParams.get('X-Amz-Signature')

    expect(await sign('secret-1')).not.toBe(await sign('secret-2'))
  })
})
