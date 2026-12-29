import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import { useGetRealmPrincipals } from '@/synapse-queries/realm/useRealmPrincipals'
import {
  useGetEvaluationAcl,
  useGetUserEvaluationPermissions,
  useUpdateEvaluationAcl,
} from '@/synapse-queries/evaluation/useEvaluationAcl'
import {
  consolidateResourceAccessList,
  convertResourceAccessSetToSRC,
  resourceAccessListIsEqual,
  updateACLWithSRCResourceAccessList,
} from '@/utils/functions/AccessControlListUtils'
import {
  getAccessTypeFromPermissionLevel,
  PermissionLevel,
} from '@/utils/PermissionLevelToAccessType'
import { Alert, Button, Stack } from '@mui/material'
import { Evaluation } from '@sage-bionetworks/synapse-client'
import { useEffect, useMemo, useState } from 'react'
import { AclEditor, AclEditorProps } from '../AclEditor/AclEditor'
import useUpdateAcl from '../AclEditor/useUpdateAcl'
import { DialogBase } from '../DialogBase'
import { displayToast } from '../ToastMessage/ToastMessage'

export const EVALUATION_PERMISSION_LEVELS: PermissionLevel[] = [
  'CAN_VIEW',
  'CAN_SUBMIT_EVALUATION',
  'CAN_SCORE_EVALUATION',
  'CAN_ADMINISTER_EVALUATION',
]

export const PERMISSIONS_SAVED_MESSAGE =
  'Permissions were successfully saved to Synapse'
export const CANNOT_MODIFY_OWN_PERMISSIONS_MESSAGE =
  'Current user permissions cannot be modified. Please select a different user.'

export const getEvaluationSharingTitle = (name: string, id: string) =>
  `Sharing Settings - ${name} (${id})`

export type EvaluationAclEditorDialogProps = {
  open: boolean
  evaluation: Pick<Evaluation, 'id' | 'name'>
  onClose: () => void
  /** Called after the ACL is saved */
  onSaved?: () => void
}

/** Views and edits who may view, submit to, score and administer an evaluation queue */
export function EvaluationAclEditorDialog(
  props: EvaluationAclEditorDialogProps,
) {
  const { open, evaluation, onClose } = props
  return (
    <DialogBase
      open={open}
      title={getEvaluationSharingTitle(evaluation.name ?? '', evaluation.id!)}
      onCancel={onClose}
      maxWidth="md"
      fullWidth
      content={<EvaluationAclEditorDialogBody {...props} />}
    />
  )
}

function EvaluationAclEditorDialogBody(props: EvaluationAclEditorDialogProps) {
  const { evaluation, onClose, onSaved } = props
  const evaluationId = evaluation.id!
  const [error, setError] = useState<string | null>(null)

  const { data: currentUser } = useGetCurrentUserProfile()
  const {
    data: permissions,
    isLoading: isLoadingPermissions,
    error: permissionsError,
  } = useGetUserEvaluationPermissions(evaluationId)
  const {
    data: originalAcl,
    isLoading: isLoadingAcl,
    error: aclError,
  } = useGetEvaluationAcl(evaluationId, {
    // Re-fetching would discard the user's pending edits; dropping the cache on close makes each open start from the current ACL
    staleTime: Infinity,
    gcTime: 0,
  })
  const { data: realmPrincipals } = useGetRealmPrincipals()

  const originalResourceAccess = useMemo(
    () =>
      consolidateResourceAccessList(
        convertResourceAccessSetToSRC(originalAcl?.resourceAccess),
      ),
    [originalAcl],
  )

  const {
    resourceAccessList,
    setResourceAccessList,
    addResourceAccessItem,
    updateResourceAccessItem,
    removeResourceAccessItem,
    resetDirtyState,
  } = useUpdateAcl({ onChange: () => setError(null), onError: setError })

  useEffect(() => {
    if (originalAcl) {
      resetDirtyState()
      setResourceAccessList(originalResourceAccess)
    }
  }, [
    originalAcl,
    originalResourceAccess,
    resetDirtyState,
    setResourceAccessList,
  ])

  const { mutate: updateAcl, isPending: isSaving } = useUpdateEvaluationAcl({
    onSuccess: () => {
      displayToast(PERMISSIONS_SAVED_MESSAGE, 'success', { title: 'Success' })
      onClose()
      onSaved?.()
    },
    onError: e => setError(e.reason),
  })

  const loadError = permissionsError ?? aclError
  const canChangePermissions = permissions?.canChangePermissions ?? false
  // GWT parity: the caller's own entry could lock them out, and the public groups are only added or removed together by the public toggle
  const lockedPrincipalIds = new Set([
    currentUser?.ownerId,
    realmPrincipals?.publicGroup,
    realmPrincipals?.authenticatedUsers,
    realmPrincipals?.anonymousUser,
  ])
  const canEditEntry: AclEditorProps['canEdit'] = canChangePermissions
    ? resourceAccess =>
        !lockedPrincipalIds.has(String(resourceAccess.principalId))
    : false
  const hasChanges =
    originalAcl != null &&
    !resourceAccessListIsEqual(originalResourceAccess, resourceAccessList)

  return (
    <Stack sx={{ width: '100%', gap: 2 }}>
      {loadError ? (
        <Alert severity="error">{loadError.reason}</Alert>
      ) : (
        <AclEditor
          resourceAccessList={resourceAccessList}
          availablePermissionLevels={EVALUATION_PERMISSION_LEVELS}
          isLoading={isLoadingAcl || isLoadingPermissions}
          canEdit={canEditEntry}
          canRemoveEntry={canEditEntry}
          isInherited={false}
          emptyText=""
          onAddPrincipalToAcl={principalId => {
            if (currentUser?.ownerId === String(principalId)) {
              setError(CANNOT_MODIFY_OWN_PERMISSIONS_MESSAGE)
            } else {
              addResourceAccessItem(
                principalId,
                getAccessTypeFromPermissionLevel('CAN_VIEW'),
              )
            }
          }}
          updateResourceAccessItem={updateResourceAccessItem}
          removeResourceAccessItem={removeResourceAccessItem}
          showAddRemovePublicButton={true}
          showNotifyCheckbox={false}
        />
      )}
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" sx={{ justifyContent: 'flex-end', gap: 1 }}>
        <Button variant="outlined" onClick={onClose}>
          Cancel
        </Button>
        {canChangePermissions && !loadError && (
          <Button
            variant="contained"
            disabled={!hasChanges || isSaving}
            onClick={() =>
              updateAcl(
                updateACLWithSRCResourceAccessList(
                  originalAcl,
                  resourceAccessList,
                ),
              )
            }
          >
            Save
          </Button>
        )}
      </Stack>
    </Stack>
  )
}
