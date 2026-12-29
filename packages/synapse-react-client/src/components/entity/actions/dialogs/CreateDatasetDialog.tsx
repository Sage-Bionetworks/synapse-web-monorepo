import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { useCreateEntity } from '@/synapse-queries/entity/useEntity'
import { useGetDefaultColumnModels } from '@/synapse-queries/table/useColumnModel'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { Stack, TextField } from '@mui/material'
import { EntityType, ViewEntityType } from '@sage-bionetworks/synapse-client'
import {
  EntityRefCollectionView,
  DATASET_COLLECTION_CONCRETE_TYPE_VALUE,
  DATASET_CONCRETE_TYPE_VALUE,
} from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { blankAsUndefined } from './blankAsUndefined'
import { NAME_LABEL, NAME_REQUIRED_ERROR } from './dialogText'

export const DATASETS_HELP =
  'Create a Draft Dataset and add File versions. Annotate, Mint DOI’s, and Publish your Dataset to share it with others.'
export const DATASET_COLLECTIONS_HELP =
  'Dataset Collections allow you to collate Datasets found across one or more Synapse Projects or Folders. In order to add a Dataset to a Dataset Collection, it must be shared with you.'
export const DATASETS_HELP_URL =
  'https://help.synapse.org/docs/Datasets.2611281979.html'
export const DEFAULT_COLUMNS_ERROR_PREFIX =
  'Error fetching columns for the table: '

export type CreateDatasetType =
  | typeof EntityType.dataset
  | typeof EntityType.datasetcollection

export const CREATE_DATASET_CONFIG = {
  [EntityType.dataset]: {
    title: 'Create Dataset',
    helpMarkdown: DATASETS_HELP,
    viewEntityType: ViewEntityType.dataset,
    concreteType: DATASET_CONCRETE_TYPE_VALUE,
  },
  [EntityType.datasetcollection]: {
    title: 'Create Dataset Collection',
    helpMarkdown: DATASET_COLLECTIONS_HELP,
    viewEntityType: ViewEntityType.datasetcollection,
    concreteType: DATASET_COLLECTION_CONCRETE_TYPE_VALUE,
  },
} as const satisfies Record<CreateDatasetType, unknown>

export type CreateDatasetDialogProps = {
  open: boolean
  onClose: () => void
  /** The project that will contain the new dataset or collection */
  parentId: string
  type: CreateDatasetType
}

/**
 * Asks for a name and creates an empty Dataset or Dataset Collection with the default columns for its type, then
 * opens it.
 */
export default function CreateDatasetDialog(props: CreateDatasetDialogProps) {
  const { open, onClose, parentId, type } = props
  const navigate = useNavigate()
  const config = CREATE_DATASET_CONFIG[type]
  const [name, setName] = useState('')
  const [validationError, setValidationError] = useState<string>()

  const {
    data: defaultColumns,
    isLoading: isLoadingColumns,
    error: columnsError,
  } = useGetDefaultColumnModels(config.viewEntityType, undefined, {
    enabled: open,
  })

  const {
    mutate: createEntity,
    isPending,
    error: createError,
  } = useCreateEntity({
    onSuccess: entity => {
      onClose()
      void navigate(getSynapsePlacePath({ entityId: entity.id! }))
    },
  })

  const onConfirm = () => {
    const datasetName = blankAsUndefined(name)
    if (!datasetName) {
      setValidationError(NAME_REQUIRED_ERROR)
      return
    }
    setValidationError(undefined)
    // Default columns are a convenience: without them the entity is still created, with no columns
    const entity: Omit<EntityRefCollectionView, 'isSearchEnabled'> = {
      name: datasetName,
      parentId,
      description: '',
      concreteType: config.concreteType,
      items: [],
      columnIds: defaultColumns?.map(column => column.id) ?? [],
    }
    createEntity(entity)
  }

  return (
    <ConfirmationDialog
      open={open}
      title={config.title}
      titleHelpPopoverProps={{
        markdownText: config.helpMarkdown,
        helpUrl: DATASETS_HELP_URL,
      }}
      fullWidth
      onCancel={onClose}
      onConfirm={onConfirm}
      confirmButtonProps={{
        disabled: isLoadingColumns,
        loading: isPending,
      }}
      content={
        <Stack spacing={2}>
          <TextField
            label={NAME_LABEL}
            value={name}
            onChange={e => setName(e.target.value)}
            autoFocus
            fullWidth
          />
          {columnsError && (
            <ErrorBanner
              error={DEFAULT_COLUMNS_ERROR_PREFIX + columnsError.reason}
            />
          )}
          {(validationError ?? createError) && (
            <ErrorBanner error={validationError ?? createError} />
          )}
        </Stack>
      }
    />
  )
}
