import TeamPage from 'synapse-react-client/components/team/TeamPage'
import type { PlaceViewProps } from '../placeRoutes'

/** A team's page at a `Team:` place, whose token is the team's ID */
export default function TeamPlacePage({ token }: PlaceViewProps) {
  return <TeamPage key={token} teamId={token} />
}
