import { SignedTokenInterface } from '@sage-bionetworks/synapse-types'
import { ReactNode, Suspense, useEffect, useState } from 'react'
import * as SynapseConstants from 'synapse-react-client/utils/SynapseConstants'
import { AppContextProvider } from './AppContext'
import { useSourceApp } from './components/useSourceApp'
import useMaybePromptToSignTermsOfService from './hooks/useMaybePromptToSignTermsOfService'
import { getSearchParam } from './URLUtils'
import { hex2ascii } from 'synapse-react-client/utils/functions/StringUtils'
import { useFramebuster } from 'synapse-react-client/utils/AppUtils/AppUtils'
import useMaybeForceEnable2FA from './hooks/useMaybeForceEnable2FA'
import useGoogleAnalytics from 'synapse-react-client/utils/analytics/useGoogleAnalytics'
import { BlockingLoader } from 'synapse-react-client/components/LoadingScreen/LoadingScreen'
import useMaybePromptEmailQuarantine from './hooks/useMaybePromptEmailQuarantine'
import {
  type EndpointObject,
  getPreviewId,
} from 'synapse-react-client/utils/functions/getEndpoint'

const STAGING_ENDPOINTS: EndpointObject = {
  REPO: SynapseConstants.SYNAPSE_BACKEND_STAGING_URL,
  PORTAL: 'https://staging.synapse.org/',
}

const DEV_ENDPOINTS: EndpointObject = {
  REPO: SynapseConstants.SYNAPSE_BACKEND_DEV_URL,
  PORTAL: 'https://dev.synapse.org/',
}

/**
 * PORTALS-3138: a staging or dev sign-in host uses its stack's endpoints instead of the build's.
 * A preview host keeps the build's endpoints, although its name contains 'dev'.
 * @returns the endpoints that replace the build's, or undefined to keep them
 */
export function getHostEndpointOverride(
  hostname: string,
): EndpointObject | undefined {
  if (getPreviewId(hostname)) {
    return undefined
  }
  if (hostname.includes('staging')) {
    return STAGING_ENDPOINTS
  }
  if (hostname.includes('dev')) {
    return DEV_ENDPOINTS
  }
  return undefined
}

function AppInitializer(props: { children?: ReactNode }) {
  const [signedToken, setSignedToken] = useState<
    SignedTokenInterface | undefined
  >()

  const isFramed = useFramebuster()
  const { appId, appURL } = useSourceApp()
  useGoogleAnalytics()

  useEffect(() => {
    const endpointOverride = getHostEndpointOverride(window.location.hostname)
    if (endpointOverride) {
      if (!(window as any).SRC) {
        ;(window as any).SRC = {}
      }

      ;(window as any).SRC_OVERRIDE_ENDPOINT_CONFIG = endpointOverride
    }
  }, [])
  useEffect(() => {
    const searchParamSignedToken = getSearchParam('signedToken')
    const localStorageSignedToken = localStorage.getItem('signedToken')
    if (searchParamSignedToken) {
      localStorage.setItem('signedToken', searchParamSignedToken)
      const searchParamToken = JSON.parse(
        hex2ascii(searchParamSignedToken),
      ) as SignedTokenInterface
      setSignedToken(searchParamToken)
    } else if (localStorageSignedToken) {
      const localStorageParamToken = JSON.parse(
        hex2ascii(localStorageSignedToken),
      ) as SignedTokenInterface
      setSignedToken(localStorageParamToken)
    }
  }, [])

  // Anywhere in the app, redirect the user to sign the ToS if required
  useMaybePromptToSignTermsOfService()
  // Anywhere in the app, redirect the user to enable 2FA if required
  useMaybeForceEnable2FA()
  // Anywhere in the app, redirect the user to the email quarantine page if required
  useMaybePromptEmailQuarantine()
  return (
    <Suspense
      fallback={<BlockingLoader show={true} hintText="Initializing..." />}
    >
      <AppContextProvider
        appContext={{
          appId,
          redirectURL: appURL,
          signedToken,
        }}
      >
        {!isFramed && props.children}
      </AppContextProvider>
    </Suspense>
  )
}

export default AppInitializer
