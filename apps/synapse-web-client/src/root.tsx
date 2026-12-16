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
import { getPathFromLegacyHashUrl } from 'synapse-react-client/utils/places/LegacyHashUrl'
import { createAppQueryClient } from './createAppQueryClient'
import { useTrackLastPlace } from './lastPlace'
import { useShowsNavDrawer } from './layouts/useShowsNavDrawer'
import { useNonce } from './nonce'
import { useSignedOutNotice } from './signOutNotice'
import { SYNAPSE_STACK } from './synapseStack'
import { useUnsavedChangesPrompt } from './useUnsavedChangesPrompt'
import { useLegacyHashLinks } from './useLegacyHashLinks'
import './App.scss'

const SYNAPSE_TITLE = 'Synapse | Sage Bionetworks'
export const SYNAPSE_DESCRIPTION =
  'Synapse is a platform for supporting scientific collaborations centered around shared biomedical data sets. Our goal is to make biomedical research more transparent, more reproducible, and more accessible to a broader audience of scientists. Synapse serves as the host site for a variety of scientific collaborations, individual research projects, and DREAM challenges.'
const SOCIAL_IMAGE = 'https://www.synapse.org/images/ogimage.png'

export function meta(): MetaDescriptor[] {
  return [
    { title: SYNAPSE_TITLE },
    { name: 'description', content: SYNAPSE_DESCRIPTION },
    { property: 'og:title', content: SYNAPSE_TITLE },
    { property: 'og:description', content: SYNAPSE_DESCRIPTION },
    { property: 'og:type', content: 'website' },
    { property: 'og:image', content: SOCIAL_IMAGE },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:site', content: '@Sagebio' },
    { name: 'twitter:image', content: SOCIAL_IMAGE },
  ]
}

export function links() {
  return [{ rel: 'icon', href: '/favicon.png' }]
}

// synapse-react-client reads the stack to call from this global; it must be set before any of its code runs in the
// browser. entry.server sets it for server renders. A legacy `/#!Place:token` link never reaches the server, so the
// browser also moves it to the path before the app renders whatever page the bare path is.
const headScript = [
  `(function () { var path = (${getPathFromLegacyHashUrl.toString()})(window.location); if (path) window.location.replace(path) })()`,
  `window.SRC_OVERRIDE_ENDPOINT_CONFIG = ${JSON.stringify(SYNAPSE_STACK)}`,
].join(';\n')

export function loader({ request }: LoaderFunctionArgs) {
  return {
    oneSageAppId: getSynapseWebClientOneSageAppId(
      new URL(request.url).hostname,
    ),
  }
}

// The host, and so the appId, never changes while the app runs
export function shouldRevalidate() {
  return false
}

export function Layout({ children }: { children: ReactNode }) {
  const nonce = useNonce()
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
          dangerouslySetInnerHTML={{ __html: headScript }}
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
