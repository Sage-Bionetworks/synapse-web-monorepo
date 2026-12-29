import AccessRequirementsPage from 'synapse-react-client/components/governance/AccessRequirementsPage'
import { parseAccessRequirementsPlaceToken } from 'synapse-react-client/utils/places/AccessRequirementPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'

/** The access requirements of an entity or team at an `AccessRequirements:` place */
export default function AccessRequirementsPlacePage({ token }: PlaceViewProps) {
  return (
    <AccessRequirementsPage
      key={token}
      subject={parseAccessRequirementsPlaceToken(token)}
    />
  )
}
