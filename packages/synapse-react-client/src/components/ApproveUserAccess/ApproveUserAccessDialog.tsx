import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { DialogBase } from '@/components/DialogBase'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import UserSearchBox from '@/components/UserSearchBox/UserSearchBox'
import {
  useCreateAccessApproval,
  useGetAccessRequirementsForEntity,
} from '@/synapse-queries/dataaccess/useAccessRequirements'
import { useRevokeAccessApprovals } from '@/synapse-queries/dataaccess/useRevokeAccessApprovals'
import { useSendMessage } from '@/synapse-queries/message/useMessage'
import { sanitize } from '@/utils/functions/SanitizeHtmlUtils'
import {
  Alert,
  Box,
  Button,
  FormControl,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  AccessRequirement,
  ApprovalState,
  TYPE_FILTER,
} from '@sage-bionetworks/synapse-types'
import { isRequestableAccessRequirement } from '@/utils/types/RequestableAccessRequirement'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { ReactNode, useId, useState } from 'react'
import AccessRequirementTerms from './AccessRequirementTerms'
import { useApprovalEmailTemplate } from './useApprovalEmailTemplate'

export const APPROVE_USER_ACCESS_DIALOG_TITLE = 'Approve User Access'
export const EMAIL_PREVIEW_DIALOG_TITLE = 'Email Message Preview'
export const ACCESS_REQUIREMENT_LABEL = 'Access Requirement'
export const USER_LABEL = 'User'
export const DATASET_LABEL = 'Dataset'
export const EMAIL_MESSAGE_LABEL = 'Email Message'
export const EMAIL_PREVIEW_BUTTON_TEXT = 'Email Preview'
export const APPROVE_BUTTON_TEXT = 'Approve'
export const REVOKE_BUTTON_TEXT = 'Revoke'
export const CHOOSE_ACCESS_REQUIREMENT_PLACEHOLDER =
  'Choose an access requirement...'
export const EMAIL_MESSAGE_PLACEHOLDER =
  'Enter a message to send the user upon approval...'
export const EMAIL_SUBJECT = 'Data access approval'
export const NO_USER_SELECTED = 'You must select a user to approve'
export const MESSAGE_BLANK =
  'You must enter an email message to approve this user'
export const APPROVE_BUT_FAIL_TO_EMAIL =
  'User has been approved, but an error was encountered while emailing them: '
export const APPROVED_USER = 'Successfully Approved User. '
export const REVOKED_USER = 'Successfully Revoked User Access. '
export const EMAIL_SENT = 'An email has been sent to notify them'
export const NO_COMPATIBLE_ARS_MESSAGE =
  'No access requirements that support this functionality were found.'

// Requestable requirements are approved and revoked through their data access submissions
// instead (PLFM-6209, SWC-5189).
function selectDirectlyApprovableRequirements(
  accessRequirements: AccessRequirement[],
) {
  return accessRequirements.filter(ar => !isRequestableAccessRequirement(ar))
}

export type ApproveUserAccessDialogProps = {
  open: boolean
  onClose: () => void
  /** The entity whose access requirements the user is approved for or revoked from */
  entityId: string
  /** Shown as the dataset the approval email is about */
  entityName: string
  /** Called after a user is approved (and emailed) or their approvals are revoked */
  onSuccess?: () => void
}

/**
 * Lets the ACT approve a user for one of the entity's access requirements, emailing them the dataset's approval
 * message, or revoke the user's approvals for it.
 */
export default function ApproveUserAccessDialog(
  props: ApproveUserAccessDialogProps,
) {
  // Mounted only while open, so each opening starts from a clean form
  if (!props.open) {
    return null
  }
  return <OpenApproveUserAccessDialog {...props} />
}

function Section(props: {
  label: ReactNode
  labelId?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <Box>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}
      >
        <Typography variant="headline3" component="h3" id={props.labelId}>
          {props.label}
        </Typography>
        {props.action}
      </Stack>
      {props.children}
    </Box>
  )
}

function OpenApproveUserAccessDialog(props: ApproveUserAccessDialogProps) {
  const { onClose, entityId, entityName, onSuccess } = props
  const idPrefix = useId()
  const accessRequirementLabelId = `${idPrefix}-access-requirement`
  const userInputId = `${idPrefix}-user`

  const {
    data: accessRequirements,
    isLoading: isLoadingAccessRequirements,
    error: accessRequirementsError,
  } = useGetAccessRequirementsForEntity(entityId, {
    select: selectDirectlyApprovableRequirements,
  })
  const {
    emailTemplate,
    isLoading: isLoadingEmailTemplate,
    error: emailTemplateError,
  } = useApprovalEmailTemplate(entityId)

  const [chosenAccessRequirementId, setChosenAccessRequirementId] =
    useState<string>()
  const [userId, setUserId] = useState<string | null>(null)
  // undefined until the ACT edits the message, which starts as the dataset's email template
  const [editedMessage, setEditedMessage] = useState<string>()
  const [error, setError] = useState<string | SynapseClientError>()
  const [showPreview, setShowPreview] = useState(false)
  // The approval already created when its email failed, so a retry only resends the email
  const [approval, setApproval] = useState<{
    userId: string
    accessRequirementId: string
  }>()

  const accessRequirementId =
    chosenAccessRequirementId ?? accessRequirements?.[0]?.id.toString()
  const accessRequirement = accessRequirements?.find(
    ar => ar.id.toString() === accessRequirementId,
  )
  const message = editedMessage ?? emailTemplate

  const { mutate: sendMessage, isPending: isSendingMessage } = useSendMessage()
  const { mutate: createAccessApproval, isPending: isCreatingApproval } =
    useCreateAccessApproval()
  const { mutate: revokeAccessApprovals, isPending: isRevoking } =
    useRevokeAccessApprovals()
  const isApproving = isCreatingApproval || isSendingMessage
  const isProcessing = isApproving || isRevoking

  function sendApprovalEmail(recipientId: string, body: string) {
    sendMessage(
      { recipients: [recipientId], subject: EMAIL_SUBJECT, body },
      {
        onError: e => setError(APPROVE_BUT_FAIL_TO_EMAIL + e.reason),
        onSuccess: () => {
          displayToast(APPROVED_USER + EMAIL_SENT, 'success')
          onClose()
        },
      },
    )
  }

  function onApprove() {
    if (!userId) {
      setError(NO_USER_SELECTED)
      return
    }
    if (!message) {
      setError(MESSAGE_BLANK)
      return
    }
    setError(undefined)
    if (
      approval?.userId === userId &&
      approval.accessRequirementId === accessRequirementId
    ) {
      sendApprovalEmail(userId, message)
      return
    }
    // The legacy CreateAccessApprovalRequest type requires submitterId and state.
    createAccessApproval(
      {
        requirementId: Number(accessRequirementId),
        accessorId: userId,
        submitterId: userId,
        state: ApprovalState.APPROVED,
      },
      {
        onError: setError,
        onSuccess: () => {
          setApproval({ userId, accessRequirementId: accessRequirementId! })
          onSuccess?.()
          sendApprovalEmail(userId, message)
        },
      },
    )
  }

  function onRevoke() {
    if (!userId) {
      setError(NO_USER_SELECTED)
      return
    }
    setError(undefined)
    revokeAccessApprovals(
      { requirementId: accessRequirementId!, accessorId: userId },
      {
        onError: setError,
        onSuccess: () => {
          displayToast(REVOKED_USER, 'success')
          onSuccess?.()
          onClose()
        },
      },
    )
  }

  const hasApprovableRequirements =
    accessRequirements != null && accessRequirements.length > 0

  let content: ReactNode
  if (isLoadingAccessRequirements) {
    content = <SynapseSpinner />
  } else if (accessRequirementsError) {
    content = <ErrorBanner error={accessRequirementsError} />
  } else if (!hasApprovableRequirements) {
    content = <Alert severity="error">{NO_COMPATIBLE_ARS_MESSAGE}</Alert>
  } else {
    content = (
      <Stack sx={{ gap: 3 }}>
        <Section
          label={ACCESS_REQUIREMENT_LABEL}
          labelId={accessRequirementLabelId}
        >
          <FormControl fullWidth>
            <Select
              labelId={accessRequirementLabelId}
              value={accessRequirementId ?? ''}
              displayEmpty
              renderValue={value =>
                value || CHOOSE_ACCESS_REQUIREMENT_PLACEHOLDER
              }
              onChange={e => setChosenAccessRequirementId(e.target.value)}
            >
              {accessRequirements.map(ar => (
                <MenuItem key={ar.id} value={ar.id.toString()}>
                  {ar.id}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {accessRequirement && (
            <Box
              sx={{
                mt: 2,
                p: 1.5,
                border: 1,
                borderColor: 'grey.300',
                borderRadius: 1,
              }}
            >
              <AccessRequirementTerms
                key={accessRequirement.id}
                accessRequirement={accessRequirement}
              />
            </Box>
          )}
        </Section>
        <Section label={<label htmlFor={userInputId}>{USER_LABEL}</label>}>
          <UserSearchBox
            inputId={userInputId}
            typeFilter={TYPE_FILTER.USERS_ONLY}
            value={userId}
            onChange={principalId => setUserId(principalId)}
          />
        </Section>
        <Section label={DATASET_LABEL}>
          <Typography
            variant="body1"
            sx={{ p: 1, bgcolor: 'grey.100', borderRadius: 1 }}
          >
            {entityName}
          </Typography>
        </Section>
        <Section
          label={EMAIL_MESSAGE_LABEL}
          action={
            !isLoadingEmailTemplate && (
              <Button variant="outlined" onClick={() => setShowPreview(true)}>
                {EMAIL_PREVIEW_BUTTON_TEXT}
              </Button>
            )
          }
        >
          {isLoadingEmailTemplate ? (
            <SynapseSpinner />
          ) : (
            <TextField
              fullWidth
              multiline
              minRows={8}
              slotProps={{
                htmlInput: { 'aria-label': EMAIL_MESSAGE_LABEL },
              }}
              placeholder={EMAIL_MESSAGE_PLACEHOLDER}
              value={message}
              onChange={e => setEditedMessage(e.target.value)}
            />
          )}
          {emailTemplateError && (
            <Box sx={{ mt: 1 }}>
              <ErrorBanner error={emailTemplateError} />
            </Box>
          )}
        </Section>
        {error && <ErrorBanner error={error} />}
      </Stack>
    )
  }

  return (
    <>
      <DialogBase
        open
        title={APPROVE_USER_ACCESS_DIALOG_TITLE}
        onCancel={() => {
          if (!isProcessing) {
            onClose()
          }
        }}
        maxWidth="md"
        content={content}
        actions={
          <>
            <Button variant="text" disabled={isProcessing} onClick={onClose}>
              Cancel
            </Button>
            {hasApprovableRequirements && (
              <>
                <Button
                  variant="contained"
                  color="warning"
                  loading={isRevoking}
                  disabled={isProcessing}
                  onClick={onRevoke}
                >
                  {REVOKE_BUTTON_TEXT}
                </Button>
                <Button
                  variant="contained"
                  loading={isApproving}
                  disabled={isProcessing}
                  onClick={onApprove}
                >
                  {APPROVE_BUTTON_TEXT}
                </Button>
              </>
            )}
          </>
        }
      />
      <ConfirmationDialog
        open={showPreview}
        title={EMAIL_PREVIEW_DIALOG_TITLE}
        content={
          <div dangerouslySetInnerHTML={{ __html: sanitize(message) }} />
        }
        confirmButtonProps={{ children: 'Close' }}
        hasCancelButton={false}
        onConfirm={() => setShowPreview(false)}
        onCancel={() => setShowPreview(false)}
      />
    </>
  )
}
