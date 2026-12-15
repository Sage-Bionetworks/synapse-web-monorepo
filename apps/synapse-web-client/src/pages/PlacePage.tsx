import { Suspense } from 'react'
import {
  data,
  LoaderFunctionArgs,
  redirect,
  ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router'
import { SynapseSpinner } from 'synapse-react-client/components/LoadingScreen/LoadingScreen'
import { AuthenticationGuard } from 'synapse-react-client/utils/AppUtils/session/AuthenticationGuard'
import { RouteErrorBoundary } from 'synapse-react-client/components/error/RouteErrorBoundary'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { useIsHydrated } from 'synapse-react-client/utils/hooks/useIsHydrated'
import { findPlaceView, getPlaceRedirect, PLACE_ROUTES } from '../placeRoutes'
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
  const found = findPlaceView(url.pathname)
  if (!found) {
    return data(null, { status: 404 })
  }
  return found.place
}

/** A view's answer depends only on the path, so a page that changes its search parameters keeps it. */
export function shouldRevalidate({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  return currentUrl.pathname === nextUrl.pathname
    ? false
    : defaultShouldRevalidate
}

export default function PlacePage() {
  const place = useLoaderData<typeof loader>()
  const isHydrated = useIsHydrated()
  const view = place && PLACE_ROUTES[place.prefix].view
  if (!place || !view) {
    return <NotFoundPage />
  }
  // The server doesn't know the user's session: a view rendered there would query Synapse as an anonymous user, and
  // the browser would then render different content. Views render once the page runs in the browser.
  const content = isHydrated ? (
    <Suspense fallback={<SynapseSpinner />}>
      <view.Component token={place.token} />
    </Suspense>
  ) : (
    <SynapseSpinner />
  )
  return view.isOpenToAnyone ? (
    content
  ) : (
    <AuthenticationGuard>{content}</AuthenticationGuard>
  )
}

/** A view that fails to render or load shows the error in its page, inside the shell, until the next navigation. */
export function ErrorBoundary() {
  return <RouteErrorBoundary />
}
