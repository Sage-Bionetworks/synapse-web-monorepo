import { Suspense } from 'react'
import { data, LoaderFunctionArgs, redirect, useLoaderData } from 'react-router'
import { SynapseSpinner } from 'synapse-react-client/components/LoadingScreen/LoadingScreen'
import { AuthenticationGuard } from 'synapse-react-client/utils/AppUtils/session/AuthenticationGuard'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { parsePlaceUrl } from 'synapse-react-client/utils/places/PlaceUrl'
import { getPlaceRedirect, PLACE_ROUTES } from '../placeRoutes'
import NotFoundPage from './NotFoundPage'

/** Every SynapseWebClient URL, answered as its place's route says. */
export function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url)
  const destination = getPlaceRedirect({
    url,
    repoEndpoint: getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
  })
  if (destination) {
    return redirect(destination)
  }
  const place = parsePlaceUrl(url.pathname)
  if (!place || !PLACE_ROUTES[place.prefix].page) {
    return data(null, { status: 404 })
  }
  return place
}

export default function PlacePage() {
  const place = useLoaderData<typeof loader>()
  const page = place && PLACE_ROUTES[place.prefix].page
  if (!place || !page) {
    return <NotFoundPage />
  }
  const content = (
    <Suspense fallback={<SynapseSpinner />}>
      <page.Component token={place.token} />
    </Suspense>
  )
  return page.isOpenToAnyone ? (
    content
  ) : (
    <AuthenticationGuard>{content}</AuthenticationGuard>
  )
}
