import { CssBaseline } from '@mui/material'
import { environmentManager, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { LoaderFunctionArgs, MetaDescriptor } from 'react-router'
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLoaderData,
  useRouteError,
  useRouteLoaderData,
} from 'react-router'
import CookiesNotification from 'synapse-react-client/components/CookiesNotification/CookiesNotification'
import { RouteErrorBoundary } from 'synapse-react-client/components/error/RouteErrorBoundary'
import { SynapseToastContainer } from 'synapse-react-client/components/ToastMessage/ToastMessage'
import { ThemeProvider } from 'synapse-react-client/theme/ThemeProvider'
import useGoogleAnalytics from 'synapse-react-client/utils/analytics/useGoogleAnalytics'
import ApplicationSessionManager from 'synapse-react-client/utils/AppUtils/session/ApplicationSessionManager'
import { DocumentMetadataProvider } from 'synapse-react-client/utils/context/DocumentMetadataContext'
import {
  createIsEditingStore,
  GlobalIsEditingContextProvider,
  type IsEditingStore,
} from 'synapse-react-client/utils/context/GlobalIsEditingContext'
import { useConstant } from 'synapse-react-client/utils/hooks/useConstant'
import { getSynapseWebClientOneSageAppId } from 'synapse-react-client/utils/hooks/useOneSageURL'
import type { EndpointObject } from 'synapse-react-client/utils/functions/getEndpoint'
import { getPathFromLegacyHashUrl } from 'synapse-react-client/utils/places/LegacyHashUrl'
import { createAppQueryClient } from './createAppQueryClient'
import { mergePathSlashes } from '../server/mergeSlashes'
import { useTrackLastPlace } from './lastPlace'
import { useShowsNavDrawer } from './layouts/useShowsNavDrawer'
import { useNonce } from './nonce'
import { useSignedOutNotice } from './signOutNotice'
import { getRequestSynapseStack } from './server/synapseStack.server'
import { useUnsavedChangesPrompt } from './useUnsavedChangesPrompt'
import { useLegacyHashLinks } from './useLegacyHashLinks'
import {
  MAX_SOCIAL_DESCRIPTION_LENGTH,
  MAX_SOCIAL_TITLE_LENGTH,
  SYNAPSE_DESCRIPTION,
  SYNAPSE_TITLE,
  truncate,
} from './placeMetadata'
import './App.scss'

const SOCIAL_IMAGE = 'https://www.synapse.org/images/ogimage.png'
const SOCIAL_DESCRIPTION = truncate(
  SYNAPSE_DESCRIPTION,
  MAX_SOCIAL_DESCRIPTION_LENGTH,
)

export function meta(): MetaDescriptor[] {
  return [
    { title: SYNAPSE_TITLE },
    { name: 'description', content: SYNAPSE_DESCRIPTION },
    { name: 'author', content: 'Sage Bionetworks, info@sagebase.org' },
    // Search Console and Bing Webmaster Tools verify the site's ownership by these
    {
      name: 'google-site-verification',
      content: 'KIO5H8Bg3i0oAEAzTEMK5qIlYJLbd2zogLs_-im4rI0',
    },
    { name: 'msvalidate.01', content: 'E37AC1589F823723B64275D4BC890B1A' },
    { property: 'og:title', content: SYNAPSE_TITLE },
    { property: 'og:description', content: SOCIAL_DESCRIPTION },
    { property: 'og:type', content: 'website' },
    { property: 'og:image', content: SOCIAL_IMAGE },
    {
      property: 'og:logo',
      content: 'https://www.synapse.org/images/synapselogo.png',
    },
    {
      name: 'twitter:title',
      content: truncate(SYNAPSE_TITLE, MAX_SOCIAL_TITLE_LENGTH),
    },
    { name: 'twitter:description', content: SOCIAL_DESCRIPTION },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:site', content: '@Sagebio' },
    { name: 'twitter:creator', content: '@Sagebio' },
    { name: 'twitter:image', content: SOCIAL_IMAGE },
  ]
}

export function links() {
  return [{ rel: 'icon', href: '/favicon.png' }]
}

// synapse-react-client reads the stack to call from this global in the browser; it must be set before any of its code
// runs. On the server, entry.server's instrumentation gives it each request's stack instead. A legacy `/#!Place:token`
// link never reaches the server, so the browser also moves it to the path before the app renders whatever page the bare
// path is. The server answers a path with doubled slashes as its merged path, so the browser shows that path, with no
// new history entry, before the app routes it.
function getHeadScript(synapseStack: EndpointObject | undefined): string {
  return [
    `(function () { var location = window.location; var path = (${getPathFromLegacyHashUrl.toString()})(location); if (path) { location.replace(path); return } var pathname = (${mergePathSlashes.toString()})(location.pathname); if (pathname !== location.pathname) window.history.replaceState(window.history.state, '', pathname + location.search + location.hash) })()`,
    // Undefined only when the root loader failed; synapse-react-client then calls production
    ...(synapseStack
      ? [
          `window.SRC_OVERRIDE_ENDPOINT_CONFIG = ${JSON.stringify(synapseStack)}`,
        ]
      : []),
  ].join(';\n')
}

export function loader({ request }: LoaderFunctionArgs) {
  return {
    oneSageAppId: getSynapseWebClientOneSageAppId(
      new URL(request.url).hostname,
    ),
    synapseStack: getRequestSynapseStack(request),
  }
}

// The host, and so the appId and the stack, never changes while the app runs
export function shouldRevalidate() {
  return false
}

export function Layout({ children }: { children: ReactNode }) {
  const nonce = useNonce()
  const synapseStack = useRouteLoaderData<typeof loader>('root')?.synapseStack
  // The class makes room for the nav drawer on the whole page, including fixed-position banners and toasts. The root
  // error page replaces the shell, so it shows no drawer even though the shell's route still matches.
  const routeError = useRouteError()
  const isNavDrawerPage = useShowsNavDrawer()
  const showsNavDrawer = !routeError && isNavDrawerPage
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script
          nonce={nonce}
          // The server renders the nonce; the browser hydrates without it
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: getHeadScript(synapseStack) }}
        />
        <Meta />
        <Links />
      </head>
      <body
        className={showsNavDrawer ? 'SynapseNavDrawerIsShowing' : undefined}
      >
        <noscript>You need to enable JavaScript to run this app.</noscript>
        {children}
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  )
}

function UnsavedChangesPrompt({
  isEditingStore,
}: {
  isEditingStore: IsEditingStore
}) {
  useUnsavedChangesPrompt(isEditingStore)
  return null
}

export default function Root() {
  const { oneSageAppId } = useLoaderData<typeof loader>()
  useGoogleAnalytics()
  useLegacyHashLinks()
  useTrackLastPlace()
  useSignedOutNotice()
  const queryClient = useConstant(() =>
    createAppQueryClient(environmentManager.isServer()),
  )
  const isEditingStore = useConstant(() => createIsEditingStore())

  return (
    <ThemeProvider>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <ApplicationSessionManager
          downloadCartPageUrl="/DownloadCart:0"
          appId={oneSageAppId}
        >
          <GlobalIsEditingContextProvider {...isEditingStore}>
            <UnsavedChangesPrompt isEditingStore={isEditingStore} />
            <DocumentMetadataProvider
              defaultTitle={SYNAPSE_TITLE}
              defaultDescription={SYNAPSE_DESCRIPTION}
            >
              <SynapseToastContainer />
              <CookiesNotification />
              <Outlet />
            </DocumentMetadataProvider>
          </GlobalIsEditingContextProvider>
        </ApplicationSessionManager>
      </QueryClientProvider>
    </ThemeProvider>
  )
}

export function ErrorBoundary() {
  return <RouteErrorBoundary />
}
