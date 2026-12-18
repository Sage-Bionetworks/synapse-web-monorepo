import AccessRequirementPage from 'synapse-react-client/components/governance/AccessRequirementPage'
import { parseAccessRequirementPlaceToken } from 'synapse-react-client/utils/places/AccessRequirementPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'

/** One access requirement at an `AccessRequirement:` place */
export default function AccessRequirementPlacePage({ token }: PlaceViewProps) {
  return (
    <AccessRequirementPage
      key={token}
      place={parseAccessRequirementPlaceToken(token)}
    />
  )
}
