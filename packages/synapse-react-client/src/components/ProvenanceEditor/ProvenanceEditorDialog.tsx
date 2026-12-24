import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { DialogBase } from '@/components/DialogBase'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useGetActivityForEntity } from '@/synapse-queries/provenance/useGetActivityForEntity'
import { useSaveActivityForEntity } from '@/synapse-queries/provenance/useSaveActivityForEntity'
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import { Stack, TextField } from '@mui/material'
import { Activity } from '@sage-bionetworks/synapse-client'
import { ReactNode, useEffect, useState } from 'react'
import {
  getActivityUsed,
  getProvenanceEntries,
  ProvenanceEntries,
} from './ProvenanceEditorUtils'
import ProvenanceReferenceList from './ProvenanceReferenceList'

export const PROVENANCE_EDITOR_TITLE = 'Edit Provenance (Activity)'
export const PROVENANCE_EDITOR_HELP_MARKDOWN =
  'Provenance tracks the relationship between data, code and analytical results.'
export const PROVENANCE_EDITOR_HELP_URL =
  'https://help.synapse.org/docs/Provenance.1972470373.html'
export const ACTIVITY_NAME_LABEL = 'Name'
export const ACTIVITY_DESCRIPTION_LABEL = 'Description'
export const SAVE_BUTTON_TEXT = 'Save'

const TITLE_HELP_POPOVER_PROPS = {
  markdownText: PROVENANCE_EDITOR_HELP_MARKDOWN,
  helpUrl: PROVENANCE_EDITOR_HELP_URL,
}

export type ProvenanceEditorDialogProps = {
  open: boolean
  onClose: () => void
  /** The entity whose provenance is edited */
  entityId: string
  /** The version whose activity is shown; undefined for the current version. Saving always applies to the current version. */
  versionNumber?: number
  /** Called after the provenance is saved, just before the dialog closes */
  onEntityUpdated?: (entityId: string) => void
  /** The project the entity finder opens in */
  projectId?: string
}

type ProvenanceEditorFormProps = Omit<
  ProvenanceEditorDialogProps,
  'open' | 'versionNumber'
> & {
  /** The activity that generated the version, or `null` for none: saving creates one and links it */
  activity: Activity | null
}

function ProvenanceEditorForm(props: ProvenanceEditorFormProps): ReactNode {
  const { activity, entityId, projectId, onClose, onEntityUpdated } = props
  const [name, setName] = useState(activity?.name ?? '')
  const [description, setDescription] = useState(activity?.description ?? '')
  const [entries, setEntries] = useState<ProvenanceEntries>(() =>
    getProvenanceEntries(activity),
  )
  const [isDirty, setIsDirty] = useState(false)
  const { setIsEditing } = useGlobalIsEditingContext()

  useEffect(() => {
    setIsEditing(isDirty)
    return () => setIsEditing(false)
  }, [isDirty, setIsEditing])

  const { mutate, isPending, error } = useSaveActivityForEntity({
    onSuccess: () => {
      // The host may reload the entity right away, so it must not see unsaved changes.
      setIsEditing(false)
      onEntityUpdated?.(entityId)
      onClose()
    },
  })

  function onSave() {
    mutate({
      entityId,
      activity: {
        ...activity,
        name,
        description,
        used: getActivityUsed(entries),
      },
    })
  }

  function updateEntries(update: Partial<ProvenanceEntries>) {
    setEntries(current => ({ ...current, ...update }))
    setIsDirty(true)
  }

  return (
    <ConfirmationDialog
      open
      title={PROVENANCE_EDITOR_TITLE}
      titleHelpPopoverProps={TITLE_HELP_POPOVER_PROPS}
      maxWidth="md"
      fullWidth
      onCancel={onClose}
      onConfirm={onSave}
      confirmButtonProps={{
        children: SAVE_BUTTON_TEXT,
        disabled: isPending,
      }}
      content={
        <Stack sx={{ gap: 3, pt: 1 }}>
          <TextField
            label={ACTIVITY_NAME_LABEL}
            value={name}
            onChange={e => {
              setName(e.target.value)
              setIsDirty(true)
            }}
            fullWidth
          />
          <TextField
            label={ACTIVITY_DESCRIPTION_LABEL}
            value={description}
            onChange={e => {
              setDescription(e.target.value)
              setIsDirty(true)
            }}
            multiline
            minRows={2}
            fullWidth
          />
          <ProvenanceReferenceList
            listType="used"
            entries={entries.used}
            onChange={used => updateEntries({ used })}
            projectId={projectId}
          />
          <ProvenanceReferenceList
            listType="executed"
            entries={entries.executed}
            onChange={executed => updateEntries({ executed })}
            projectId={projectId}
          />
          <ErrorBanner error={error} />
        </Stack>
      }
    />
  )
}

/**
 * Edits the activity that generated an entity: its name, description, and the Synapse entities and
 * external URLs it used or executed. Without an activity, saving creates one and links it to the entity.
 */
export default function ProvenanceEditorDialog(
  props: ProvenanceEditorDialogProps,
): ReactNode {
  if (!props.open) {
    return null
  }
  return <OpenProvenanceEditorDialog {...props} />
}

function OpenProvenanceEditorDialog(
  props: ProvenanceEditorDialogProps,
): ReactNode {
  const { entityId, versionNumber, projectId, onClose, onEntityUpdated } = props
  // The form copies the activity into its state once, so it must start from a fetch made after
  // opening, never from a cached activity that may have changed since the dialog was last open.
  const {
    data: activity,
    isFetchedAfterMount,
    error,
  } = useGetActivityForEntity(entityId, versionNumber, {
    refetchOnMount: 'always',
  })

  if (isFetchedAfterMount && !error && activity !== undefined) {
    return (
      <ProvenanceEditorForm
        activity={activity}
        entityId={entityId}
        projectId={projectId}
        onClose={onClose}
        onEntityUpdated={onEntityUpdated}
      />
    )
  }
  return (
    <DialogBase
      open
      title={PROVENANCE_EDITOR_TITLE}
      titleHelpPopoverProps={TITLE_HELP_POPOVER_PROPS}
      maxWidth="md"
      fullWidth
      onCancel={onClose}
      content={error ? <ErrorBanner error={error} /> : <SynapseSpinner />}
    />
  )
}
