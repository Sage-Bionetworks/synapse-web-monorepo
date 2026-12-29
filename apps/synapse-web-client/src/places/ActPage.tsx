import ProfileValidationSubmissionsPage from 'synapse-react-client/components/governance/ProfileValidationSubmissionsPage'
import { parseActPlaceToken } from 'synapse-react-client/utils/places/ActPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'

/** The ACT's profile validation submissions at an `ACT:` place */
export default function ActPlacePage({ token }: PlaceViewProps) {
  return (
    <ProfileValidationSubmissionsPage filters={parseActPlaceToken(token)} />
  )
}
