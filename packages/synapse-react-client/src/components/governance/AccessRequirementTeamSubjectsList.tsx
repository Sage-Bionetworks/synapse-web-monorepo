import { List, ListItem } from '@mui/material'
import TeamPlaceLink from './TeamPlaceLink'

export const TEAMS_COVERED_LABEL = 'Teams covered'

export type AccessRequirementTeamSubjectsListProps = {
  teamIds: string[]
}

/** The teams an access requirement covers, each linking to its Team page */
export default function AccessRequirementTeamSubjectsList({
  teamIds,
}: AccessRequirementTeamSubjectsListProps) {
  if (teamIds.length === 0) {
    return null
  }
  return (
    <List dense disablePadding aria-label={TEAMS_COVERED_LABEL}>
      {teamIds.map(teamId => (
        <ListItem key={teamId} disableGutters>
          <TeamPlaceLink teamId={teamId} />
        </ListItem>
      ))}
    </List>
  )
}
