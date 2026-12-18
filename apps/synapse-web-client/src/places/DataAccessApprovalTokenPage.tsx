import DataAccessApprovalTokenPage from 'synapse-react-client/components/governance/DataAccessApprovalTokenPage'
import { parseDataAccessApprovalTokenPlaceToken } from 'synapse-react-client/utils/places/DataAccessApprovalTokenPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'

/** The NRGR token form at a `DataAccessApprovalToken:` place, whose token is a token to prefill */
export default function DataAccessApprovalTokenPlacePage({
  token,
}: PlaceViewProps) {
  return (
    <DataAccessApprovalTokenPage
      key={token}
      initialToken={parseDataAccessApprovalTokenPlaceToken(token)}
    />
  )
}
