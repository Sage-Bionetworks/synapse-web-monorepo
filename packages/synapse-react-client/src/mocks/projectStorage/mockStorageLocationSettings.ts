import { MOCK_EXTERNAL_S3_STORAGE_LOCATION_ID } from '@/mocks/mock_upload_destination'
import {
  StorageLocationSetting,
  UploadDestinationListSetting,
  UploadType,
} from '@sage-bionetworks/synapse-client'

export const MOCK_CREATED_STORAGE_LOCATION_ID = 5555
export const MOCK_STORAGE_LOCATION_BANNER = 'Files are stored in the lab bucket'
export const MOCK_OTHER_STORAGE_LOCATION_BANNER =
  'Files are stored in the consortium bucket'

/** Storage locations the current user created; two share a banner */
export const mockMyStorageLocationSettings: StorageLocationSetting[] = [
  {
    concreteType:
      'org.sagebionetworks.repo.model.project.ExternalS3StorageLocationSetting',
    storageLocationId: MOCK_EXTERNAL_S3_STORAGE_LOCATION_ID,
    uploadType: UploadType.S3,
    bucket: 'myExternalS3Bucket',
    banner: MOCK_STORAGE_LOCATION_BANNER,
  },
  {
    concreteType:
      'org.sagebionetworks.repo.model.project.ExternalS3StorageLocationSetting',
    storageLocationId: 1112,
    uploadType: UploadType.S3,
    bucket: 'myOtherExternalS3Bucket',
    banner: MOCK_STORAGE_LOCATION_BANNER,
  },
  {
    concreteType:
      'org.sagebionetworks.repo.model.project.ExternalObjectStorageLocationSetting',
    storageLocationId: 1113,
    uploadType: UploadType.S3,
    bucket: 'consortiumBucket',
    endpointUrl: 'https://objects.example.org',
    banner: MOCK_OTHER_STORAGE_LOCATION_BANNER,
  },
  {
    concreteType:
      'org.sagebionetworks.repo.model.project.ExternalGoogleCloudStorageLocationSetting',
    storageLocationId: 1114,
    uploadType: UploadType.GOOGLECLOUDSTORAGE,
    bucket: 'noBannerBucket',
  },
]

export function getMockUploadProjectSetting(
  projectId: string,
): UploadDestinationListSetting {
  return {
    concreteType:
      'org.sagebionetworks.repo.model.project.UploadDestinationListSetting',
    id: '987',
    etag: 'mock-etag',
    projectId,
    settingsType: 'upload',
    locations: [MOCK_EXTERNAL_S3_STORAGE_LOCATION_ID],
  }
}
