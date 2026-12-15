import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useChangeEntityDataType } from '@/synapse-queries/entity/useEntity'
import { Typography } from '@mui/material'
import { DataType } from '@sage-bionetworks/synapse-client'

export const ALLOW_ANONYMOUS_DOWNLOAD_CONFIRM_TITLE =
  'Allow anonymous download?'
export const DISALLOW_ANONYMOUS_DOWNLOAD_CONFIRM_TITLE =
  'Disallow anonymous download?'

export const getAllowAnonymousDownloadMessage = (entityDisplay: string) =>
  `This marks the ${entityDisplay} as Open Data: anyone who can view it will be able to download it, including anonymous users if it is shared with the public. Access requirements still apply. This replaces its current data type (including any aggregate data configuration). Never allow anonymous download of sensitive data.`
export const getDisallowAnonymousDownloadMessage = (entityDisplay: string) =>
  `This removes the Open Data status of the ${entityDisplay}. Users will need the Download permission to download it, so anonymous users will no longer be able to.`
export const getAnonymousDownloadAllowedMessage = (entityDisplay: string) =>
  `Anonymous download is now allowed for the ${entityDisplay}.`
export const getAnonymousDownloadDisallowedMessage = (entityDisplay: string) =>
  `Anonymous download is no longer allowed for the ${entityDisplay}.`

export type ChangeOpenDataDialogProps = {
  open: boolean
  onClose: () => void
  entityId: string
  entityName: string
  /** The entity's type as the menu names it */
  entityTypeName: string
  /** Whether the entity is Open Data now; the dialog offers the opposite */
  isEntityOpenData: boolean
  onEntityUpdated?: (entityId: string) => void
}

/**
 * Asks an ACT member to confirm making an entity Open Data (downloadable by anyone who can view it), or making it
 * sensitive data again, then changes its data type.
 */
export default function ChangeOpenDataDialog(props: ChangeOpenDataDialogProps) {
  const {
    open,
    onClose,
    entityId,
    entityName,
    entityTypeName,
    isEntityOpenData,
    onEntityUpdated,
  } = props
  const entityDisplay = `${entityTypeName} ${entityName} (${entityId})`

  const { mutate: changeDataType, isPending } = useChangeEntityDataType({
    onSuccess: () => {
      onClose()
      displayToast(
        isEntityOpenData
          ? getAnonymousDownloadDisallowedMessage(entityDisplay)
          : getAnonymousDownloadAllowedMessage(entityDisplay),
        'success',
      )
      onEntityUpdated?.(entityId)
    },
    onError: error => {
      onClose()
      displayToast(error.reason, 'danger')
    },
  })

  return (
    <ConfirmationDialog
      open={open}
      title={
        isEntityOpenData
          ? DISALLOW_ANONYMOUS_DOWNLOAD_CONFIRM_TITLE
          : ALLOW_ANONYMOUS_DOWNLOAD_CONFIRM_TITLE
      }
      onCancel={onClose}
      onConfirm={() =>
        changeDataType({
          id: entityId,
          type: isEntityOpenData ? DataType.SENSITIVE_DATA : DataType.OPEN_DATA,
        })
      }
      cancelButtonProps={{ disabled: isPending }}
      confirmButtonProps={{ loading: isPending }}
      content={
        <Typography variant="body1">
          {isEntityOpenData
            ? getDisallowAnonymousDownloadMessage(entityDisplay)
            : getAllowAnonymousDownloadMessage(entityDisplay)}
        </Typography>
      }
    />
  )
}
