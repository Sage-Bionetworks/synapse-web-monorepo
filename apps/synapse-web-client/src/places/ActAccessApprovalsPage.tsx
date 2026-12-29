import AccessorGroupsPage from 'synapse-react-client/components/governance/AccessorGroupsPage'
import { parseActAccessApprovalsPlaceToken } from 'synapse-react-client/utils/places/ActPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'

/** The accessor groups at an `ACTAccessApprovals:` place */
export default function ActAccessApprovalsPlacePage({ token }: PlaceViewProps) {
  return (
    <AccessorGroupsPage filters={parseActAccessApprovalsPlaceToken(token)} />
  )
}
