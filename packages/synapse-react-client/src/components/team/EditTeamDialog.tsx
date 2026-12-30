import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import TextField from '@/components/TextField/TextField'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useGetRealmPrincipals } from '@/synapse-queries/realm/useRealmPrincipals'
import { useGetTeamAcl, useUpdateTeam } from '@/synapse-queries/team/useTeam'
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import {
  Alert,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
} from '@mui/material'
import {
  AccessControlList,
  ResourceAccess,
  ResourceAccessAccessTypeEnum,
  Team,
} from '@sage-bionetworks/synapse-client'
import { useEffect, useState } from 'react'

export const EDIT_TEAM_TITLE = 'Edit Team'
export const TEAM_NAME_REQUIRED_TEXT = 'You must provide a name.'
export const TEAM_UPDATED_TEXT = 'Team successfully updated'
export const PUBLIC_MESSAGING_TEXT =
  'Any Synapse user can send messages to this team'

export type TeamAccess = 'managerApproval' | 'publicJoin' | 'locked'

export const TEAM_ACCESS_TEXT: Record<TeamAccess, string> = {
  managerApproval:
    'Users must be authorized by a team manager to join this team.',
  publicJoin: 'Users can join this team without team manager authorization.',
  locked:
    'Team is locked, users may not join or request access. New users must be invited by a team manager.',
}

const TEAM_ACCESS_FIELDS: Record<
  TeamAccess,
  Pick<Team, 'canPublicJoin' | 'canRequestMembership'>
> = {
  managerApproval: { canPublicJoin: false, canRequestMembership: undefined },
  publicJoin: { canPublicJoin: true, canRequestMembership: undefined },
  locked: { canPublicJoin: false, canRequestMembership: false },
}

/** What authenticated users may do on a team that anyone signed in can message */
const TEAM_MESSENGER_PERMISSIONS: ResourceAccessAccessTypeEnum[] = [
  ResourceAccessAccessTypeEnum.READ,
  ResourceAccessAccessTypeEnum.SEND_MESSAGE,
]

function getTeamAccess(team: Team): TeamAccess {
  if (team.canPublicJoin) {
    return 'publicJoin'
  }
  return team.canRequestMembership === false ? 'locked' : 'managerApproval'
}

function isTeamMessengerAccess(resourceAccess: ResourceAccess) {
  const accessTypes = Array.from(resourceAccess.accessType ?? [])
  return (
    accessTypes.length === TEAM_MESSENGER_PERMISSIONS.length &&
    TEAM_MESSENGER_PERMISSIONS.every(type => accessTypes.includes(type))
  )
}

/**
 * The ACL with authenticated users granted the messenger permissions, replacing what they had, or without their
 * entry when it grants exactly those permissions; other entries are kept.
 */
export function setPublicMessaging(
  acl: AccessControlList,
  authenticatedUsersId: number,
  canMessage: boolean,
): AccessControlList {
  const otherAccess = Array.from(acl.resourceAccess ?? []).filter(
    resourceAccess =>
      resourceAccess.principalId !== authenticatedUsersId ||
      (!canMessage && !isTeamMessengerAccess(resourceAccess)),
  )
  const resourceAccess = canMessage
    ? [
        ...otherAccess,
        {
          principalId: authenticatedUsersId,
          accessType: new Set(TEAM_MESSENGER_PERMISSIONS),
        },
      ]
    : otherAccess
  return { ...acl, resourceAccess: new Set(resourceAccess) }
}

type EditTeamFormProps = EditTeamDialogProps & {
  acl: AccessControlList
  authenticatedUsersId: number
}

function EditTeamForm({
  team,
  open,
  onClose,
  acl,
  authenticatedUsersId,
}: EditTeamFormProps) {
  const initialCanMessage = Array.from(acl.resourceAccess ?? []).some(
    resourceAccess =>
      resourceAccess.principalId === authenticatedUsersId &&
      isTeamMessengerAccess(resourceAccess),
  )
  const [name, setName] = useState(team.name ?? '')
  const [description, setDescription] = useState(team.description ?? '')
  const [access, setAccess] = useState<TeamAccess>(getTeamAccess(team))
  const [canMessage, setCanMessage] = useState(initialCanMessage)
  const [validationError, setValidationError] = useState<string>()

  const {
    mutate: updateTeam,
    isPending: isSaving,
    error: saveError,
  } = useUpdateTeam({
    onSuccess: () => {
      displayToast(TEAM_UPDATED_TEXT, 'success')
      onClose()
    },
  })

  const isDirty =
    name !== (team.name ?? '') ||
    description !== (team.description ?? '') ||
    access !== getTeamAccess(team) ||
    canMessage !== initialCanMessage

  const { setIsEditing } = useGlobalIsEditingContext()
  useEffect(() => {
    setIsEditing(open && isDirty)
    return () => setIsEditing(false)
  }, [open, isDirty, setIsEditing])

  function save() {
    const trimmedName = name.trim()
    if (trimmedName === '') {
      setValidationError(TEAM_NAME_REQUIRED_TEXT)
      return
    }
    setValidationError(undefined)
    updateTeam({
      team: {
        ...team,
        ...TEAM_ACCESS_FIELDS[access],
        name: trimmedName,
        description,
      },
      acl:
        canMessage === initialCanMessage
          ? undefined
          : setPublicMessaging(acl, authenticatedUsersId, canMessage),
    })
  }

  const errorText = validationError ?? saveError?.reason

  return (
    <ConfirmationDialog
      open={open}
      title={EDIT_TEAM_TITLE}
      content={
        <Stack sx={{ gap: 2 }}>
          <TextField
            id="editTeamName"
            label="Name"
            value={name}
            fullWidth
            onChange={event => setName(event.target.value)}
          />
          <TextField
            id="editTeamDescription"
            label="Description"
            value={description}
            fullWidth
            multiline
            minRows={3}
            onChange={event => setDescription(event.target.value)}
          />
          <FormControl>
            <FormLabel id="editTeamAccessLabel">Access</FormLabel>
            <RadioGroup
              aria-labelledby="editTeamAccessLabel"
              value={access}
              onChange={event => setAccess(event.target.value as TeamAccess)}
            >
              {(Object.keys(TEAM_ACCESS_TEXT) as TeamAccess[]).map(value => (
                <FormControlLabel
                  key={value}
                  value={value}
                  control={<Radio />}
                  label={TEAM_ACCESS_TEXT[value]}
                />
              ))}
            </RadioGroup>
          </FormControl>
          <FormControlLabel
            control={
              <Checkbox
                checked={canMessage}
                onChange={event => setCanMessage(event.target.checked)}
              />
            }
            label={PUBLIC_MESSAGING_TEXT}
          />
          {errorText && <Alert severity="error">{errorText}</Alert>}
        </Stack>
      }
      confirmButtonProps={{
        children: 'Save',
        disabled: isSaving,
        loading: isSaving,
      }}
      onConfirm={save}
      onCancel={onClose}
      maxWidth="md"
    />
  )
}

export type EditTeamDialogProps = {
  team: Team
  open: boolean
  onClose: () => void
}

/**
 * Edits a team's name, description, who may join and whether any signed-in user may message it. The host is
 * told about unsaved changes while the form differs from the team.
 */
export default function EditTeamDialog(props: EditTeamDialogProps) {
  const { team, open, onClose } = props
  const { data: acl, error: aclError } = useGetTeamAcl(team.id!, {
    enabled: open,
  })
  const { data: realmPrincipals, error: realmError } = useGetRealmPrincipals({
    enabled: open,
  })
  const authenticatedUsersId = realmPrincipals?.authenticatedUsers

  if (!open) {
    return null
  }
  if (acl && authenticatedUsersId) {
    // A reopened dialog starts again from the team as it is now
    return (
      <EditTeamForm
        key={team.etag}
        {...props}
        acl={acl}
        authenticatedUsersId={Number(authenticatedUsersId)}
      />
    )
  }
  const error = aclError ?? realmError
  return (
    <ConfirmationDialog
      open
      title={EDIT_TEAM_TITLE}
      content={error ? <ErrorBanner error={error} /> : <SynapseSpinner />}
      confirmButtonProps={{ children: 'Save', disabled: true }}
      onConfirm={() => {}}
      onCancel={onClose}
      maxWidth="md"
    />
  )
}
