import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MOCK_SYNAPSE_VERSION } from '@/mocks/msw/handlers/versionHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { SYNAPSE_REALM } from '@/utils/SynapseConstants'
import { SynapseClientError, useApplicationSessionContext } from '@/utils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { useGetCurrentRealm } from '@/synapse-queries/realm/useRealmPrincipals'
import { useOneSageURL } from '@/utils/hooks/useOneSageURL'
import {
  SynapseFooter,
  SynapseFooterProps,
  UNKNOWN_REPO_VERSION,
} from './SynapseFooter'
import { ApplicationSessionContextType } from '@/utils/AppUtils/session/ApplicationSessionContext'
import { UseQueryResult } from '@tanstack/react-query'
import { Realm } from '@sage-bionetworks/synapse-client'
import ExperimentalFeatures from '../ExperimentalFeatures/ExperimentalFeatures'

vi.mock('@/utils', () => ({
  useApplicationSessionContext: vi.fn(),
}))

vi.mock('@/synapse-queries/realm/useRealmPrincipals', () => ({
  useGetCurrentRealm: vi.fn(),
}))

vi.mock('@/utils/hooks/useOneSageURL', () => ({
  useOneSageURL: vi.fn(),
}))

vi.mock('../ExperimentalFeatures/ExperimentalFeatures', () => ({
  default: vi.fn(() => null),
}))

const mockUseApplicationSessionContext = vi.mocked(useApplicationSessionContext)
const mockUseGetCurrentRealm = vi.mocked(useGetCurrentRealm)
const mockUseOneSageURL = vi.mocked(useOneSageURL)

const defaultProps: SynapseFooterProps = {
  portalVersion: '1.0.0',
  srcVersion: '2.0.0',
  repoVersion: '3.0.0',
  gotoPlace: vi.fn(),
  onExperimentalFeaturesSaved: vi.fn(),
}

function renderComponent(props: SynapseFooterProps = defaultProps) {
  return render(<SynapseFooter {...props} />, {
    wrapper: createWrapper(),
  })
}

const mockClearSession = vi.fn()

describe('SynapseFooter', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    mockUseOneSageURL.mockReturnValue(new URL('https://example.org'))
  })

  describe('Realm support', () => {
    it('hides reset realm button when realm is the Synapse realm', () => {
      mockUseApplicationSessionContext.mockReturnValue({
        isAuthenticated: false,
        clearSession: mockClearSession,
      } as unknown as ApplicationSessionContextType)

      mockUseGetCurrentRealm.mockReturnValue({
        data: {
          id: SYNAPSE_REALM,
          name: 'Synapse',
        },
      } as UseQueryResult<Realm, SynapseClientError>)

      renderComponent()

      expect(
        screen.queryByRole('button', { name: 'Reset Realm' }),
      ).not.toBeInTheDocument()
    })

    it('shows reset realm button when realm differs and clears the session', async () => {
      mockUseApplicationSessionContext.mockReturnValue({
        isAuthenticated: false,
        clearSession: mockClearSession,
      } as unknown as ApplicationSessionContextType)

      mockUseGetCurrentRealm.mockReturnValue({
        data: {
          id: 'syn123',
          name: 'Other Realm',
        },
      } as UseQueryResult<Realm, SynapseClientError>)

      renderComponent()

      const resetButton = screen.getByRole('button', { name: 'Reset Realm' })
      await userEvent.setup().click(resetButton)

      expect(mockClearSession).toHaveBeenCalledTimes(1)
    })

    it('reset realm button tells auth user they will be logged out', async () => {
      mockUseApplicationSessionContext.mockReturnValue({
        isAuthenticated: true,
        clearSession: mockClearSession,
      } as unknown as ApplicationSessionContextType)

      mockUseGetCurrentRealm.mockReturnValue({
        data: {
          id: 'syn123',
          name: 'Other Realm',
        },
      } as UseQueryResult<Realm, SynapseClientError>)

      renderComponent()

      const resetButton = screen.getByRole('button', {
        name: 'Reset Realm (will log you out)',
      })
      await userEvent.setup().click(resetButton)

      expect(mockClearSession).toHaveBeenCalledTimes(1)
    })
  })

  it("passes the SYNAPSE scope and SWC's save callback to the Experimental Features menu", () => {
    mockUseApplicationSessionContext.mockReturnValue({
      isAuthenticated: false,
      clearSession: mockClearSession,
    } as unknown as ApplicationSessionContextType)
    mockUseGetCurrentRealm.mockReturnValue({
      data: { id: SYNAPSE_REALM, name: 'Synapse' },
    } as UseQueryResult<Realm, SynapseClientError>)

    renderComponent()

    expect(vi.mocked(ExperimentalFeatures).mock.calls[0][0]).toEqual({
      scopes: ['SYNAPSE'],
      onPreferencesSaved: defaultProps.onExperimentalFeaturesSaved,
    })
  })

  describe('Repository version', () => {
    beforeEach(() => {
      mockUseApplicationSessionContext.mockReturnValue({
        isAuthenticated: false,
        clearSession: mockClearSession,
      } as unknown as ApplicationSessionContextType)
      mockUseGetCurrentRealm.mockReturnValue({
        data: { id: SYNAPSE_REALM, name: 'Synapse' },
      } as UseQueryResult<Realm, SynapseClientError>)
    })

    it('shows the version the host passes, without asking the repository', async () => {
      const versionRequested = vi.fn()
      server.use(
        http.get(
          `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/version`,
          () => {
            versionRequested()
            return HttpResponse.json(MOCK_SYNAPSE_VERSION)
          },
        ),
      )

      renderComponent()

      expect(
        screen.getByText(`repo: ${defaultProps.repoVersion}`),
      ).toBeInTheDocument()
      // A query that was enabled would have started as the footer mounted
      await new Promise(resolve => setTimeout(resolve, 100))
      expect(versionRequested).not.toHaveBeenCalled()
    })

    it('fetches the version from the repository when the host passes none', async () => {
      renderComponent({ ...defaultProps, repoVersion: undefined })

      expect(
        await screen.findByText(`repo: ${MOCK_SYNAPSE_VERSION.version}`),
      ).toBeInTheDocument()
    })

    it('shows an unknown version when the repository rejects the request', async () => {
      server.use(
        http.get(
          `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/version`,
          () => HttpResponse.json({ reason: 'not found' }, { status: 404 }),
        ),
      )

      renderComponent({ ...defaultProps, repoVersion: undefined })

      expect(
        await screen.findByText(`repo: ${UNKNOWN_REPO_VERSION}`),
      ).toBeInTheDocument()
    })
  })
})
