import { Stack, Typography } from '@mui/material'
import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { SynapseSpinner } from 'synapse-react-client/components/LoadingScreen/LoadingScreen'
import { DASHBOARD_LINK } from 'synapse-react-client/components/SynapseHomepageV2/SynapseHomepageNavBar'
import { storeRedirectURLForOneSageLoginAndGotoURL } from 'synapse-react-client/utils/AppUtils/AppUtils'
import { useApplicationSessionContext } from 'synapse-react-client/utils/AppUtils/session/ApplicationSessionContext'
import { useSynapseContext } from 'synapse-react-client/utils/context/SynapseContext'
import { useOneSageURL } from 'synapse-react-client/utils/hooks/useOneSageURL'
import { DEFAULT_PLACE_PATH } from 'synapse-react-client/utils/places/PlaceUrl'
import { clearLastPlace, getLastPlacePath } from '../lastPlace'
import type { PlaceViewProps } from '../placeRoutes'
import { setSignedOutNotice } from '../signOutNotice'

/** The token that signs the user out. */
export const LOGOUT_TOKEN = 'logout'

/** Shown while a signed-out user is sent to OneSage to sign in. */
export const LOGGING_IN_TEXT = 'Logging you in...'

/** What a `LoginPlace:` place does for the user. */
export type LoginAction =
  | { type: 'signOut' }
  /** A signed-in user goes to `path` */
  | { type: 'goTo'; path: string }
  /** A signed-out user signs in at OneSage, which returns them to `returnPath` */
  | { type: 'signIn'; returnPath: string }

/**
 * The `logout` token signs the user out; any other token takes the user to the last place they visited, or to their
 * projects when there is none, signing them in first if needed.
 */
export function getLoginAction(
  token: string,
  isAuthenticated: boolean,
  lastPlacePath: string | null,
): LoginAction {
  if (token === LOGOUT_TOKEN) {
    return { type: 'signOut' }
  }
  const path = lastPlacePath ?? DASHBOARD_LINK
  return isAuthenticated
    ? { type: 'goTo', path }
    : { type: 'signIn', returnPath: path }
}

/**
 * Signs the user out (`logout`), or sends a signed-out user to OneSage to sign in and a signed-in user back to the
 * last place they visited.
 */
export default function LoginPage({ token }: PlaceViewProps) {
  const navigate = useNavigate()
  const { isAuthenticated } = useSynapseContext()
  const { hasInitializedSession, clearSession } = useApplicationSessionContext()
  const oneSageURL = useOneSageURL()
  // Each token acts once: signing out changes the session this effect depends on
  const actedOnTokenRef = useRef<string | null>(null)

  useEffect(() => {
    if (!hasInitializedSession || actedOnTokenRef.current === token) {
      return
    }
    actedOnTokenRef.current = token
    const action = getLoginAction(token, isAuthenticated, getLastPlacePath())
    switch (action.type) {
      case 'signOut':
        clearLastPlace()
        // Signing out reloads the page. Replacing the URL first reloads the landing page instead of signing out
        // again, and keeps Back from returning here.
        void clearSession(() => {
          setSignedOutNotice()
          window.history.replaceState(null, '', DEFAULT_PLACE_PATH)
        })
        break
      case 'goTo':
        void navigate(action.path, { replace: true })
        break
      case 'signIn':
        storeRedirectURLForOneSageLoginAndGotoURL(
          oneSageURL.toString(),
          new URL(action.returnPath, window.location.origin).toString(),
        )
        break
    }
  }, [
    hasInitializedSession,
    token,
    isAuthenticated,
    clearSession,
    navigate,
    oneSageURL,
  ])

  const isLoggingIn =
    hasInitializedSession &&
    getLoginAction(token, isAuthenticated, null).type === 'signIn'
  return (
    <Stack sx={{ alignItems: 'center', gap: 2, py: 10 }}>
      <SynapseSpinner size={40} />
      {isLoggingIn && (
        <Typography variant="headline3">{LOGGING_IN_TEXT}</Typography>
      )}
    </Stack>
  )
}
