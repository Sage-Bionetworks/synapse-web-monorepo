import { SYNAPSE_STORAGE_LOCATION_ID } from '@/synapse-client/SynapseClient'
import {
  StorageLocationSetting,
  UploadDestination,
  UploadType,
} from '@sage-bionetworks/synapse-client'

export const StorageLocationType = {
  SYNAPSE: 'SYNAPSE',
  EXTERNAL_S3: 'EXTERNAL_S3',
  EXTERNAL_GOOGLE_CLOUD: 'EXTERNAL_GOOGLE_CLOUD',
  EXTERNAL_OBJECT_STORE: 'EXTERNAL_OBJECT_STORE',
} as const
export type StorageLocationType =
  (typeof StorageLocationType)[keyof typeof StorageLocationType]

export type StorageLocationFormState = {
  storageLocationType: StorageLocationType
  s3Bucket: string
  s3BaseKey: string
  s3Banner: string
  s3StsEnabled: boolean
  googleCloudBucket: string
  googleCloudBaseKey: string
  googleCloudBanner: string
  objectStoreBucket: string
  objectStoreEndpointUrl: string
  objectStoreBanner: string
}

export const BUCKET_REQUIRED_ERROR = 'Bucket is required.'
export const ENDPOINT_URL_REQUIRED_ERROR = 'Endpoint URL is required.'

const EMPTY_FORM: StorageLocationFormState = {
  storageLocationType: StorageLocationType.SYNAPSE,
  s3Bucket: '',
  s3BaseKey: '',
  s3Banner: '',
  s3StsEnabled: false,
  googleCloudBucket: '',
  googleCloudBaseKey: '',
  googleCloudBanner: '',
  objectStoreBucket: '',
  objectStoreEndpointUrl: '',
  objectStoreBanner: '',
}

function trim(value: string | undefined): string {
  return value?.trim() ?? ''
}

function emptyToUndefined(value: string): string | undefined {
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

/**
 * The form showing a container's current upload destination. Synapse storage, and any destination the form cannot
 * edit (e.g. a proxy or SFTP location), start the form on Synapse storage.
 */
export function getInitialStorageLocationFormState(
  uploadDestination?: UploadDestination,
): StorageLocationFormState {
  if (
    !uploadDestination ||
    uploadDestination.storageLocationId === SYNAPSE_STORAGE_LOCATION_ID
  ) {
    return EMPTY_FORM
  }
  const banner = trim(uploadDestination.banner)
  switch (uploadDestination.concreteType) {
    case 'org.sagebionetworks.repo.model.file.ExternalS3UploadDestination':
      return {
        ...EMPTY_FORM,
        storageLocationType: StorageLocationType.EXTERNAL_S3,
        s3Bucket: trim(uploadDestination.bucket),
        s3BaseKey: trim(uploadDestination.baseKey),
        s3Banner: banner,
        s3StsEnabled: uploadDestination.stsEnabled ?? false,
      }
    case 'org.sagebionetworks.repo.model.file.ExternalGoogleCloudUploadDestination':
      return {
        ...EMPTY_FORM,
        storageLocationType: StorageLocationType.EXTERNAL_GOOGLE_CLOUD,
        googleCloudBucket: trim(uploadDestination.bucket),
        googleCloudBaseKey: trim(uploadDestination.baseKey),
        googleCloudBanner: banner,
      }
    case 'org.sagebionetworks.repo.model.file.ExternalObjectStoreUploadDestination':
      return {
        ...EMPTY_FORM,
        storageLocationType: StorageLocationType.EXTERNAL_OBJECT_STORE,
        objectStoreBucket: trim(uploadDestination.bucket),
        objectStoreEndpointUrl: trim(uploadDestination.endpointUrl),
        objectStoreBanner: banner,
      }
    default:
      return EMPTY_FORM
  }
}

/** The first problem with the selected storage location's fields, or undefined if it can be saved. */
export function validateStorageLocationForm(
  form: StorageLocationFormState,
): string | undefined {
  switch (form.storageLocationType) {
    case StorageLocationType.EXTERNAL_S3:
      return emptyToUndefined(form.s3Bucket) ? undefined : BUCKET_REQUIRED_ERROR
    case StorageLocationType.EXTERNAL_GOOGLE_CLOUD:
      return emptyToUndefined(form.googleCloudBucket)
        ? undefined
        : BUCKET_REQUIRED_ERROR
    case StorageLocationType.EXTERNAL_OBJECT_STORE:
      if (!emptyToUndefined(form.objectStoreBucket)) {
        return BUCKET_REQUIRED_ERROR
      }
      return emptyToUndefined(form.objectStoreEndpointUrl)
        ? undefined
        : ENDPOINT_URL_REQUIRED_ERROR
    case StorageLocationType.SYNAPSE:
      return undefined
  }
}

/**
 * The storage location setting to create for a valid form (see {@link validateStorageLocationForm}); undefined for
 * Synapse storage, which already exists.
 */
export function getStorageLocationSettingFromForm(
  form: StorageLocationFormState,
): StorageLocationSetting | undefined {
  switch (form.storageLocationType) {
    case StorageLocationType.EXTERNAL_S3:
      return {
        concreteType:
          'org.sagebionetworks.repo.model.project.ExternalS3StorageLocationSetting',
        uploadType: UploadType.S3,
        bucket: form.s3Bucket.trim(),
        baseKey: emptyToUndefined(form.s3BaseKey),
        banner: emptyToUndefined(form.s3Banner),
        stsEnabled: form.s3StsEnabled,
      }
    case StorageLocationType.EXTERNAL_GOOGLE_CLOUD:
      return {
        concreteType:
          'org.sagebionetworks.repo.model.project.ExternalGoogleCloudStorageLocationSetting',
        uploadType: UploadType.GOOGLECLOUDSTORAGE,
        bucket: form.googleCloudBucket.trim(),
        baseKey: emptyToUndefined(form.googleCloudBaseKey),
        banner: emptyToUndefined(form.googleCloudBanner),
      }
    case StorageLocationType.EXTERNAL_OBJECT_STORE:
      return {
        concreteType:
          'org.sagebionetworks.repo.model.project.ExternalObjectStorageLocationSetting',
        uploadType: UploadType.S3,
        bucket: form.objectStoreBucket.trim(),
        endpointUrl: form.objectStoreEndpointUrl.trim(),
        banner: emptyToUndefined(form.objectStoreBanner),
      }
    case StorageLocationType.SYNAPSE:
      return undefined
  }
}

/** The distinct banners of the given storage locations, offered as suggestions for a new location's banner. */
export function getStorageLocationBanners(
  storageLocationSettings: StorageLocationSetting[],
): string[] {
  return [
    ...new Set(
      storageLocationSettings.flatMap(setting =>
        setting.banner ? [setting.banner] : [],
      ),
    ),
  ]
}
