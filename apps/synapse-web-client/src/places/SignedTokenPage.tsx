import SignedTokenPage from 'synapse-react-client/components/team/SignedTokenPage'
import { parseSignedTokenPlaceToken } from 'synapse-react-client/utils/places/SignedTokenPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'

/** Where a signed link from a Synapse email goes, at a `SignedToken:` place */
export default function SignedTokenPlacePage({ token }: PlaceViewProps) {
  return <SignedTokenPage signedToken={parseSignedTokenPlaceToken(token)} />
}
