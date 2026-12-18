import { index, layout, prefix, route } from '@react-router/dev/routes'
import type { RouteConfig } from '@react-router/dev/routes'
import { legacyDetailsPageRoutes } from '@sage-bionetworks/synapse-portal-framework/ssg/legacyDetailsPageRoutes'
import {
  STUDY_DETAILS_PAGE_DATA_TAB_PATH,
  STUDY_DETAILS_PAGE_DATASETS_TAB_PATH,
  STUDY_DETAILS_PAGE_DETAILS_TAB_PATH,
} from './config/routeConstants'

export default [
  layout('pages/PortalRoot.tsx', [
    route('/', 'pages/RootApp.tsx', [
      // Shared utility routes
      route('*', 'pages/ErrorPage.tsx'),
      route('Home', 'pages/HomeRedirect.tsx'),
      route('DownloadCart', 'pages/DownloadCartPage.tsx'),
      route('FileEntity/:entityId', 'pages/FileEntityPage.tsx'),
      route(
        'FileEntity/:entityId/version/:versionNumber',
        'pages/FileEntityPage.tsx',
        { id: 'file-entity-versioned' },
      ),
      route('test-init-error', 'pages/TestInitError.tsx'),
      route('doi', 'pages/DoiRedirect.tsx'),

      // Home page
      index('pages/HomePage.tsx'),

      route('Browse Tools', 'pages/BrowseTools.tsx'),
      route('SWC-7536-test', 'pages/SWC-7536-test.tsx'),

      ...prefix('Data Access', [
        index('pages/DataAccessRedirect.tsx'),
        route('Data Acknowledgement', 'pages/DataAcknowledgementPage.tsx'),
        route('Data Access Overview', 'pages/DataAccess.tsx'),
        route(
          'AI_ML_Acceptable_Use_Policy',
          'pages/AIMLAcceptableUsePolicy.tsx',
        ),
        route('Approved Access Requests', 'pages/ApprovedAccessRequests.tsx'),
      ]),

      route('Analysis Platforms', 'pages/AnalysisPlatforms.tsx'),
      route('Data Contribution', 'pages/ContributeData.tsx'),
      route('Data Coordinating Center', 'pages/DataCoordinatingCenter.tsx'),
      route('Overview', 'pages/Overview.tsx'),

      // Topic pages. Each second route is a deprecated alias kept until
      // external references are updated.
      route('Comparative Aging', 'pages/ComparativeAging.tsx'),
      route('Comparative Biology', 'pages/ComparativeAging.tsx', {
        id: 'comparative-biology-alias',
      }),
      route('Longevity Resilience', 'pages/LongevityResilience.tsx'),
      route('Omics Profiles in Humans', 'pages/LongevityResilience.tsx', {
        id: 'omics-profiles-in-humans-alias',
      }),
      route('Translational Science', 'pages/TranslationalScience.tsx'),
      route('Translational Approaches', 'pages/TranslationalScience.tsx', {
        id: 'translational-approaches-alias',
      }),
      route('Biological Aging', 'pages/BiologicalAging.tsx'),
      route('AI Models', 'pages/BiologicalAging.tsx', {
        id: 'ai-models-alias',
      }),
      route('Healthspan', 'pages/Healthspan.tsx'),
      route('IPSCs', 'pages/Healthspan.tsx', { id: 'ipscs-alias' }),
      route('Cognitive Resilience', 'pages/CognitiveResilience.tsx'),
      route('Organoids', 'pages/CognitiveResilience.tsx', {
        id: 'organoids-alias',
      }),

      ...prefix('Search', [
        index('pages/Search.tsx', { id: 'search-index' }),
        route(':resourceType', 'pages/Search.tsx', {
          id: 'search-resource-type',
        }),
      ]),

      // Explore section
      route('Explore', 'pages/Explore/layout.tsx', [
        route('Programs', 'pages/Explore/programs.tsx'),
        route('Projects', 'pages/Explore/projects.tsx'),
        route('Studies', 'pages/Explore/studies.tsx'),
        route('Datasets', 'pages/Explore/datasets.tsx'),
        route('Models', 'pages/Explore/models.tsx'),
        route('Data', 'pages/Explore/data.tsx'),
        ...prefix('Cohort Discovery', [
          index('pages/Explore/CohortDiscoveryIndividualsRedirect.tsx', {
            id: 'cohort-discovery-index',
          }),
          route('Individuals', 'pages/Explore/cohortBuilder.tsx'),
          route('Data', 'pages/Explore/cohortBuilderData.tsx'),
        ]),
        ...prefix('Cohort Builder', [
          index('pages/Explore/CohortDiscoveryIndividualsRedirect.tsx', {
            id: 'legacy-cohort-builder-index',
          }),
          route(
            'Individuals',
            'pages/Explore/CohortDiscoveryIndividualsRedirect.tsx',
            { id: 'legacy-cohort-builder-individuals' },
          ),
          route('Data', 'pages/Explore/CohortDiscoveryDataRedirect.tsx'),
        ]),
        route('Publications', 'pages/Explore/publications.tsx'),
        route('Computational Tools', 'pages/Explore/computationalTools.tsx'),
        route('People', 'pages/Explore/people.tsx'),
      ]),

      // Detail pages — each route param matches its metadata config's paramName
      route('Explore/Datasets/:id', 'pages/DatasetDetailsPage.tsx'),
      route('Explore/Models/:id', 'pages/ModelDetailsPage.tsx'),
      route('Explore/Computational Tools/:name', 'pages/ToolDetailsPage.tsx'),
      route('Explore/Projects/:shortName', 'pages/ProjectDetailsPage.tsx'),
      route('Explore/Programs/:program', 'pages/ProgramDetailsPage.tsx'),

      // Tabbed detail pages — point all index/wildcard routes at the shared
      // wrapper files (see Step 12f). Each route needs a unique `id` since
      // the same file backs multiple routes.
      route(
        'Explore/Studies/:studyKey',
        'pages/StudyDetailsPage/StudyDetailsPage.tsx',
        [
          index('pages/DefaultTabIndexRedirect.tsx', { id: 'study-index' }),
          route('*', 'pages/DefaultTabWildcardRedirect.tsx', {
            id: 'study-wildcard',
          }),
          route(
            STUDY_DETAILS_PAGE_DETAILS_TAB_PATH,
            'pages/StudyDetailsPage/StudyDetailsTab.tsx',
          ),
          route(
            STUDY_DETAILS_PAGE_DATA_TAB_PATH,
            'pages/StudyDetailsPage/StudyDataTab.tsx',
          ),
          route(
            STUDY_DETAILS_PAGE_DATASETS_TAB_PATH,
            'pages/StudyDetailsPage/StudyDatasetsTab.tsx',
          ),
        ],
      ),

      // Legacy redirects — keep old ?param=value URLs working
      ...legacyDetailsPageRoutes({
        basePath: 'Explore/Studies/DetailsPage',
        file: 'pages/LegacyStudyRedirect.tsx',
        idPrefix: 'legacy-study',
        knownTabPaths: [
          STUDY_DETAILS_PAGE_DETAILS_TAB_PATH,
          STUDY_DETAILS_PAGE_DATA_TAB_PATH,
          STUDY_DETAILS_PAGE_DATASETS_TAB_PATH,
        ],
      }),
      ...legacyDetailsPageRoutes({
        basePath: 'Explore/Datasets/DetailsPage',
        file: 'pages/LegacyDatasetRedirect.tsx',
        idPrefix: 'legacy-dataset',
      }),
      ...legacyDetailsPageRoutes({
        basePath: 'Explore/Models/DetailsPage',
        file: 'pages/LegacyModelRedirect.tsx',
        idPrefix: 'legacy-model',
      }),
      ...legacyDetailsPageRoutes({
        basePath: 'Explore/Computational Tools/DetailsPage',
        file: 'pages/LegacyToolRedirect.tsx',
        idPrefix: 'legacy-tool',
      }),
      ...legacyDetailsPageRoutes({
        basePath: 'Explore/Projects/DetailsPage',
        file: 'pages/LegacyProjectRedirect.tsx',
        idPrefix: 'legacy-project',
      }),
      ...legacyDetailsPageRoutes({
        basePath: 'Explore/Programs/DetailsPage',
        file: 'pages/LegacyProgramRedirect.tsx',
        idPrefix: 'legacy-program',
      }),
    ]),
  ]),
] satisfies RouteConfig
