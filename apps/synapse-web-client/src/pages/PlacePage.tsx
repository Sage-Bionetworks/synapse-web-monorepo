import { data, LoaderFunctionArgs, redirect } from 'react-router'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { getPlaceRedirect } from '../placeRoutes'
import NotFoundPage from './NotFoundPage'

/** Every SynapseWebClient URL, answered as its place's route says. */
export function loader({ request }: LoaderFunctionArgs) {
  const destination = getPlaceRedirect({
    url: new URL(request.url),
    repoEndpoint: getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
  })
  if (destination) {
    return redirect(destination)
  }
  return data(null, { status: 404 })
}

export default NotFoundPage
