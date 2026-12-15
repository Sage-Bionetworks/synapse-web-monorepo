import { act, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { useLegacyHashLinks } from './useLegacyHashLinks'

function Page() {
  useLegacyHashLinks()
  const location = useLocation()
  return <p>At {location.pathname + location.hash}</p>
}

function renderAt(path: string) {
  const router = createMemoryRouter([{ path: '*', Component: Page }], {
    initialEntries: [path],
  })
  render(<RouterProvider router={router} />)
  return router
}

function followLink(hash: string) {
  window.location.hash = hash
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

describe('useLegacyHashLinks', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/')
  })

  it("follows a wiki's #! link to the place's path", async () => {
    renderAt('/Wiki:syn1/ENTITY')

    followLink('#!Synapse:syn123/wiki/4')

    expect(await screen.findByText('At /Synapse:syn123/wiki/4')).toBeVisible()
  })

  it('leaves a page hash alone', async () => {
    const router = renderAt('/Wiki:syn1/ENTITY')

    followLink('#query/abc')
    // Any navigation the hook started would have settled once React has flushed
    await act(async () => {})

    expect(router.state.location.pathname).toBe('/Wiki:syn1/ENTITY')
  })
})
