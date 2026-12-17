import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'

/**
 * `Error:` place URL for a message; spaces as `+` like Java URLEncoder so decodeQueryComponent shows it
 */
export function getErrorPlacePath(message: string): string {
  return getPlacePath(
    'Error',
    encodeURIComponent(message).replaceAll('%20', '+'),
  )
}
