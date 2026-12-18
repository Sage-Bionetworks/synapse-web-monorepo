import { decodePlaceTokenValue, DEFAULT_PLACE_TOKEN } from './PlaceUrl'

/** The NRGR approval token a `DataAccessApprovalToken:` place prefills: the decoded token, or `''` for `default` in any case */
export function parseDataAccessApprovalTokenPlaceToken(token: string): string {
  return token.toLowerCase() === DEFAULT_PLACE_TOKEN
    ? ''
    : decodePlaceTokenValue(token)
}
