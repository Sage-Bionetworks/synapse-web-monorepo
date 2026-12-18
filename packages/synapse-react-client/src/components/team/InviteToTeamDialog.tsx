import CertificationRequiredDialog from '@/components/entity/actions/CertificationRequiredDialog'
import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import TextField from '@/components/TextField/TextField'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import UserOrTeamBadge from '@/components/UserOrTeamBadge/UserOrTeamBadge'
import {
  getInviteeKey,
  Invitee,
  useInviteToTeam,
} from '@/synapse-queries/team/useInviteToTeam'
import { useSearchUserGroupHeaders } from '@/synapse-queries/user/useUserGroupHeader'
import { useGetCurrentUserBundle } from '@/synapse-queries/user/useUserBundle'
import { useDebouncedEffect } from '@/utils/hooks/useDebouncedEffect'
import { USER_BUNDLE_MASK_IS_CERTIFIED } from '@/utils/SynapseConstants'
import { Alert, Autocomplete, Chip, Stack } from '@mui/material'
import { Team } from '@sage-bionetworks/synapse-client'
import { TYPE_FILTER, UserGroupHeader } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'

export const INVITE_USER_TITLE = 'Invite User'
export const INVITEE_LABEL = 'Name or Email Address'
export const INVITEE_PLACEHOLDER = 'Enter a name or email address...'
export const INVITATION_MESSAGE_LABEL = 'Invitation Message (Optional)'
export const SEND_INVITATIONS_TEXT = 'Send Invitation(s)'
export const INVITATIONS_SENT_TEXT = 'Invitation(s) Sent'
export const NO_INVITEES_TEXT =
  'Please add at least one user or email address and try again.'
export const INVALID_INVITEE_TEXT =
  'Please select a suggested user or provide a valid email address and try again.'

// As SynapseWebClient validates email addresses
const VALID_EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]+$/

type TypedInvitee =
  | { invitee: Invitee }
  | { error: 'empty' | 'invalid' | 'uncertified' }

/** What typed text invites: an email address, which only a certified inviter may invite */
function parseTypedInvitee(text: string, isCertified: boolean): TypedInvitee {
  const email = text.trim()
  if (email === '') {
    return { error: 'empty' }
  }
  if (!VALID_EMAIL_PATTERN.test(email)) {
    return { error: 'invalid' }
  }
  if (!isCertified) {
    return { error: 'uncertified' }
  }
  return { invitee: { kind: 'email', email } }
}

/** The invitees with the invitee added, unless it is already among them */
const withInvitee = (invitees: Invitee[], invitee: Invitee) =>
  invitees.some(other => getInviteeKey(other) === getInviteeKey(invitee))
    ? invitees
    : [...invitees, invitee]

export type InviteToTeamDialogProps = {
  team: Team
  open: boolean
  onClose: () => void
}

/**
 * Invites Synapse users and email addresses to a team. Users who are already members are skipped, and users who can
 * join without an invitation (they asked to join) are added. Inviting an email address requires the inviter to be
 * certified; an uncertified inviter is asked to take the certification quiz instead. When an invitation fails, the
 * invitees not yet invited stay in the list.
 */
export default function InviteToTeamDialog({
  team,
  open,
  onClose,
}: InviteToTeamDialogProps) {
  const [invitees, setInvitees] = useState<Invitee[]>([])
  const [inputText, setInputText] = useState('')
  const [searchText, setSearchText] = useState('')
  const [message, setMessage] = useState('')
  const [errorText, setErrorText] = useState<string>()
  const [isShowingCertificationPrompt, setIsShowingCertificationPrompt] =
    useState(false)

  useDebouncedEffect(() => setSearchText(inputText.trim()), [inputText], 500)
  const { data: suggestions = [], isLoading: isSearching } =
    useSearchUserGroupHeaders(searchText, TYPE_FILTER.USERS_ONLY, {
      enabled:
        open && searchText !== '' && !VALID_EMAIL_PATTERN.test(searchText),
    })
  const { data: isCertified = false } = useGetCurrentUserBundle(
    USER_BUNDLE_MASK_IS_CERTIFIED,
    { enabled: open, select: bundle => bundle.isCertified ?? false },
  )
  const { mutate: inviteToTeam, isPending: isSending } = useInviteToTeam({
    onSuccess: () => {
      displayToast(INVITATIONS_SENT_TEXT, 'success')
      close()
    },
    onError: error => {
      setInvitees(error.remaining)
      setErrorText(error.message)
    },
  })

  function close() {
    setInvitees([])
    setInputText('')
    setMessage('')
    setErrorText(undefined)
    onClose()
  }

  function addInvitee(invitee: Invitee) {
    setInputText('')
    setInvitees(current => withInvitee(current, invitee))
  }

  /** Shows why typed text can't be invited; an uncertified inviter is asked to get certified instead */
  function rejectTypedText(error: 'invalid' | 'uncertified') {
    if (error === 'invalid') {
      setErrorText(INVALID_INVITEE_TEXT)
    } else {
      close()
      setIsShowingCertificationPrompt(true)
    }
  }

  function addTypedText(text: string) {
    const typed = parseTypedInvitee(text, isCertified)
    if ('invitee' in typed) {
      addInvitee(typed.invitee)
    } else if (typed.error !== 'empty') {
      rejectTypedText(typed.error)
    }
  }

  function send() {
    setErrorText(undefined)
    // Text still in the box is invited too
    const typed = parseTypedInvitee(inputText, isCertified)
    let toInvite = invitees
    if ('invitee' in typed) {
      toInvite = withInvitee(invitees, typed.invitee)
      addInvitee(typed.invitee)
    } else if (typed.error !== 'empty') {
      rejectTypedText(typed.error)
      return
    }
    if (toInvite.length === 0) {
      setErrorText(NO_INVITEES_TEXT)
      return
    }
    inviteToTeam({
      teamId: team.id!,
      invitees: toInvite,
      message: message || undefined,
    })
  }

  return (
    <>
      <ConfirmationDialog
        open={open}
        title={INVITE_USER_TITLE}
        content={
          <Stack sx={{ gap: 2 }}>
            <Autocomplete<UserGroupHeader, false, false, true>
              freeSolo
              id="inviteToTeamInvitee"
              value={null}
              inputValue={inputText}
              onInputChange={(_event, value, reason) => {
                if (reason === 'input') {
                  setInputText(value)
                }
              }}
              options={inputText.trim() === '' ? [] : suggestions}
              filterOptions={options => options}
              loading={isSearching}
              getOptionLabel={option =>
                typeof option === 'string' ? option : option.userName
              }
              renderOption={(optionProps, option) => (
                <li {...optionProps} key={option.ownerId}>
                  <UserOrTeamBadge
                    userGroupHeader={option}
                    disableHref
                    showFullName
                    showCardOnHover={false}
                  />
                </li>
              )}
              onChange={(_event, value) => {
                setErrorText(undefined)
                if (typeof value === 'string') {
                  addTypedText(value)
                } else if (value) {
                  addInvitee({ kind: 'user', header: value })
                }
              }}
              renderInput={params => (
                <TextField
                  {...params}
                  label={INVITEE_LABEL}
                  placeholder={INVITEE_PLACEHOLDER}
                  autoFocus
                />
              )}
            />
            {invitees.length > 0 && (
              <Stack
                direction="row"
                useFlexGap
                sx={{ flexWrap: 'wrap', gap: 1 }}
              >
                {invitees.map(invitee => (
                  <Chip
                    key={getInviteeKey(invitee)}
                    label={
                      invitee.kind === 'email' ? (
                        invitee.email
                      ) : (
                        <UserOrTeamBadge
                          userGroupHeader={invitee.header}
                          disableHref
                          showFullName
                          showCardOnHover={false}
                        />
                      )
                    }
                    onDelete={() =>
                      setInvitees(current =>
                        current.filter(other => other !== invitee),
                      )
                    }
                  />
                ))}
              </Stack>
            )}
            <TextField
              id="inviteToTeamMessage"
              label={INVITATION_MESSAGE_LABEL}
              value={message}
              fullWidth
              multiline
              minRows={3}
              onChange={event => setMessage(event.target.value)}
            />
            {errorText && <Alert severity="error">{errorText}</Alert>}
          </Stack>
        }
        confirmButtonProps={{
          children: SEND_INVITATIONS_TEXT,
          disabled: isSending,
          loading: isSending,
        }}
        onConfirm={send}
        onCancel={close}
        maxWidth="sm"
      />
      <CertificationRequiredDialog
        open={isShowingCertificationPrompt}
        onClose={() => setIsShowingCertificationPrompt(false)}
      />
    </>
  )
}
