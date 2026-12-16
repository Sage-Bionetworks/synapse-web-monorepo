import { act, render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import {
  PLACE_PREFIXES,
  PlacePrefix,
} from 'synapse-react-client/utils/places/PlaceUrl'
import {
  clearLastPlace,
  getLastPlacePath,
  useTrackLastPlace,
} from './lastPlace'

/** The places SynapseWebClient's AppActivityMapper never records as the last place */
const GWT_EXCLUDED_PREFIXES: ReadonlySet<PlacePrefix> = new Set<PlacePrefix>([
  'Home',
  'Error',
  'LoginPlace',
  'PasswordReset',
  'RegisterAccount',
  'ChangeUsername',
  'Trash',
  'SignedToken',
  'PasswordResetSignedToken',
])

function Page() {
  useTrackLastPlace()
  return null
}

function renderAt(path: string) {
  const router = createMemoryRouter([{ path: '*', Component: Page }], {
    initialEntries: [path],
  })
  render(<RouterProvider router={router} />)
  return router
}

describe('useTrackLastPlace', () => {
  afterEach(() => {
    sessionStorage.clear()
  })

  it('remembers the path and search of each place the user visits', async () => {
    const router = renderAt('/Synapse:syn123')
    expect(getLastPlacePath()).toBe('/Synapse:syn123')

    await act(() => router.navigate('/SearchV2:default?query=cancer'))

    expect(getLastPlacePath()).toBe('/SearchV2:default?query=cancer')
  })

  it.each(PLACE_PREFIXES.filter(p => p !== 'Synapse'))(
    'records %s as the last place unless SynapseWebClient excluded it',
    async prefix => {
      const router = renderAt('/Synapse:syn123')

      await act(() => router.navigate(`/${prefix}:0`))

      expect(getLastPlacePath()).toBe(
        GWT_EXCLUDED_PREFIXES.has(prefix) ? '/Synapse:syn123' : `/${prefix}:0`,
      )
    },
  )

  it('keeps the last place on a path that is not a place', async () => {
    const router = renderAt('/Synapse:syn123')

    await act(() => router.navigate('/not-a-place'))

    expect(getLastPlacePath()).toBe('/Synapse:syn123')
  })

  it('knows no last place once it is cleared', () => {
    renderAt('/Synapse:syn123')

    clearLastPlace()

    expect(getLastPlacePath()).toBeNull()
  })
})
