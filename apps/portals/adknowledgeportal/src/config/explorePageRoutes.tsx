import { convertModuleToRouteObject } from '@sage-bionetworks/synapse-portal-framework/utils/convertModuleToRouteObject'
import RedirectWithQuery from '@sage-bionetworks/synapse-portal-framework/components/RedirectWithQuery'
import { Navigate, RouteObject } from 'react-router'
import { ExplorePageRoute } from '@sage-bionetworks/synapse-portal-framework/components/Explore/ExploreWrapperProps'
import {
  COHORT_DISCOVERY_DATA_SEGMENT,
  COHORT_DISCOVERY_INDIVIDUALS_PATH,
  COHORT_DISCOVERY_INDIVIDUALS_SEGMENT,
  COHORT_DISCOVERY_SEGMENT,
  legacyCohortBuilderRedirectRoute,
} from '@sage-bionetworks/synapse-portal-framework/shared-config/cohortDiscoveryRoutes'

export const explorePaths: ExplorePageRoute[] = [
  {
    path: 'Programs',
  },
  {
    path: 'Projects',
  },
  {
    path: 'Studies',
  },
  {
    path: 'Data',
  },
  {
    path: COHORT_DISCOVERY_SEGMENT,
  },
  {
    path: 'Publications',
  },
  {
    path: 'People',
  },
  {
    path: 'Experimental Models',
  },
  {
    path: 'Computational Tools',
  },
  {
    path: 'Target Enabling Resources',
  },
  {
    path: 'Results',
  },
]

export const explorePageRoutes: RouteObject[] = [
  {
    path: 'Programs',
    lazy: () =>
      import('@/pages/Explore/programs').then(convertModuleToRouteObject),
  },
  {
    path: 'Projects',
    lazy: () =>
      import('@/pages/Explore/projects').then(convertModuleToRouteObject),
  },
  {
    path: 'Studies',
    lazy: () =>
      import('@/pages/Explore/studies').then(convertModuleToRouteObject),
  },
  {
    path: 'Data',
    lazy: () => import('@/pages/Explore/data').then(convertModuleToRouteObject),
  },
  {
    path: 'Publications',
    lazy: () =>
      import('@/pages/Explore/publications').then(convertModuleToRouteObject),
  },
  {
    path: 'People',
    lazy: () =>
      import('@/pages/Explore/people').then(convertModuleToRouteObject),
  },
  {
    path: 'Experimental Models',
    lazy: () =>
      import('@/pages/Explore/experimental_models').then(
        convertModuleToRouteObject,
      ),
  },
  {
    path: 'Computational Tools',
    lazy: () =>
      import('@/pages/Explore/computational_tools').then(
        convertModuleToRouteObject,
      ),
  },
  {
    path: 'Target Enabling Resources',
    lazy: () =>
      import('@/pages/Explore/target_enabling_resources').then(
        convertModuleToRouteObject,
      ),
  },
  {
    path: 'Results',
    lazy: () =>
      import('@/pages/Explore/results').then(convertModuleToRouteObject),
  },
  {
    path: COHORT_DISCOVERY_SEGMENT,
    children: [
      {
        index: true,
        element: <RedirectWithQuery to={COHORT_DISCOVERY_INDIVIDUALS_PATH} />,
      },
      {
        path: COHORT_DISCOVERY_INDIVIDUALS_SEGMENT,
        lazy: () =>
          import('@/pages/Explore/cohortBuilder').then(
            convertModuleToRouteObject,
          ),
      },
      {
        // Keeps saved Data URLs working: the Individuals page lists the cohort's files. Their search params are for
        // a files-only table, so they are not carried over.
        path: COHORT_DISCOVERY_DATA_SEGMENT,
        element: <Navigate to={COHORT_DISCOVERY_INDIVIDUALS_PATH} replace />,
      },
    ],
  },
  legacyCohortBuilderRedirectRoute,
]
