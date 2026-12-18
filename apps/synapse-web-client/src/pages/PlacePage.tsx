import { Link, Stack, Typography } from '@mui/material'
import { isbot } from 'isbot'
import { Suspense } from 'react'
import {
  ClientLoaderFunctionArgs,
  data,
  LoaderFunctionArgs,
  MetaArgs,
  MetaDescriptor,
  redirect,
  ShouldRevalidateFunctionArgs,
  useLoaderData,
  useLocation,
} from 'react-router'
import { SynapseSpinner } from 'synapse-react-client/components/LoadingScreen/LoadingScreen'
import { AuthenticationGuard } from 'synapse-react-client/utils/AppUtils/session/AuthenticationGuard'
import { RouteErrorBoundary } from 'synapse-react-client/components/error/RouteErrorBoundary'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { mergeMeta } from 'synapse-react-client/utils/functions/mergeMeta'
import { useIsHydrated } from 'synapse-react-client/utils/hooks/useIsHydrated'
import { getPlaceMetaDescriptors, type PlaceMetadata } from '../placeMetadata'
import {
  findPlaceView,
  getPlaceRedirect,
  parsePlacePath,
  PLACE_ROUTES,
} from '../placeRoutes'
import { getPlaceMetadataSource } from '../server/placeMetadata/getPlaceMetadata.server'
import { findProjectAliasRedirect } from '../server/placeRedirects.server'
import { getPublicOrigin } from '../server/requestContext.server'
import { getRequestSynapseStack } from '../server/synapseStack.server'
import NotFoundPage from './NotFoundPage'

/**
 * Every SynapseWebClient URL, answered as its place's route says, with what the place's page is about. The page finds
 * its view from the URL. A path that names a project's alias goes to the project.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url)
  const stack = getRequestSynapseStack(request)
  const destination = getPlaceRedirect({ url, repoEndpoint: stack.REPO })
  if (destination) {
    return redirect(destination)
  }
  const found = findPlaceView(url.pathname)
  if (!found) {
    const projectPath = await findProjectAliasRedirect(request)
    return projectPath ? redirect(projectPath) : data(null, { status: 404 })
  }
  return {
    // Crawlers also get the pages the place leads to, since they don't run the page's view
    metadata: await getPlaceMetadataSource(stack)(found.place, url, {
      isBot: isbot(request.headers.get('user-agent')),
    }),
    // Link previews name the page without its query, as SynapseWebClient did
    pageUrl: `${getPublicOrigin(request).origin}${url.pathname}`,
    path: `${url.pathname}${url.search}`,
  }
}

/**
 * Answers a navigation in the browser without waiting for the server's metadata, which only crawlers and link previews
 * read: the page's view titles itself once it shows. Only a path with no place, which may be a project's alias, asks the
 * server. The first page load keeps the server's answer.
 */
export async function clientLoader({
  request,
  serverLoader,
}: ClientLoaderFunctionArgs) {
  const url = new URL(request.url)
  const destination = getPlaceRedirect({
    url,
    repoEndpoint: getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
  })
  if (destination) {
    return redirect(destination)
  }
  if (!findPlaceView(url.pathname)) {
    return serverLoader<typeof loader>()
  }
  return {
    metadata: null,
    pageUrl: `${url.origin}${url.pathname}`,
    path: `${url.pathname}${url.search}`,
  }
}

/** Whether a navigation stays in one place that only shows a view, to which every token gives the same answer. */
function staysInView(currentUrl: URL, nextUrl: URL) {
  const next = findPlaceView(nextUrl.pathname)
  return (
    next !== null &&
    parsePlacePath(currentUrl.pathname)?.prefix === next.place.prefix &&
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

/** The place's title, descriptions and URL over the app's defaults. */
export function meta(args: MetaArgs<typeof loader>): MetaDescriptor[] {
  const { loaderData, location } = args
  // A navigation that keeps the loader's answer shows another URL than the one it described; the view titles it
  if (
    !loaderData ||
    loaderData.path !== `${location.pathname}${location.search}`
  ) {
    return mergeMeta(args, [])
  }
  return mergeMeta(
    args,
    getPlaceMetaDescriptors(loaderData.metadata, loaderData.pageUrl),
  )
}

/** What the page is about, in plain text, until the page runs in the browser and shows its view. */
function PlaceSummary({ summary }: { summary: PlaceMetadata['summary'] }) {
  if (!summary) {
    return <SynapseSpinner />
  }
  return (
    <Stack component="section" spacing={2} sx={{ p: 4 }}>
      <Typography variant="headline1" component="h1">
        {summary.heading}
      </Typography>
      {summary.text && <Typography variant="body1">{summary.text}</Typography>}
      {summary.details?.map((detail, index) => (
        <Typography key={index} variant="body1">
          {detail}
        </Typography>
      ))}
      {summary.links && summary.links.length > 0 && (
        <ul>
          {summary.links.map((link, index) => (
            <li key={index}>
              <Link href={link.href}>{link.label}</Link>
              {link.description && ` ${link.description}`}
            </li>
          ))}
        </ul>
      )}
      <SynapseSpinner />
    </Stack>
  )
}

export default function PlacePage() {
  const found = findPlaceView(useLocation().pathname)
  const summary = useLoaderData<typeof loader>()?.metadata?.summary
  const isHydrated = useIsHydrated()
  if (!found) {
    return <NotFoundPage />
  }
  const { place, view } = found
  // The server doesn't know the user's session: a view rendered there would query Synapse as an anonymous user, and
  // the browser would then render different content. Views render once the page runs in the browser; until then the
  // page shows the loader's summary, which the server and the browser's first render both read from the loader.
  const content = isHydrated ? (
    <Suspense fallback={<SynapseSpinner />}>
      <view.Component token={place.token} />
    </Suspense>
  ) : (
    <PlaceSummary summary={summary} />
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
