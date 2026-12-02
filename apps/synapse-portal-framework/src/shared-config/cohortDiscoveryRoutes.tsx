import RedirectWithQuery from '@/components/RedirectWithQuery'
import { RouteObject } from 'react-router'

export const COHORT_DISCOVERY_INDIVIDUALS_PATH =
  '/Explore/Cohort Discovery/Individuals'
export const COHORT_DISCOVERY_DATA_PATH = '/Explore/Cohort Discovery/Data'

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
