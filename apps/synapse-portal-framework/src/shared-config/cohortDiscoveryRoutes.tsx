import RedirectWithQuery from '@/components/RedirectWithQuery'
import { RouteObject } from 'react-router'

/** Route segment of Cohort Discovery, a child of the `Explore` route. */
export const COHORT_DISCOVERY_SEGMENT = 'Cohort Discovery'
export const COHORT_DISCOVERY_INDIVIDUALS_SEGMENT = 'Individuals'
export const COHORT_DISCOVERY_DATA_SEGMENT = 'Data'

export const COHORT_DISCOVERY_INDIVIDUALS_PATH = `/Explore/${COHORT_DISCOVERY_SEGMENT}/${COHORT_DISCOVERY_INDIVIDUALS_SEGMENT}`
export const COHORT_DISCOVERY_DATA_PATH = `/Explore/${COHORT_DISCOVERY_SEGMENT}/${COHORT_DISCOVERY_DATA_SEGMENT}`

/**
 * Redirects the released `Cohort Builder` URLs to Cohort Discovery, keeping the deep-linked query in the search
 * params. Add it as a child of the `Explore` route.
 */
export const legacyCohortBuilderRedirectRoute: RouteObject = {
  path: 'Cohort Builder',
  children: [
    {
      index: true,
      element: <RedirectWithQuery to={COHORT_DISCOVERY_INDIVIDUALS_PATH} />,
    },
    {
      path: 'Individuals',
      element: <RedirectWithQuery to={COHORT_DISCOVERY_INDIVIDUALS_PATH} />,
    },
    {
      path: 'Data',
      element: <RedirectWithQuery to={COHORT_DISCOVERY_DATA_PATH} />,
    },
  ],
}
