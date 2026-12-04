import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import {
  COHORT_DISCOVERY_DATA_PATH,
  COHORT_DISCOVERY_INDIVIDUALS_PATH,
  COHORT_DISCOVERY_SEGMENT,
  legacyCohortBuilderRedirectRoute,
} from './cohortDiscoveryRoutes'

function CurrentLocation() {
  const { pathname, search, hash } = useLocation()
  return <p>{`${pathname}${search}${hash}`}</p>
}

function renderAt(url: string) {
  const router = createMemoryRouter(
    [
      {
        path: 'Explore',
        children: [
          legacyCohortBuilderRedirectRoute,
          {
            path: `${COHORT_DISCOVERY_SEGMENT}/*`,
            element: <CurrentLocation />,
          },
        ],
      },
    ],
    { initialEntries: [url] },
  )
  render(<RouterProvider router={router} />)
}

describe('legacyCohortBuilderRedirectRoute', () => {
  const deepLink = '?QueryWrapper0=abc&QueryWrapper1=def#results'

  it.each([
    ['/Explore/Cohort Builder', COHORT_DISCOVERY_INDIVIDUALS_PATH],
    ['/Explore/Cohort Builder/Individuals', COHORT_DISCOVERY_INDIVIDUALS_PATH],
    ['/Explore/Cohort Builder/Data', COHORT_DISCOVERY_DATA_PATH],
  ])(
    'redirects %s to %s, keeping the deep-linked query',
    async (legacyPath, newPath) => {
      renderAt(`${legacyPath}${deepLink}`)

      expect(await screen.findByText(`${newPath}${deepLink}`)).toBeVisible()
    },
  )
})
