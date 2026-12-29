import AccessRequirementSubmissionsPage from 'synapse-react-client/components/governance/AccessRequirementSubmissionsPage'
import { parseActDataAccessSubmissionsPlaceToken } from 'synapse-react-client/utils/places/ActPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'

/** The data access submissions of one access requirement at an `ACTDataAccessSubmissions:` place */
export default function ActDataAccessSubmissionsPlacePage({
  token,
}: PlaceViewProps) {
  return (
    <AccessRequirementSubmissionsPage
      filters={parseActDataAccessSubmissionsPlaceToken(token)}
    />
  )
}
