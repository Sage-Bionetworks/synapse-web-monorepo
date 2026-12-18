import { useGetTeam } from '@/synapse-queries/team/useTeam'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import { Link } from '@mui/material'
import { Link as RouterLink } from 'react-router'

export type TeamPlaceLinkProps = {
  teamId: string
}

/** A team's name, linking to its Team page in the app; the ID until the name loads */
export default function TeamPlaceLink({ teamId }: TeamPlaceLinkProps) {
  const { data: team } = useGetTeam(teamId)
  return (
    <Link component={RouterLink} to={getPlacePath('Team', teamId)}>
      {team?.name ?? teamId}
    </Link>
  )
}
