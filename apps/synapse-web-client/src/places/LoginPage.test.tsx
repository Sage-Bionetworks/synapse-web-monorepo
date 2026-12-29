import { QueryClient } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { DASHBOARD_LINK } from 'synapse-react-client/components/SynapseHomepageV2/SynapseHomepageNavBar'
import { displayToast } from 'synapse-react-client/components/ToastMessage/ToastMessage'
import { MOCK_APPLICATION_SESSION_CONTEXT } from 'synapse-react-client/mocks/applicationSessionContext/MockApplicationSessionContext'
import { MOCK_CONTEXT_VALUE } from 'synapse-react-client/mocks/MockSynapseContext'
import { storeRedirectURLForOneSageLoginAndGotoURL } from 'synapse-react-client/utils/AppUtils/AppUtils'
import type { ApplicationSessionContextType } from 'synapse-react-client/utils/AppUtils/session/ApplicationSessionContext'
import FullContextProvider, {
  defaultQueryClientConfig,
} from 'synapse-react-client/utils/context/FullContextProvider'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { getOneSageUrl } from 'synapse-react-client/utils/hooks/useOneSageURL'
import { DEFAULT_PLACE_PATH } from 'synapse-react-client/utils/places/PlaceUrl'
import { getLastPlacePath, LAST_PLACE_STORAGE_KEY } from '../lastPlace'
import { SIGNED_OUT_TEXT, useSignedOutNotice } from '../signOutNotice'
import LoginPage, {
  getLoginAction,
  LOGGING_IN_TEXT,
  LoginAction,
  LOGOUT_TOKEN,
} from './LoginPage'

vi.mock(
  import('synapse-react-client/utils/AppUtils/AppUtils'),
  async importOriginal => ({
    ...(await importOriginal()),
    storeRedirectURLForOneSageLoginAndGotoURL: vi.fn(),
  }),
)
vi.mock(
  import('synapse-react-client/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const APP_ID = 'synapse.org'
const LAST_PLACE_PATH = '/Synapse:syn123/files/?version=2'

describe('getLoginAction', () => {
  it.each<[string, boolean, string | null, LoginAction]>([
    [LOGOUT_TOKEN, true, LAST_PLACE_PATH, { type: 'signOut' }],
    [LOGOUT_TOKEN, false, null, { type: 'signOut' }],
    ['0', true, LAST_PLACE_PATH, { type: 'goTo', path: LAST_PLACE_PATH }],
    ['0', true, null, { type: 'goTo', path: DASHBOARD_LINK }],
    [
      '0',
      false,
      LAST_PLACE_PATH,
      { type: 'signIn', returnPath: LAST_PLACE_PATH },
    ],
    ['0', false, null, { type: 'signIn', returnPath: DASHBOARD_LINK }],
    ['anything', true, null, { type: 'goTo', path: DASHBOARD_LINK }],
  ])(
    'for token %j, signed in %j and last place %j: %j',
    (token, isAuthenticated, lastPlacePath, expected) => {
      expect(getLoginAction(token, isAuthenticated, lastPlacePath)).toEqual(
        expected,
      )
    },
  )
})

function Page() {
  const { pathname } = useLocation()
  const token = /^\/LoginPlace:(.*)$/.exec(pathname)?.[1]
  return token === undefined ? (
    <p>At {pathname}</p>
  ) : (
    <LoginPage token={token} />
  )
}

type SessionOptions = {
  isAuthenticated: boolean
  sessionContext?: Partial<ApplicationSessionContextType>
}

function renderLoginPage(token: string, options: SessionOptions) {
  const router = createMemoryRouter([{ path: '*', Component: Page }], {
    initialEntries: ['/Synapse:syn1', `/LoginPlace:${token}`],
    initialIndex: 1,
  })
  const queryClient = new QueryClient(defaultQueryClientConfig)
  const renderTree = ({
    isAuthenticated,
    sessionContext = {},
  }: SessionOptions) => (
    <FullContextProvider
      synapseContext={{
        ...MOCK_CONTEXT_VALUE,
        isAuthenticated,
        accessToken: isAuthenticated
          ? MOCK_CONTEXT_VALUE.accessToken
          : undefined,
        appId: APP_ID,
      }}
      queryClient={queryClient}
      applicationSessionContext={{
        ...MOCK_APPLICATION_SESSION_CONTEXT,
        isAuthenticated,
        ...sessionContext,
      }}
    >
      <RouterProvider router={router} />
    </FullContextProvider>
  )
  const { rerender } = render(renderTree(options))
  return {
    router,
    /** Renders the page again with a changed session, as the session manager does */
    updateSession: (newOptions: SessionOptions) =>
      rerender(renderTree(newOptions)),
  }
}

describe('LoginPage', () => {
  const oneSageURL = getOneSageUrl(
    window.location.hostname,
    getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
    APP_ID,
  ).toString()

  afterEach(() => {
    sessionStorage.clear()
    window.history.replaceState(null, '', '/')
    vi.mocked(storeRedirectURLForOneSageLoginAndGotoURL).mockClear()
    vi.mocked(displayToast).mockClear()
  })

  describe('for a signed-out user', () => {
    it('sends the user to OneSage, which returns them to the last place', async () => {
      sessionStorage.setItem(LAST_PLACE_STORAGE_KEY, LAST_PLACE_PATH)

      renderLoginPage('0', { isAuthenticated: false })

      expect(await screen.findByText(LOGGING_IN_TEXT)).toBeVisible()
      expect(
        storeRedirectURLForOneSageLoginAndGotoURL,
      ).toHaveBeenCalledExactlyOnceWith(
        oneSageURL,
        `${window.location.origin}${LAST_PLACE_PATH}`,
      )
    })

    it('waits for the session, then sends the user to OneSage', async () => {
      const { updateSession } = renderLoginPage('0', {
        isAuthenticated: false,
        sessionContext: { hasInitializedSession: false },
      })

      expect(screen.getByRole('progressbar')).toBeVisible()
      expect(screen.queryByText(LOGGING_IN_TEXT)).not.toBeInTheDocument()
      expect(storeRedirectURLForOneSageLoginAndGotoURL).not.toHaveBeenCalled()

      updateSession({
        isAuthenticated: false,
        sessionContext: { hasInitializedSession: true },
      })

      expect(await screen.findByText(LOGGING_IN_TEXT)).toBeVisible()
      expect(
        storeRedirectURLForOneSageLoginAndGotoURL,
      ).toHaveBeenCalledExactlyOnceWith(
        oneSageURL,
        `${window.location.origin}${DASHBOARD_LINK}`,
      )
    })
  })

  describe('for a signed-in user', () => {
    it('replaces the page with the last place', async () => {
      sessionStorage.setItem(LAST_PLACE_STORAGE_KEY, LAST_PLACE_PATH)

      const { router } = renderLoginPage('0', { isAuthenticated: true })

      await waitFor(() =>
        expect(
          router.state.location.pathname + router.state.location.search,
        ).toBe(LAST_PLACE_PATH),
      )
      expect(router.state.historyAction).toBe('REPLACE')
      expect(storeRedirectURLForOneSageLoginAndGotoURL).not.toHaveBeenCalled()
    })
  })

  describe('logout', () => {
    it('signs the user out once, forgets the last place and reloads the home page, which tells them', async () => {
      sessionStorage.setItem(LAST_PLACE_STORAGE_KEY, LAST_PLACE_PATH)
      const clearSessionOfAnonymousUser = vi.fn<
        ApplicationSessionContextType['clearSession']
      >(() => Promise.resolve())
      // The real session signs out, becomes anonymous, then calls onBeforeReload and reloads the page
      const clearSession = vi.fn<ApplicationSessionContextType['clearSession']>(
        async onBeforeReload => {
          await Promise.resolve()
          updateSession({
            isAuthenticated: false,
            sessionContext: { clearSession: clearSessionOfAnonymousUser },
          })
          onBeforeReload?.()
        },
      )

      const { updateSession } = renderLoginPage(LOGOUT_TOKEN, {
        isAuthenticated: true,
        sessionContext: { clearSession },
      })

      await waitFor(() =>
        expect(window.location.pathname).toBe(DEFAULT_PLACE_PATH),
      )
      expect(clearSession).toHaveBeenCalledOnce()
      expect(clearSessionOfAnonymousUser).not.toHaveBeenCalled()
      expect(getLastPlacePath()).toBeNull()
      expect(screen.queryByText(LOGGING_IN_TEXT)).not.toBeInTheDocument()
      expect(storeRedirectURLForOneSageLoginAndGotoURL).not.toHaveBeenCalled()

      // The reloaded page
      function ReloadedPage() {
        useSignedOutNotice()
        return null
      }
      act(() => {
        render(<ReloadedPage />)
      })
      expect(displayToast).toHaveBeenCalledWith(SIGNED_OUT_TEXT, 'info')
    })
  })
})
