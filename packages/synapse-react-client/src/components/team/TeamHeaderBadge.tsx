import { CopyToClipboardInput } from '@/components/CopyToClipboardInput/CopyToClipboardInput'
import Linkify from '@/components/GenericCard/Linkify'
import { HelpPopover } from '@/components/HelpPopover/HelpPopover'
import { TeamAvatarIcon } from '@/components/UserOrTeamBadge/useUserOrTeam'
import { useGetTeamMemberCount } from '@/synapse-queries/team/useTeamMembers'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import { Box, Link, Stack, Typography } from '@mui/material'
import { Team } from '@sage-bionetworks/synapse-client'
import { Link as RouterLink } from 'react-router'

export const TEAMS_HELP_TEXT =
  'Teams are a way to easily manage groups of users for the purposes of project access, communication, and challenge participation.'
export const TEAMS_HELP_URL =
  'https://help.synapse.org/docs/Teams.1985446029.html'
export const TEAM_EMAIL_LABEL = 'Team email list:'
export const TEAM_EMAIL_NOTE =
  '(note: all emails to this address sent to the entire team)'

/** The address that sends an email to every member of a team */
export function getTeamEmail(teamName: string): string {
  return `${teamName.replaceAll(/\W/g, '')}@synapse.org`
}

export type TeamHeaderBadgeProps = {
  team: Team
  /** Shows the team's email list; only a signed-in user who may message the team sees it */
  showTeamEmail: boolean
}

/** A team's icon, name, member count, description and email list, at the top of its page */
export default function TeamHeaderBadge({
  team,
  showTeamEmail,
}: TeamHeaderBadgeProps) {
  // Every team Synapse returns has an ID
  const teamId = team.id!
  const { data: count } = useGetTeamMemberCount(teamId)
  return (
    <Box
      sx={{
        borderTop: '4px solid',
        borderColor: 'primary.main',
        backgroundColor: 'grey.100',
        p: 2.5,
        display: 'flex',
        gap: 2.5,
      }}
    >
      <TeamAvatarIcon
        ownerId={teamId}
        isPublicGroup={false}
        avatarSize="LARGE"
      />
      <Stack sx={{ flexGrow: 1, gap: 1, minWidth: 0 }}>
        <Typography variant="headline3" component="h4">
          <Link component={RouterLink} to={getPlacePath('Team', teamId)}>
            {team.name}
          </Link>
        </Typography>
        {count && (
          <Typography variant="body1">
            <strong>{count.count}</strong> team members
          </Typography>
        )}
        {team.description && (
          <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
            <Linkify text={team.description} />
          </Typography>
        )}
        {showTeamEmail && (
          <Box>
            <Typography variant="body1">{TEAM_EMAIL_LABEL}</Typography>
            <CopyToClipboardInput
              value={getTeamEmail(team.name ?? '')}
              inputWidth="300px"
            />
            <Typography variant="smallText1">{TEAM_EMAIL_NOTE}</Typography>
          </Box>
        )}
      </Stack>
      <HelpPopover markdownText={TEAMS_HELP_TEXT} helpUrl={TEAMS_HELP_URL} />
    </Box>
  )
}
