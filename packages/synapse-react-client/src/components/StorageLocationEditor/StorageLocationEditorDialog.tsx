import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { HelpPopover } from '@/components/HelpPopover/HelpPopover'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import TextField from '@/components/TextField/TextField'
import { useGetDefaultUploadDestination } from '@/synapse-queries/file/useUploadDestination'
import {
  useGetMyStorageLocationSettings,
  useSetUploadStorageLocation,
} from '@/synapse-queries/file/useStorageLocationSettings'
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined'
import {
  Autocomplete,
  Box,
  Checkbox,
  FormControlLabel,
  Link,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material'
import { ReactNode, useMemo, useState } from 'react'
import {
  getInitialStorageLocationFormState,
  getStorageLocationBanners,
  getStorageLocationSettingFromForm,
  StorageLocationFormState,
  StorageLocationType,
  validateStorageLocationForm,
} from './storageLocationForm'

export const STORAGE_LOCATION_DIALOG_TITLE = 'Storage Location'
export const STORAGE_LOCATION_HELP_MARKDOWN =
  'Synapse can access files stored in multiple locations.\nBy default content is stored in Synapse native storage but can alternatively be setup with other solutions.'
export const CUSTOM_STORAGE_LOCATIONS_HELP_URL =
  'https://help.synapse.org/docs/Custom-Storage-Locations.2048327803.html'
export const STS_HELP_MARKDOWN =
  'Using AWS Security Token Service (STS), Synapse can securely grant you temporary AWS credentials with access to data directly in S3.\nThis can be useful if you want to transfer data in bulk, or allow your compute cluster to read S3 objects using the S3 APIs.'
export const STS_HELP_URL =
  'https://help.synapse.org/docs/Compute-Directly-on-Data-in-Synapse-or-S3.2048426057.html'
export const BASE_KEY_DESCRIPTION =
  'This is the "folder" to which all files will be uploaded. Leave empty to upload directly to the root of the bucket.'
export const BANNER_DESCRIPTION =
  'A short description for this storage location that will be shown when uploading to it.'

export const STORAGE_LOCATION_TYPE_LABELS: Record<StorageLocationType, string> =
  {
    [StorageLocationType.SYNAPSE]: 'Synapse Storage',
    [StorageLocationType.EXTERNAL_S3]: 'Amazon S3 Bucket',
    [StorageLocationType.EXTERNAL_GOOGLE_CLOUD]: 'Google Cloud Storage Bucket',
    [StorageLocationType.EXTERNAL_OBJECT_STORE]: 'External Object Store',
  }

export const BUCKET_LABEL = 'Bucket'
export const BASE_KEY_LABEL = 'Base Key'
export const BANNER_LABEL = 'Banner'
export const ENDPOINT_URL_LABEL = 'Endpoint URL'
export const STS_ENABLED_LABEL = 'Security Token Service (STS) Enabled'
export const MORE_INFO_LINK_TEXT = 'More info...'
export const SAVE_BUTTON_TEXT = 'Save'

export type StorageLocationEditorDialogProps = {
  open: boolean
  onClose: () => void
  /** The project or folder whose upload storage location is edited */
  entityId: string
  /** Called after the storage location is saved and the dialog closes */
  onEntityUpdated?: (entityId: string) => void
}

type FieldUpdater = <K extends keyof StorageLocationFormState>(
  field: K,
  value: StorageLocationFormState[K],
) => void

function BannerField(props: {
  value: string
  suggestions: string[]
  onChange: (value: string) => void
}) {
  const { value, suggestions, onChange } = props
  return (
    <Autocomplete
      freeSolo
      options={suggestions}
      inputValue={value}
      onInputChange={(_event, newValue) => onChange(newValue)}
      renderInput={params => (
        <TextField
          {...params}
          label={BANNER_LABEL}
          description={BANNER_DESCRIPTION}
        />
      )}
    />
  )
}

function StorageLocationFields(props: { children: ReactNode }) {
  return (
    <Stack sx={{ gap: 2, ml: 4, mb: 2 }}>
      <Link
        href={CUSTOM_STORAGE_LOCATIONS_HELP_URL}
        target="_blank"
        rel="noopener noreferrer"
        sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
      >
        <HelpOutlineOutlined fontSize="small" />
        {MORE_INFO_LINK_TEXT}
      </Link>
      {props.children}
    </Stack>
  )
}

function StorageLocationRadio(props: { type: StorageLocationType }) {
  return (
    <FormControlLabel
      value={props.type}
      control={<Radio />}
      label={STORAGE_LOCATION_TYPE_LABELS[props.type]}
    />
  )
}

/**
 * Changes where files uploaded to a project or folder are stored: Synapse storage, or a new external S3, Google Cloud
 * Storage, or S3-compatible object store location.
 */
export default function StorageLocationEditorDialog(
  props: StorageLocationEditorDialogProps,
) {
  const { open, onClose, entityId, onEntityUpdated } = props

  const uploadDestinationQuery = useGetDefaultUploadDestination(entityId, {
    enabled: open,
  })
  const storageLocationSettingsQuery = useGetMyStorageLocationSettings({
    enabled: open,
  })
  const setUploadStorageLocation = useSetUploadStorageLocation()

  // Unedited, the form shows the current upload destination
  const [editedForm, setEditedForm] = useState<StorageLocationFormState>()
  const [validationError, setValidationError] = useState<string>()

  const initialForm = useMemo(
    () => getInitialStorageLocationFormState(uploadDestinationQuery.data),
    [uploadDestinationQuery.data],
  )
  const form = editedForm ?? initialForm

  const bannerSuggestions = useMemo(
    () => getStorageLocationBanners(storageLocationSettingsQuery.data ?? []),
    [storageLocationSettingsQuery.data],
  )

  const isLoading =
    uploadDestinationQuery.isLoading ||
    (uploadDestinationQuery.isRefetching && editedForm === undefined)

  const updateField: FieldUpdater = (field, value) => {
    setEditedForm({ ...form, [field]: value })
  }

  function handleClose() {
    setEditedForm(undefined)
    setValidationError(undefined)
    setUploadStorageLocation.reset()
    onClose()
  }

  function handleSave() {
    const error = validateStorageLocationForm(form)
    setValidationError(error)
    if (error) {
      return
    }
    setUploadStorageLocation.mutate(
      {
        entityId,
        storageLocationSetting: getStorageLocationSettingFromForm(form),
      },
      {
        onSuccess: () => {
          handleClose()
          onEntityUpdated?.(entityId)
        },
      },
    )
  }

  const content = isLoading ? (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
      <SynapseSpinner size={31} margin="0" />
      <Typography>Loading...</Typography>
    </Stack>
  ) : (
    <Stack sx={{ gap: 2 }}>
      <ErrorBanner error={uploadDestinationQuery.error} />
      <ErrorBanner error={storageLocationSettingsQuery.error} />
      <RadioGroup
        aria-label={STORAGE_LOCATION_DIALOG_TITLE}
        value={form.storageLocationType}
        onChange={(_event, value) =>
          updateField('storageLocationType', value as StorageLocationType)
        }
      >
        <StorageLocationRadio type={StorageLocationType.SYNAPSE} />
        <StorageLocationRadio type={StorageLocationType.EXTERNAL_S3} />
        {form.storageLocationType === StorageLocationType.EXTERNAL_S3 && (
          <StorageLocationFields>
            <TextField
              label={BUCKET_LABEL}
              value={form.s3Bucket}
              onChange={e => updateField('s3Bucket', e.target.value)}
            />
            <TextField
              label={BASE_KEY_LABEL}
              description={BASE_KEY_DESCRIPTION}
              value={form.s3BaseKey}
              onChange={e => updateField('s3BaseKey', e.target.value)}
            />
            <BannerField
              value={form.s3Banner}
              suggestions={bannerSuggestions}
              onChange={value => updateField('s3Banner', value)}
            />
            {/* As in SynapseWebClient, STS is offered once the current destination is known */}
            {uploadDestinationQuery.isSuccess && (
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={form.s3StsEnabled}
                      onChange={e =>
                        updateField('s3StsEnabled', e.target.checked)
                      }
                    />
                  }
                  label={STS_ENABLED_LABEL}
                />
                <HelpPopover
                  markdownText={STS_HELP_MARKDOWN}
                  helpUrl={STS_HELP_URL}
                  placement="bottom"
                />
              </Box>
            )}
          </StorageLocationFields>
        )}
        <StorageLocationRadio
          type={StorageLocationType.EXTERNAL_GOOGLE_CLOUD}
        />
        {form.storageLocationType ===
          StorageLocationType.EXTERNAL_GOOGLE_CLOUD && (
          <StorageLocationFields>
            <TextField
              label={BUCKET_LABEL}
              value={form.googleCloudBucket}
              onChange={e => updateField('googleCloudBucket', e.target.value)}
            />
            <TextField
              label={BASE_KEY_LABEL}
              description={BASE_KEY_DESCRIPTION}
              value={form.googleCloudBaseKey}
              onChange={e => updateField('googleCloudBaseKey', e.target.value)}
            />
            <BannerField
              value={form.googleCloudBanner}
              suggestions={bannerSuggestions}
              onChange={value => updateField('googleCloudBanner', value)}
            />
          </StorageLocationFields>
        )}
        <StorageLocationRadio
          type={StorageLocationType.EXTERNAL_OBJECT_STORE}
        />
        {form.storageLocationType ===
          StorageLocationType.EXTERNAL_OBJECT_STORE && (
          <StorageLocationFields>
            <TextField
              label={BUCKET_LABEL}
              value={form.objectStoreBucket}
              onChange={e => updateField('objectStoreBucket', e.target.value)}
            />
            <TextField
              label={ENDPOINT_URL_LABEL}
              value={form.objectStoreEndpointUrl}
              onChange={e =>
                updateField('objectStoreEndpointUrl', e.target.value)
              }
            />
            <BannerField
              value={form.objectStoreBanner}
              suggestions={bannerSuggestions}
              onChange={value => updateField('objectStoreBanner', value)}
            />
          </StorageLocationFields>
        )}
      </RadioGroup>
      <ErrorBanner error={validationError ?? setUploadStorageLocation.error} />
    </Stack>
  )

  return (
    <ConfirmationDialog
      open={open}
      title={STORAGE_LOCATION_DIALOG_TITLE}
      titleHelpPopoverProps={{
        markdownText: STORAGE_LOCATION_HELP_MARKDOWN,
        helpUrl: CUSTOM_STORAGE_LOCATIONS_HELP_URL,
        placement: 'bottom',
      }}
      maxWidth="md"
      content={content}
      onCancel={handleClose}
      onConfirm={handleSave}
      confirmButtonProps={{
        children: SAVE_BUTTON_TEXT,
        disabled: isLoading,
        loading: setUploadStorageLocation.isPending,
      }}
    />
  )
}
