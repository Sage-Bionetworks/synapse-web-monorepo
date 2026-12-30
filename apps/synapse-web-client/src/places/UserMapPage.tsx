import { ErrorBanner } from 'synapse-react-client/components/error/ErrorBanner'
import UserMapPage from 'synapse-react-client/components/GoogleMap/UserMapPage'
import {
  findIgnoringCase,
  isNumericId,
} from 'synapse-react-client/utils/places/PlaceUrl'
import { decodeQueryComponent } from '../decodeQueryComponent'
import type { PlaceViewProps } from '../placeRoutes'

const ALL_USERS_TOKEN = 'all'

export type MapPlace = { teamId?: string } | { invalidTeamId: string }

/**
 * The map a `Map:` token names: every user for `all` (any case) or an empty token, the team whose numeric ID is the token,
 * or an invalid team ID for anything else.
 */
export function parseMapPlaceToken(token: string): MapPlace {
  const decodedToken = decodeQueryComponent(token)
  if (
    decodedToken === '' ||
    findIgnoringCase([ALL_USERS_TOKEN], decodedToken)
  ) {
    return {}
  }
  // The team ID becomes part of API and S3 URLs, so only an ID can reach them
  return isNumericId(decodedToken)
    ? { teamId: decodedToken }
    : { invalidTeamId: decodedToken }
}

export function getInvalidTeamIdMessage(teamId: string): string {
  return `Invalid team ID: ${teamId}`
}

/** The map at a `Map:` place, or an error for a token that is not a team ID */
export default function UserMapPlacePage({ token }: PlaceViewProps) {
  const place = parseMapPlaceToken(token)
  if ('invalidTeamId' in place) {
    return <ErrorBanner error={getInvalidTeamIdMessage(place.invalidTeamId)} />
  }
  return <UserMapPage key={token} teamId={place.teamId} />
}
