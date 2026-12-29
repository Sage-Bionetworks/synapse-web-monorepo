import {
  mockExternalGoogleCloudUploadDestination,
  mockExternalObjectStoreUploadDestination,
  mockExternalS3UploadDestination,
  mockExternalUploadDestination,
  mockS3UploadDestination,
  mockSynapseStorageUploadDestination,
} from '@/mocks/mock_upload_destination'
import { mockMyStorageLocationSettings } from '@/mocks/projectStorage/mockStorageLocationSettings'
import {
  StorageLocationSetting,
  UploadDestination,
} from '@sage-bionetworks/synapse-client'
import {
  BUCKET_REQUIRED_ERROR,
  ENDPOINT_URL_REQUIRED_ERROR,
  getInitialStorageLocationFormState,
  getStorageLocationBanners,
  getStorageLocationSettingFromForm,
  StorageLocationFormState,
  StorageLocationType,
  validateStorageLocationForm,
} from './storageLocationForm'

const emptyForm = getInitialStorageLocationFormState()

const filledForm: StorageLocationFormState = {
  ...emptyForm,
  s3Bucket: ' s3-bucket ',
  s3BaseKey: ' s3-key ',
  s3Banner: ' S3 banner ',
  s3StsEnabled: true,
  googleCloudBucket: ' gc-bucket ',
  googleCloudBaseKey: ' ',
  googleCloudBanner: '',
  objectStoreBucket: ' os-bucket ',
  objectStoreEndpointUrl: ' https://objects.example.org ',
  objectStoreBanner: ' OS banner ',
}

describe('getInitialStorageLocationFormState', () => {
  it.each<[string, UploadDestination | undefined]>([
    ['no destination', undefined],
    ['Synapse storage', mockSynapseStorageUploadDestination],
    ['Synapse S3 storage', mockS3UploadDestination],
    ['an external (URL) destination', mockExternalUploadDestination],
  ])('starts on Synapse storage for %s', (_name, destination) => {
    expect(getInitialStorageLocationFormState(destination)).toEqual({
      ...emptyForm,
      storageLocationType: StorageLocationType.SYNAPSE,
    })
  })

  it('starts on Synapse storage for a non-default S3 destination', () => {
    // A Synapse-managed S3 location other than the default is not editable here
    expect(
      getInitialStorageLocationFormState({
        ...mockS3UploadDestination,
        storageLocationId: 999,
      }).storageLocationType,
    ).toBe(StorageLocationType.SYNAPSE)
  })

  it('shows an external S3 destination', () => {
    expect(
      getInitialStorageLocationFormState({
        ...mockExternalS3UploadDestination,
        banner: ' S3 banner ',
      }),
    ).toEqual({
      ...emptyForm,
      storageLocationType: StorageLocationType.EXTERNAL_S3,
      s3Bucket: mockExternalS3UploadDestination.bucket,
      s3BaseKey: mockExternalS3UploadDestination.baseKey,
      s3Banner: 'S3 banner',
      s3StsEnabled: true,
    })
  })

  it('shows a Google Cloud destination', () => {
    expect(
      getInitialStorageLocationFormState(
        mockExternalGoogleCloudUploadDestination,
      ),
    ).toEqual({
      ...emptyForm,
      storageLocationType: StorageLocationType.EXTERNAL_GOOGLE_CLOUD,
      googleCloudBucket: mockExternalGoogleCloudUploadDestination.bucket,
      googleCloudBaseKey: mockExternalGoogleCloudUploadDestination.baseKey,
    })
  })

  it('shows an external object store destination', () => {
    expect(
      getInitialStorageLocationFormState(
        mockExternalObjectStoreUploadDestination,
      ),
    ).toEqual({
      ...emptyForm,
      storageLocationType: StorageLocationType.EXTERNAL_OBJECT_STORE,
      objectStoreBucket: mockExternalObjectStoreUploadDestination.bucket,
      objectStoreEndpointUrl:
        mockExternalObjectStoreUploadDestination.endpointUrl,
    })
  })
})

describe('validateStorageLocationForm and getStorageLocationSettingFromForm', () => {
  const expectedSettings: Record<
    StorageLocationType,
    StorageLocationSetting | undefined
  > = {
    [StorageLocationType.SYNAPSE]: undefined,
    [StorageLocationType.EXTERNAL_S3]: {
      concreteType:
        'org.sagebionetworks.repo.model.project.ExternalS3StorageLocationSetting',
      uploadType: 'S3',
      bucket: 's3-bucket',
      baseKey: 's3-key',
      banner: 'S3 banner',
      stsEnabled: true,
    },
    [StorageLocationType.EXTERNAL_GOOGLE_CLOUD]: {
      concreteType:
        'org.sagebionetworks.repo.model.project.ExternalGoogleCloudStorageLocationSetting',
      uploadType: 'GOOGLECLOUDSTORAGE',
      bucket: 'gc-bucket',
      baseKey: undefined,
      banner: undefined,
    },
    [StorageLocationType.EXTERNAL_OBJECT_STORE]: {
      concreteType:
        'org.sagebionetworks.repo.model.project.ExternalObjectStorageLocationSetting',
      uploadType: 'S3',
      bucket: 'os-bucket',
      endpointUrl: 'https://objects.example.org',
      banner: 'OS banner',
    },
  }

  it.each(Object.values(StorageLocationType))(
    'builds the trimmed setting for a valid %s form',
    storageLocationType => {
      const form = { ...filledForm, storageLocationType }
      expect(validateStorageLocationForm(form)).toBeUndefined()
      expect(getStorageLocationSettingFromForm(form)).toEqual(
        expectedSettings[storageLocationType],
      )
    },
  )

  const expectedEmptyFormErrors: Record<
    StorageLocationType,
    string | undefined
  > = {
    [StorageLocationType.SYNAPSE]: undefined,
    [StorageLocationType.EXTERNAL_S3]: BUCKET_REQUIRED_ERROR,
    [StorageLocationType.EXTERNAL_GOOGLE_CLOUD]: BUCKET_REQUIRED_ERROR,
    [StorageLocationType.EXTERNAL_OBJECT_STORE]: BUCKET_REQUIRED_ERROR,
  }

  it.each(Object.values(StorageLocationType))(
    'validates a blank %s form',
    storageLocationType => {
      expect(
        validateStorageLocationForm({
          ...emptyForm,
          s3Bucket: '  ',
          storageLocationType,
        }),
      ).toBe(expectedEmptyFormErrors[storageLocationType])
    },
  )

  it('requires the endpoint URL of an external object store', () => {
    expect(
      validateStorageLocationForm({
        ...emptyForm,
        storageLocationType: StorageLocationType.EXTERNAL_OBJECT_STORE,
        objectStoreBucket: 'bucket',
      }),
    ).toBe(ENDPOINT_URL_REQUIRED_ERROR)
  })
})

describe('getStorageLocationBanners', () => {
  it('lists each banner once and skips settings without one', () => {
    expect(getStorageLocationBanners(mockMyStorageLocationSettings)).toEqual([
      mockMyStorageLocationSettings[0].banner,
      mockMyStorageLocationSettings[2].banner,
    ])
  })
})
