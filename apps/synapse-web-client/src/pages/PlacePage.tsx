import { Suspense } from 'react'
import {
  data,
  LoaderFunctionArgs,
  redirect,
  ShouldRevalidateFunctionArgs,
  useLocation,
} from 'react-router'
import { SynapseSpinner } from 'synapse-react-client/components/LoadingScreen/LoadingScreen'
import { AuthenticationGuard } from 'synapse-react-client/utils/AppUtils/session/AuthenticationGuard'
import { RouteErrorBoundary } from 'synapse-react-client/components/error/RouteErrorBoundary'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { useIsHydrated } from 'synapse-react-client/utils/hooks/useIsHydrated'
import { parsePlaceUrl } from 'synapse-react-client/utils/places/PlaceUrl'
import { findPlaceView, getPlaceRedirect, PLACE_ROUTES } from '../placeRoutes'
import { findProjectAliasRedirect } from '../server/placeRedirects.server'
import NotFoundPage from './NotFoundPage'

/**
 * Every SynapseWebClient URL, answered as its place's route says. The page finds its view from the URL. A path that
 * names a project's alias goes to the project.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url)
  const destination = getPlaceRedirect({
    url,
    repoEndpoint: getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
  })
  if (destination) {
    return redirect(destination)
  }
  if (findPlaceView(url.pathname)) {
    return null
  }
  const projectPath = await findProjectAliasRedirect(request)
  return projectPath ? redirect(projectPath) : data(null, { status: 404 })
}

/** Whether a navigation stays in one place that only shows a view, to which every token gives the same answer. */
function staysInView(currentUrl: URL, nextUrl: URL) {
  const next = findPlaceView(nextUrl.pathname)
  return (
    next !== null &&
    parsePlaceUrl(currentUrl.pathname)?.prefix === next.place.prefix &&
    !PLACE_ROUTES[next.place.prefix].redirect
  )
}

/**
 * The loader answers from the path alone, so a page that changes its search parameters, or a hosted feature that moves
 * between its own pages, keeps the answer.
 */
export function shouldRevalidate({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (
    currentUrl.pathname === nextUrl.pathname ||
    staysInView(currentUrl, nextUrl)
  ) {
    return false
  }
  return defaultShouldRevalidate
}

export default function PlacePage() {
  const found = findPlaceView(useLocation().pathname)
  const isHydrated = useIsHydrated()
  if (!found) {
    return <NotFoundPage />
  }
  const { place, view } = found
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
