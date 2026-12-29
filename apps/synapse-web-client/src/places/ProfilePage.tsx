import ProfilePage from 'synapse-react-client/components/profile/ProfilePage'
import { parseProfilePlaceToken } from 'synapse-react-client/utils/places/ProfilePlaceToken'
import type { PlaceViewProps } from '../placeRoutes'

/** A user's profile page at a `Profile:` place */
export default function ProfilePlacePage({ token }: PlaceViewProps) {
  return <ProfilePage place={parseProfilePlaceToken(token)} />
}
