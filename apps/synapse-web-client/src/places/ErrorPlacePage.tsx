import ErrorPlacePage from 'synapse-react-client/components/error/ErrorPlacePage'
import { DEFAULT_PLACE_PATH } from 'synapse-react-client/utils/places/PlaceUrl'
import { decodeQueryComponent } from '../decodeQueryComponent'
import { getLastPlacePath } from '../lastPlace'
import type { PlaceViewProps } from '../placeRoutes'

/** An error message at an `Error:` place, whose token is the form-encoded message; Back returns to the last place */
export default function ErrorPlacePlacePage({ token }: PlaceViewProps) {
  return (
    <ErrorPlacePage
      message={decodeQueryComponent(token)}
      backHref={getLastPlacePath() ?? DEFAULT_PLACE_PATH}
    />
  )
}
