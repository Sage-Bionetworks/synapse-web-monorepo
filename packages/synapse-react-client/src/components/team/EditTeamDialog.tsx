import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import TextField from '@/components/TextField/TextField'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { SYNAPSE_STORAGE_LOCATION_ID } from '@/synapse-client/SynapseClient'
import { useGetStablePresignedUrl } from '@/synapse-queries/file/useFiles'
import { useSynapseMultipartUpload } from '@/synapse-queries/file/useSynapseMultipartUpload'
import { useGetRealmPrincipals } from '@/synapse-queries/realm/useRealmPrincipals'
import { useGetTeamAcl, useUpdateTeam } from '@/synapse-queries/team/useTeam'
import { fixDefaultContentType } from '@/utils/ContentTypeUtils'
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import Close from '@mui/icons-material/Close'
import Upload from '@mui/icons-material/Upload'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormLabel,
  IconButton,
  Radio,
  RadioGroup,
  Stack,
  Tooltip,
} from '@mui/material'
import {
  AccessControlList,
  ResourceAccess,
  ResourceAccessAccessTypeEnum,
  Team,
} from '@sage-bionetworks/synapse-client'
import { FileHandleAssociateType } from '@sage-bionetworks/synapse-types'
import { ChangeEvent, useEffect, useState } from 'react'

export const EDIT_TEAM_TITLE = 'Edit Team'
export const TEAM_NAME_REQUIRED_TEXT = 'You must provide a name.'
export const TEAM_UPDATED_TEXT = 'Team successfully updated'
export const PUBLIC_MESSAGING_TEXT =
  'Any Synapse user can send messages to this team'
export const UPLOAD_ICON_TEXT = 'Upload new icon'
export const REMOVE_ICON_LABEL = 'Remove icon'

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

const ICON_PREVIEW_SIZE = '150px'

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

type NewIcon = { fileHandleId: string; previewUrl: string }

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
  // undefined keeps the current icon; null removes it
  const [newIcon, setNewIcon] = useState<NewIcon | null>()
  const [validationError, setValidationError] = useState<string>()

  const { dataUrl: currentIconUrl } =
    useGetStablePresignedUrl(
      {
        fileHandleId: team.icon ?? '',
        associateObjectId: team.id!,
        associateObjectType: FileHandleAssociateType.TeamAttachment,
      },
      false,
      { enabled: !!team.icon },
    ) ?? {}

  const {
    mutate: upload,
    isPending: isUploading,
    error: uploadError,
  } = useSynapseMultipartUpload()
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
    canMessage !== initialCanMessage ||
    newIcon !== undefined

  const { setIsEditing } = useGlobalIsEditingContext()
  useEffect(() => {
    setIsEditing(open && isDirty)
    return () => setIsEditing(false)
  }, [open, isDirty, setIsEditing])

  const previewUrl = newIcon?.previewUrl
  useEffect(
    () => () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    },
    [previewUrl],
  )

  function onIconSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }
    upload(
      {
        blob: file,
        fileName: file.name,
        contentType: fixDefaultContentType(file.type, file.name),
        storageLocationId: SYNAPSE_STORAGE_LOCATION_ID,
        abortController: undefined,
      },
      {
        onSuccess: ({ fileHandleId }) =>
          setNewIcon({
            fileHandleId,
            previewUrl: URL.createObjectURL(file),
          }),
      },
    )
  }

  function save() {
    const trimmedName = name.trim()
    if (trimmedName === '') {
      setValidationError(TEAM_NAME_REQUIRED_TEXT)
      return
    }
    setValidationError(undefined)
    const icon =
      newIcon === undefined ? team.icon : (newIcon?.fileHandleId ?? undefined)
    updateTeam({
      team: {
        ...team,
        ...TEAM_ACCESS_FIELDS[access],
        name: trimmedName,
        description,
        icon,
      },
      acl:
        canMessage === initialCanMessage
          ? undefined
          : setPublicMessaging(acl, authenticatedUsersId, canMessage),
    })
  }

  const shownIconUrl =
    newIcon === undefined ? currentIconUrl : newIcon?.previewUrl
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
          <Stack direction="row" sx={{ alignItems: 'center', gap: 2 }}>
            {shownIconUrl && (
              <Box sx={{ position: 'relative' }}>
                <Avatar
                  src={shownIconUrl}
                  alt=""
                  sx={{ width: ICON_PREVIEW_SIZE, height: ICON_PREVIEW_SIZE }}
                />
                <Tooltip title={REMOVE_ICON_LABEL}>
                  <IconButton
                    aria-label={REMOVE_ICON_LABEL}
                    size="small"
                    onClick={() => setNewIcon(null)}
                    sx={{ position: 'absolute', top: 0, right: 0 }}
                  >
                    <Close />
                  </IconButton>
                </Tooltip>
              </Box>
            )}
            <Button
              component="label"
              variant="outlined"
              startIcon={<Upload />}
              loading={isUploading}
            >
              {UPLOAD_ICON_TEXT}
              <input
                hidden
                type="file"
                accept="image/*"
                onChange={onIconSelected}
              />
            </Button>
          </Stack>
          {uploadError && <ErrorBanner error={uploadError} />}
          {errorText && <Alert severity="error">{errorText}</Alert>}
        </Stack>
      }
      confirmButtonProps={{
        children: 'Save',
        disabled: isSaving || isUploading,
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
 * Edits a team's name, description, who may join, whether any signed-in user may message it, and its icon. The host
 * is told about unsaved changes while the form differs from the team.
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
