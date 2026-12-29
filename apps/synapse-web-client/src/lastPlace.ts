/**
 * The last place the user visited in this tab, which `LoginPlace:` and an `Error:` place's Back return to, as
 * SynapseWebClient's `gotoLastPlace` did. It is tracked on every navigation, unlike SRC's `storeLastPlace` /
 * `restoreLastPlace`, a localStorage snapshot taken before an SSO sign-in and consumed when it completes.
 */
import { useEffect } from 'react'
import { useLocation } from 'react-router'
import {
  parsePlaceUrl,
  PlacePrefix,
} from 'synapse-react-client/utils/places/PlaceUrl'

/** The sessionStorage key of the path of the last place the user visited. */
export const LAST_PLACE_STORAGE_KEY =
  'org.sagebionetworks.synapse-web-client.last-place'

/** Places that are never the last place, as in SynapseWebClient: going back to one would repeat what it did. */
const LAST_PLACE_EXCLUDED_PREFIXES: ReadonlySet<PlacePrefix> =
  new Set<PlacePrefix>([
    'Home',
    'Error',
    'LoginPlace',
    'PasswordReset',
    'RegisterAccount',
    'ChangeUsername',
    'Trash',
    'SignedToken',
    'PasswordResetSignedToken',
  ])

function isLastPlaceCandidate(pathname: string): boolean {
  const place = parsePlaceUrl(pathname)
  return place !== null && !LAST_PLACE_EXCLUDED_PREFIXES.has(place.prefix)
}

/** Remembers each place the user visits, except the excluded ones, as the last place for this tab. */
export function useTrackLastPlace(): void {
  const { pathname, search } = useLocation()
  useEffect(() => {
    if (!isLastPlaceCandidate(pathname)) {
      return
    }
    try {
      sessionStorage.setItem(LAST_PLACE_STORAGE_KEY, pathname + search)
    } catch {
      // Storage can be disabled or full; the user then returns to the default place instead
    }
  }, [pathname, search])
}

/** The path and search of the last place the user visited in this tab, or `null` if none is known. */
export function getLastPlacePath(): string | null {
  try {
    return sessionStorage.getItem(LAST_PLACE_STORAGE_KEY)
  } catch {
    // Storage is unavailable on the server and when the browser disables it
    return null
  }
}

/** Forgets the last place, so a signed-out user isn't returned to a page of the previous session. */
export function clearLastPlace(): void {
  try {
    sessionStorage.removeItem(LAST_PLACE_STORAGE_KEY)
  } catch {
    // Nothing to forget when storage is unavailable
  }
}
