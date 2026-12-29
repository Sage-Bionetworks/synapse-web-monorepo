import AccessRequirementList from '@/components/AccessRequirementList/AccessRequirementList'
import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import {
  getTeamAccessRequirementsQueryOptions,
  useGetAccessRequirementStatuses,
} from '@/synapse-queries/dataaccess/useAccessRequirements'
import {
  useAddMemberToTeam,
  useGetMembershipStatus,
  useRequestToJoinTeam,
} from '@/synapse-queries/team/useTeamMembers'
import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import { storeRedirectURLForOneSageLoginAndGotoURL } from '@/utils/AppUtils/AppUtils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { useOneSageURL } from '@/utils/hooks/useOneSageURL'
import Add from '@mui/icons-material/Add'
import { Alert, Box, Button, Collapse, Stack, TextField } from '@mui/material'
import {
  RestrictableObjectType,
  TeamMembershipStatus,
} from '@sage-bionetworks/synapse-types'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ACCEPT_TEAM_INVITATION_ERROR_MESSAGE } from '../invitation/utils/constants'

export const JOIN_TEXT = 'Join'
export const ANONYMOUS_JOIN_TITLE = 'Login or Register'
export const ANONYMOUS_JOIN_TEXT =
  'Please sign in or register for a free Synapse account to join.'
export const REQUEST_SENT_TEXT = 'Your request to join this team has been sent.'
export const REQUEST_TO_JOIN_TEXT = 'Request to Join Team'
export const REQUEST_MESSAGE_PLACEHOLDER = 'Enter message... (optional)'
export const SEND_REQUEST_TEXT = 'Send request'
export const REQUEST_SENT_TOAST_TEXT = 'Request Sent'
export const UNKNOWN_STATE_TEXT = 'Unable to determine state'

export type JoinTeamButtonProps = {
  teamId: string
  /** Called after the user joined or sent a request, with the user's new membership status */
  onJoined?: (status: TeamMembershipStatus) => void
  disabled?: boolean
  /** Called when joining or sending a request starts (`true`) and when it ends (`false`) */
  onPendingChange?: (isPending: boolean) => void
}

type JoinTeamState = 'join' | 'requestSent' | 'request' | 'member' | 'unknown'

function getJoinTeamState(status: TeamMembershipStatus): JoinTeamState {
  if (status.isMember) return 'member'
  if (status.canJoin) return 'join'
  if (status.hasOpenRequest) return 'requestSent'
  if (status.membershipApprovalRequired && !status.hasOpenInvitation)
    return 'request'
  // Joining runs the team's access requirements first; the server then reports whether the user can join
  if (status.hasUnmetAccessRequirement) return 'join'
  return 'unknown'
}

function AnonymousJoinButton() {
  const [showPrompt, setShowPrompt] = useState(false)
  const oneSageURL = useOneSageURL()
  return (
    <>
      <Button variant="contained" onClick={() => setShowPrompt(true)}>
        {JOIN_TEXT}
      </Button>
      <ConfirmationDialog
        open={showPrompt}
        title={ANONYMOUS_JOIN_TITLE}
        content={ANONYMOUS_JOIN_TEXT}
        onCancel={() => setShowPrompt(false)}
        onConfirm={() =>
          storeRedirectURLForOneSageLoginAndGotoURL(oneSageURL.toString())
        }
      />
    </>
  )
}

function TeamRequirementsDialog(props: {
  teamId: string
  requirementIds: string[]
  confirmText: string
  isPending: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const {
    teamId,
    requirementIds,
    confirmText,
    isPending,
    onConfirm,
    onCancel,
  } = props
  const statuses = useGetAccessRequirementStatuses(requirementIds)
  const meetsAllRequirements = statuses.every(
    result => result.status === 'success' && result.data.isApproved,
  )
  return (
    <AccessRequirementList
      dialogTitle={JOIN_TEXT}
      subjectId={teamId}
      subjectType={RestrictableObjectType.TEAM}
      teamId={teamId}
      renderAsModal={true}
      onHide={onCancel}
      customDialogActions={
        <>
          <Button variant="outlined" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={onConfirm}
            loading={isPending}
            disabled={!meetsAllRequirements}
          >
            {confirmText}
          </Button>
        </>
      }
    />
  )
}

function SignedInJoinTeamButton(
  props: JoinTeamButtonProps & { userId: string },
) {
  const { teamId, userId, onJoined, disabled, onPendingChange } = props
  const synapseContext = useSynapseContext()
  const queryClient = useQueryClient()
  const [showRequestForm, setShowRequestForm] = useState(false)
  const [message, setMessage] = useState('')
  const [requirementsDialog, setRequirementsDialog] = useState<{
    requirementIds: string[]
    confirmText: string
  } | null>(null)

  const {
    data: status,
    isLoading: statusIsLoading,
    error: statusError,
    refetch: refetchStatus,
  } = useGetMembershipStatus(teamId, userId)

  const { mutateAsync: addMember } = useAddMemberToTeam()
  const { mutateAsync: requestToJoin } = useRequestToJoinTeam({})

  // The requirements the user just met can change whether they may join, so the server's current status decides
  const joinOrRequest = async () => {
    const { data: currentStatus } = await refetchStatus()
    if (!currentStatus) return
    if (currentStatus.canJoin) {
      await addMember({ teamId, userId })
    } else if (!currentStatus.hasOpenRequest) {
      await requestToJoin({ teamId, userId, message })
      displayToast(REQUEST_SENT_TOAST_TEXT, 'success')
    }
    setRequirementsDialog(null)
    setShowRequestForm(false)
    const { data: newStatus } = await refetchStatus()
    if (newStatus) onJoined?.(newStatus)
  }
  // The requirements matter only once the user asks to join, so they are loaded on click. Confirming the
  // requirements dialog joins without loading them again.
  const { mutate: submit, isPending } = useMutation<
    void,
    Error,
    { confirmText: string; checkRequirements: boolean }
  >({
    mutationFn: async ({ confirmText, checkRequirements }) => {
      if (checkRequirements) {
        const accessRequirements = await queryClient.query(
          getTeamAccessRequirementsQueryOptions(teamId, synapseContext),
        )
        if (accessRequirements.length > 0) {
          setRequirementsDialog({
            requirementIds: accessRequirements.map(ar => String(ar.id)),
            confirmText,
          })
          return
        }
      }
      await joinOrRequest()
    },
    onMutate: () => onPendingChange?.(true),
    onError: error => {
      displayToast(error.message, 'danger', {
        title: ACCEPT_TEAM_INVITATION_ERROR_MESSAGE,
      })
    },
    onSettled: () => onPendingChange?.(false),
  })

  if (statusError) {
    return <Alert severity="error">{statusError.reason}</Alert>
  }
  if (statusIsLoading || !status) {
    return (
      <Button variant="contained" loading disabled>
        {JOIN_TEXT}
      </Button>
    )
  }

  const state = getJoinTeamState(status)
  let content
  switch (state) {
    case 'member':
      return null
    case 'requestSent':
      return <Alert severity="info">{REQUEST_SENT_TEXT}</Alert>
    case 'unknown':
      return <Alert severity="error">{UNKNOWN_STATE_TEXT}</Alert>
    case 'join':
      content = (
        <Button
          variant="contained"
          loading={isPending}
          disabled={disabled}
          onClick={() =>
            submit({ confirmText: JOIN_TEXT, checkRequirements: true })
          }
        >
          {JOIN_TEXT}
        </Button>
      )
      break
    case 'request':
      content = (
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          <Button
            variant="contained"
            startIcon={<Add />}
            disabled={disabled}
            onClick={() => setShowRequestForm(show => !show)}
          >
            {REQUEST_TO_JOIN_TEXT}
          </Button>
          <Collapse in={showRequestForm} sx={{ width: '100%' }}>
            <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
              <TextField
                multiline
                fullWidth
                minRows={2}
                placeholder={REQUEST_MESSAGE_PLACEHOLDER}
                slotProps={{
                  htmlInput: { 'aria-label': REQUEST_MESSAGE_PLACEHOLDER },
                }}
                value={message}
                onChange={e => setMessage(e.target.value)}
              />
              <Button
                variant="contained"
                loading={isPending}
                disabled={disabled}
                onClick={() =>
                  submit({
                    confirmText: SEND_REQUEST_TEXT,
                    checkRequirements: true,
                  })
                }
              >
                {SEND_REQUEST_TEXT}
              </Button>
            </Stack>
          </Collapse>
        </Stack>
      )
      break
  }

  return (
    <Box>
      {content}
      {requirementsDialog && (
        <TeamRequirementsDialog
          teamId={teamId}
          requirementIds={requirementsDialog.requirementIds}
          confirmText={requirementsDialog.confirmText}
          isPending={isPending}
          onConfirm={() =>
            submit({
              confirmText: requirementsDialog.confirmText,
              checkRequirements: false,
            })
          }
          onCancel={() => setRequirementsDialog(null)}
        />
      )}
    </Box>
  )
}

/**
 * Lets the current user join a team, or ask to join one that needs a manager's approval. The user first meets the
 * team's access requirements; a signed-out user is asked to sign in. Shows nothing for a member.
 */
export default function JoinTeamButton(props: JoinTeamButtonProps) {
  const { isAuthenticated } = useSynapseContext()
  const { data: currentUser } = useGetCurrentUserProfile({
    enabled: isAuthenticated,
  })
  if (!isAuthenticated) {
    return <AnonymousJoinButton />
  }
  if (!currentUser) {
    return (
      <Button variant="contained" loading disabled>
        {JOIN_TEXT}
      </Button>
    )
  }
  return <SignedInJoinTeamButton {...props} userId={currentUser.ownerId} />
}
