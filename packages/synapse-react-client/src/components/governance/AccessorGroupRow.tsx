import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { UserBadge } from '@/components/UserCard/UserBadge'
import { useRevokeAccessorGroup } from '@/synapse-queries/dataaccess/useActReview'
import { useGetUserGroupHeader } from '@/synapse-queries/user/useUserGroupHeader'
import { Button, Stack, TableCell, TableRow } from '@mui/material'
import { AccessorGroup } from '@sage-bionetworks/synapse-client'
import { useState } from 'react'
import { getAccessorGroupExpiresOnText } from './getAccessorGroupsCsv'

export const REVOKE_TEXT = 'Revoke'
export const REVOKE_CONFIRM_TITLE = 'Revoke access?'
export const REVOKE_CONFIRM_TEXT =
  'Accessors will lose access to resources that this approval grants. Are you sure?'
export const REVOKE_SUCCESS_TEXT = 'Successfully revoked access.'

export type AccessorGroupRowProps = { accessorGroup: AccessorGroup }

type RowDialog = 'revoke'

/** The accessor's Synapse email, from the same cached header as the accessor's badge */
function AccessorEmail({ principalId }: { principalId: string }) {
  const { data: header } = useGetUserGroupHeader(principalId)
  return header ? <span>{`${header.userName}@synapse.org`}</span> : null
}

/** One accessor group: its submitter, accessors, expiration and emails, with Revoke */
export default function AccessorGroupRow({
  accessorGroup,
}: AccessorGroupRowProps) {
  const accessRequirementId = accessorGroup.accessRequirementId ?? ''
  const submitterId = accessorGroup.submitterId ?? ''
  const accessorIds = accessorGroup.accessorIds ?? []
  const [openDialog, setOpenDialog] = useState<RowDialog | null>(null)
  const {
    mutate: revoke,
    isPending: isRevoking,
    error: revokeError,
  } = useRevokeAccessorGroup({
    onSuccess: () => displayToast(REVOKE_SUCCESS_TEXT, 'info'),
  })
  const closeDialog = () => setOpenDialog(null)

  return (
    <TableRow>
      <TableCell>
        <Button
          color="error"
          variant="contained"
          disabled={isRevoking}
          onClick={() => setOpenDialog('revoke')}
        >
          {REVOKE_TEXT}
        </Button>
        {revokeError && <ErrorBanner error={revokeError} />}
        <ConfirmationDialog
          open={openDialog === 'revoke'}
          title={REVOKE_CONFIRM_TITLE}
          content={REVOKE_CONFIRM_TEXT}
          onCancel={closeDialog}
          onConfirm={() => {
            closeDialog()
            revoke({ accessRequirementId, submitterId })
          }}
          confirmButtonProps={{ children: REVOKE_TEXT, color: 'error' }}
        />
      </TableCell>
      <TableCell>
        <UserBadge userId={submitterId} />
      </TableCell>
      <TableCell>
        <Stack sx={{ gap: 0.5 }}>
          {accessorIds.map(id => (
            <UserBadge key={id} userId={id} />
          ))}
        </Stack>
      </TableCell>
      <TableCell>
        {getAccessorGroupExpiresOnText(accessorGroup.expiredOn)}
      </TableCell>
      <TableCell>
        <Stack>
          {accessorIds.map(id => (
            <AccessorEmail key={id} principalId={id} />
          ))}
        </Stack>
      </TableCell>
    </TableRow>
  )
}
