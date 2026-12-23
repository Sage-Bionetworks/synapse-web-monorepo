import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { SYNAPSE_REALM } from '@/utils/SynapseConstants'
import { SynapseClientError, useApplicationSessionContext } from '@/utils'
import { useGetCurrentRealm } from '@/synapse-queries/realm/useRealmPrincipals'
import { useOneSageURL } from '@/utils/hooks/useOneSageURL'
import { SynapseFooter, SynapseFooterProps } from './SynapseFooter'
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
  onExperimentalFeaturesSaved: vi.fn(),
}

function renderComponent(props: SynapseFooterProps = defaultProps) {
  return render(
    <MemoryRouter>
      <SynapseFooter {...props} />
    </MemoryRouter>,
    { wrapper: createWrapper() },
  )
}

const mockClearSession = vi.fn()

describe('SynapseFooter', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    mockUseOneSageURL.mockReturnValue(new URL('https://example.org'))
  })

  it('links a signed-out user to the login page of the host app', () => {
    mockUseApplicationSessionContext.mockReturnValue({
      isAuthenticated: false,
      clearSession: mockClearSession,
    } as unknown as ApplicationSessionContextType)
    mockUseGetCurrentRealm.mockReturnValue({
      data: undefined,
    } as UseQueryResult<Realm, SynapseClientError>)

    renderComponent()

    expect(
      screen.getByRole('link', { name: 'Login to Synapse' }),
    ).toHaveAttribute('href', '/LoginPlace:0')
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
})
