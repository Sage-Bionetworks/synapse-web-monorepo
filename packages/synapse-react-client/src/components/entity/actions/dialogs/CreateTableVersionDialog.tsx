import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useCreateTableSnapshot } from '@/synapse-queries/table/useCreateTableSnapshot'
import { useTableUpdateTransaction } from '@/synapse-queries/table/useTableUpdateTransaction'
import { convertToEntityType } from '@/utils/functions/EntityTypeUtils'
import { LinearProgress, Stack, TextField, Typography } from '@mui/material'
import { EntityType, SnapshotRequest } from '@sage-bionetworks/synapse-client'
import { Entity } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import { SNAPSHOT, STABLE_VERSION } from '../entityActionStates'
import { blankAsUndefined } from './blankAsUndefined'

const AVAILABLE_IN_VERSION_HISTORY =
  'This will be available within your version history.'

export const CREATE_SNAPSHOT_TITLE = `Create ${SNAPSHOT}`
export const CREATE_STABLE_VERSION_TITLE = `Create ${STABLE_VERSION}`
export const SNAPSHOT_CREATED = `${SNAPSHOT} Created`
export const STABLE_VERSION_CREATED = `${STABLE_VERSION} Created`
export const SNAPSHOT_CREATED_DETAILS_TABLE = `You created a ${SNAPSHOT} of this Table.`
export const SNAPSHOT_CREATED_DETAILS_VIEW = `You created a ${SNAPSHOT} of this View.`
export const STABLE_VERSION_CREATED_DETAILS = `You created a ${STABLE_VERSION} of this Dataset`
export const CREATE_NEW_TABLE_ENTITY_VERSION_PROMPT_BODY = `You're about to create a ${SNAPSHOT} of this Table. ${AVAILABLE_IN_VERSION_HISTORY}`
export const CREATE_NEW_VIEW_VERSION_PROMPT_BODY = `You're about to create a ${SNAPSHOT} of this View. ${AVAILABLE_IN_VERSION_HISTORY}`
export const CREATE_NEW_DATASET_COLLECTION_VERSION_PROMPT_BODY = `You're about to create a ${SNAPSHOT} of this Dataset Collection. ${AVAILABLE_IN_VERSION_HISTORY}`
export const CREATE_NEW_DATASET_VERSION_PROMPT_BODY = `You're about to create a ${STABLE_VERSION} of this Dataset. ${AVAILABLE_IN_VERSION_HISTORY}`
export const CREATING_A_NEW_VIEW_VERSION_MESSAGE = `Creating a new View ${SNAPSHOT}...`
export const CREATING_A_NEW_DATASET_VERSION_MESSAGE = `Creating a new Dataset ${STABLE_VERSION}...`
export const VERSIONING_HELP_MARKDOWN =
  'This will create an immutable version, which will be available in your version history.'
export const VERSIONING_HELP_HREF =
  'https://help.synapse.org/docs/Versioning-Tables,-Views,-and-Datasets.2667675758.html'
export const VERSION_LABEL_LABEL = 'Label'
export const VERSION_COMMENT_LABEL = 'Comment'
export const CREATE_TABLE_VERSION_CONFIRM_TEXT = 'OK'

export function getUnsupportedSnapshotTypeError(entityType: EntityType) {
  return `A snapshot cannot be made of an entity with type: ${entityType}`
}

export type CreateTableVersionCopy = {
  title: string
  body: string
  /** Shown while the version is created; a TableEntity snapshot is created by a single request, so it has none */
  progressMessage?: string
  successTitle: string
  successMessage: string
  /** TableEntity versions are created with the table snapshot API; others with a table update transaction */
  creationMethod: 'snapshot' | 'transaction'
}

/**
 * The text of the dialog for each entity type that can be versioned this way; undefined for any other type.
 * Datasets call a version a "Stable Version"; tables, views and dataset collections call it a "Snapshot".
 */
export function getCreateTableVersionCopy(
  entityType: EntityType,
): CreateTableVersionCopy | undefined {
  switch (entityType) {
    case EntityType.table:
      return {
        title: CREATE_SNAPSHOT_TITLE,
        body: CREATE_NEW_TABLE_ENTITY_VERSION_PROMPT_BODY,
        successTitle: SNAPSHOT_CREATED,
        successMessage: SNAPSHOT_CREATED_DETAILS_TABLE,
        creationMethod: 'snapshot',
      }
    case EntityType.entityview:
      return {
        title: CREATE_SNAPSHOT_TITLE,
        body: CREATE_NEW_VIEW_VERSION_PROMPT_BODY,
        progressMessage: CREATING_A_NEW_VIEW_VERSION_MESSAGE,
        successTitle: SNAPSHOT_CREATED,
        successMessage: SNAPSHOT_CREATED_DETAILS_VIEW,
        creationMethod: 'transaction',
      }
    // A dataset collection's new Snapshot is confirmed with the dataset Stable Version messages
    case EntityType.datasetcollection:
      return {
        title: CREATE_SNAPSHOT_TITLE,
        body: CREATE_NEW_DATASET_COLLECTION_VERSION_PROMPT_BODY,
        progressMessage: CREATING_A_NEW_DATASET_VERSION_MESSAGE,
        successTitle: STABLE_VERSION_CREATED,
        successMessage: STABLE_VERSION_CREATED_DETAILS,
        creationMethod: 'transaction',
      }
    case EntityType.dataset:
      return {
        title: CREATE_STABLE_VERSION_TITLE,
        body: CREATE_NEW_DATASET_VERSION_PROMPT_BODY,
        progressMessage: CREATING_A_NEW_DATASET_VERSION_MESSAGE,
        successTitle: STABLE_VERSION_CREATED,
        successMessage: STABLE_VERSION_CREATED_DETAILS,
        creationMethod: 'transaction',
      }
    default:
      return undefined
  }
}

export type CreateTableVersionDialogProps = {
  open: boolean
  onClose: () => void
  /** The current version of a table, entity view, dataset or dataset collection */
  entity: Entity
  /** The version was created (the entity changed); the caller may navigate to it, e.g. with `getSnapshotPath` */
  onVersionCreated?: (versionNumber: number) => void
}

/** Creates a new immutable version (Snapshot / Stable Version) of a table, view, dataset or dataset collection. */
export default function CreateTableVersionDialog(
  props: CreateTableVersionDialogProps,
) {
  const { open, onClose, entity, onVersionCreated } = props
  const entityType = convertToEntityType(entity.concreteType)
  const copy = getCreateTableVersionCopy(entityType)
  const [label, setLabel] = useState('')
  const [comment, setComment] = useState('')

  const onCreated = (versionNumber: number) => {
    displayToast(copy!.successMessage, 'success', { title: copy!.successTitle })
    onVersionCreated?.(versionNumber)
    onClose()
  }
  const snapshot = useCreateTableSnapshot({
    onSuccess: response => onCreated(response.snapshotVersionNumber!),
  })
  const transaction = useTableUpdateTransaction({
    onSuccess: response => onCreated(response.snapshotVersionNumber!),
  })
  const isPending = snapshot.isPending || transaction.isPending
  const error = snapshot.error ?? transaction.error

  const onConfirm = () => {
    const entityId = entity.id!
    const snapshotRequest: SnapshotRequest = {
      snapshotLabel: blankAsUndefined(label),
      snapshotComment: blankAsUndefined(comment),
    }
    if (copy?.creationMethod === 'snapshot') {
      snapshot.mutate({ entityId, snapshotRequest })
    } else if (copy?.creationMethod === 'transaction') {
      transaction.mutate({
        concreteType:
          'org.sagebionetworks.repo.model.table.TableUpdateTransactionRequest',
        entityId,
        changes: [],
        createSnapshot: true,
        snapshotOptions: snapshotRequest,
      })
    }
  }

  // The version is being created on the server; closing would only hide its outcome
  const onCancel = () => {
    if (!isPending) {
      onClose()
    }
  }

  return (
    <ConfirmationDialog
      open={open}
      title={copy?.title ?? CREATE_SNAPSHOT_TITLE}
      titleHelpPopoverProps={{
        markdownText: VERSIONING_HELP_MARKDOWN,
        helpUrl: VERSIONING_HELP_HREF,
      }}
      hasCloseButton={!isPending}
      onCancel={onCancel}
      onConfirm={onConfirm}
      confirmButtonProps={{
        children: CREATE_TABLE_VERSION_CONFIRM_TEXT,
        loading: isPending,
        disabled: !copy,
      }}
      cancelButtonProps={{ disabled: isPending }}
      content={
        copy ? (
          <Stack spacing={2}>
            <Typography variant="body1">{copy.body}</Typography>
            <TextField
              label={VERSION_LABEL_LABEL}
              value={label}
              onChange={e => setLabel(e.target.value)}
              disabled={isPending}
              autoFocus
              fullWidth
            />
            <TextField
              label={VERSION_COMMENT_LABEL}
              value={comment}
              onChange={e => setComment(e.target.value)}
              disabled={isPending}
              fullWidth
            />
            {isPending && (
              <Stack spacing={1}>
                {copy.progressMessage && (
                  <Typography variant="body1">
                    {copy.progressMessage}
                  </Typography>
                )}
                <LinearProgress
                  aria-label={copy.progressMessage ?? copy.title}
                />
              </Stack>
            )}
            {error && <ErrorBanner error={error} />}
          </Stack>
        ) : (
          <ErrorBanner error={getUnsupportedSnapshotTypeError(entityType)} />
        )
      }
    />
  )
}
