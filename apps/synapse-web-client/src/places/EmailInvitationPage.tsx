import EmailInvitationPage from 'synapse-react-client/components/team/EmailInvitationPage'
import type { PlaceViewProps } from '../placeRoutes'

/** An email invitation to join a team, at an `EmailInvitation:` place */
export default function EmailInvitationPlacePage({ token }: PlaceViewProps) {
  return <EmailInvitationPage signedToken={token} />
}
