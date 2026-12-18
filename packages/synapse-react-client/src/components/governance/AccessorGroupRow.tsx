import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { DialogBase } from '@/components/DialogBase'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { UserBadge } from '@/components/UserCard/UserBadge'
import { useRevokeAccessorGroup } from '@/synapse-queries/dataaccess/useActReview'
import { useGetUserGroupHeader } from '@/synapse-queries/user/useUserGroupHeader'
import MoreHoriz from '@mui/icons-material/MoreHoriz'
import {
  Button,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  TableCell,
  TableRow,
} from '@mui/material'
import { AccessorGroup } from '@sage-bionetworks/synapse-client'
import { useState } from 'react'
import AccessApprovalNotificationsDialog from './AccessApprovalNotificationsDialog'
import AccessRequirementCardById from './AccessRequirementCardById'
import { getAccessorGroupExpiresOnText } from './getAccessorGroupsCsv'

export const REVOKE_TEXT = 'Revoke'
export const REVOKE_CONFIRM_TITLE = 'Revoke access?'
export const REVOKE_CONFIRM_TEXT =
  'Accessors will lose access to resources that this approval grants. Are you sure?'
export const REVOKE_SUCCESS_TEXT = 'Successfully revoked access.'
export const ACCESS_REQUIREMENT_MENU_TEXT = 'Access Requirement'
export const NOTIFICATIONS_MENU_TEXT = 'Notifications'
export const ACCESSOR_GROUP_ACTIONS_LABEL = 'Accessor group actions'

export type AccessorGroupRowProps = { accessorGroup: AccessorGroup }

type RowDialog = 'revoke' | 'accessRequirement' | 'notifications'

/** The accessor's Synapse email, from the same cached header as the accessor's badge */
function AccessorEmail({ principalId }: { principalId: string }) {
  const { data: header } = useGetUserGroupHeader(principalId)
  return header ? <span>{`${header.userName}@synapse.org`}</span> : null
}

/** One accessor group: its submitter, accessors, expiration and emails, with Revoke and a menu of its details */
export default function AccessorGroupRow({
  accessorGroup,
}: AccessorGroupRowProps) {
  const accessRequirementId = accessorGroup.accessRequirementId ?? ''
  const submitterId = accessorGroup.submitterId ?? ''
  const accessorIds = accessorGroup.accessorIds ?? []
  const [openDialog, setOpenDialog] = useState<RowDialog | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const {
    mutate: revoke,
    isPending: isRevoking,
    error: revokeError,
  } = useRevokeAccessorGroup({
    onSuccess: () => displayToast(REVOKE_SUCCESS_TEXT, 'info'),
  })
  const closeDialog = () => setOpenDialog(null)
  const openFromMenu = (dialog: RowDialog) => {
    setMenuAnchor(null)
    setOpenDialog(dialog)
  }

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
      <TableCell align="center">
        <IconButton
          aria-label={ACCESSOR_GROUP_ACTIONS_LABEL}
          onClick={event => setMenuAnchor(event.currentTarget)}
        >
          <MoreHoriz />
        </IconButton>
        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={() => setMenuAnchor(null)}
        >
          <MenuItem onClick={() => openFromMenu('accessRequirement')}>
            {ACCESS_REQUIREMENT_MENU_TEXT}
          </MenuItem>
          <MenuItem onClick={() => openFromMenu('notifications')}>
            {NOTIFICATIONS_MENU_TEXT}
          </MenuItem>
        </Menu>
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
        {openDialog === 'accessRequirement' && (
          <DialogBase
            open
            title={ACCESS_REQUIREMENT_MENU_TEXT}
            content={
              <AccessRequirementCardById
                accessRequirementId={accessRequirementId}
              />
            }
            onCancel={closeDialog}
            hasCloseButton
            DialogProps={{ fullScreen: true }}
          />
        )}
        <AccessApprovalNotificationsDialog
          open={openDialog === 'notifications'}
          accessRequirementId={accessRequirementId}
          accessorIds={accessorIds}
          onClose={closeDialog}
        />
      </TableCell>
    </TableRow>
  )
}
