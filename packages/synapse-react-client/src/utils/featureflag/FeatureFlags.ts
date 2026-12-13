import { startCase } from 'lodash-es'

export type FeatureFlags = Record<FeatureFlagEnum, boolean>

export enum FeatureFlagEnum {
  // If enabled, show the new header component that uses the HeaderSearchBox component
  PORTAL_SEARCH_HEADER = 'PORTAL_SEARCH_HEADER',

  // If enabled, show the chatbot entrypoint from the new Synapse Homepage
  HOMEPAGE_CHATBOT = 'HOMEPAGE_CHATBOT',

  // If enabled, account settings will link to a page to manage webhooks
  WEBHOOKS_UI = 'WEBHOOKS_UI',

  // If enabled, show the SynapseChat dialog in portals
  PORTAL_CHAT = 'PORTAL_CHAT',

  // If enabled, show the Curie launcher widget in portals
  CURIE_CHAT_WIDGET = 'CURIE_CHAT_WIDGET',

  // If enabled, shows a "New Task" button on the metadata tasks page
  CURATION_TASK_PAGE_SHOW_NEW_TASK_BUTTON = 'CURATION_TASK_PAGE_SHOW_NEW_TASK_BUTTON',

  // If enabled, show the Models section in the ELITE portal (nav item, Explore tab, and Search tab)
  ELITE_PORTAL_MODELS = 'ELITE_PORTAL_MODELS',

  // If enabled, opens the RDCA-DAP data access request form when requesting access to an Aridhia dataset
  AMPALS_RDCA_DAP_FORM_ENABLED = 'AMPALS_RDCA_DAP_FORM_ENABLED',

  // If enabled, SWC shows options to insert experimental widgets in the wiki editor
  ADD_WIKI_WIDGETS = 'ADD_WIKI_WIDGETS',

  // If enabled, SWC shows a visibility chip (e.g. public/private) on the project title bar
  PROJECT_VISIBILITY_CHIP = 'PROJECT_VISIBILITY_CHIP',

  // If enabled, SWC shows the query builder control on table and view pages
  QUERY_BUILDER_CONTROL = 'QUERY_BUILDER_CONTROL',

  // If enabled, the ADKP and ELITE portals' Cohort Builder pages show the Cohort Builder 2.0 (CohortBuilder component)
  COHORT_BUILDER_V2 = 'COHORT_BUILDER_V2',

  // If enabled, the Curator grid docks Curie in a resizable AI Assistant sidebar instead of the "Open Curie" dialog,
  // and every SynapseChat uses the refreshed design for its suggested prompts and composer buttons.
  // Removing the flag removes the grid's dialog path and the chats' original design.
  GRID_AGENT_SIDEBAR = 'GRID_AGENT_SIDEBAR',

  // If enabled, do not send client error-boundary logs to the Portal log endpoint
  DISABLE_ERROR_BOUNDARY_LOGGING = 'DISABLE_ERROR_BOUNDARY_LOGGING',

  // If enabled, the Data Access Management dashboard shows ACT members the Task Executors registry with each
  // executor's exchange policy, every task's runs, and a link to the RAPID intake's governance gates; a run's
  // page shows its events and lets ACT cancel it; a managed or JSON schema access requirement can name its
  // delegated OAuth clients; and the create-task flow offers Upload Data tasks. Remove once the executor
  // endpoints are in a Synapse release.
  CURATION_TASK_EXECUTORS = 'CURATION_TASK_EXECUTORS',

  // Reserved for unit tests. Not configured in Stack Builder; do not use in production code.
  TEST_ONLY = 'TEST_ONLY',
  TEST_ONLY_2 = 'TEST_ONLY_2',
  TEST_ONLY_ACT_MEMBERS = 'TEST_ONLY_ACT_MEMBERS',
}

/** `TEST` is only used by unit tests; no app's menu lists it */
export type ExperimentalFeatureScope =
  | 'SYNAPSE'
  | 'PORTALS'
  | 'ACCOUNTS'
  | 'AMP_ALS'
  | 'TEST'

type FeatureFlagConfig = {
  /** Apps whose experimental features menu may list this flag */
  scopes: ExperimentalFeatureScope[]
  /** Overrides the name derived from the feature flag key */
  displayName?: string
  /** Whether this feature is only available to ACT members */
  actMembersOnly?: boolean
}

export const FEATURE_FLAG_CONFIG: Record<FeatureFlagEnum, FeatureFlagConfig> = {
  [FeatureFlagEnum.PORTAL_SEARCH_HEADER]: { scopes: [] },
  [FeatureFlagEnum.HOMEPAGE_CHATBOT]: { scopes: [] },
  [FeatureFlagEnum.WEBHOOKS_UI]: { scopes: ['ACCOUNTS'] },
  [FeatureFlagEnum.PORTAL_CHAT]: { scopes: [] },
  [FeatureFlagEnum.CURIE_CHAT_WIDGET]: { scopes: [] },
  [FeatureFlagEnum.CURATION_TASK_PAGE_SHOW_NEW_TASK_BUTTON]: {
    scopes: ['SYNAPSE'],
    displayName: 'Create New Curation Tasks',
  },
  [FeatureFlagEnum.ELITE_PORTAL_MODELS]: { scopes: [] },
  [FeatureFlagEnum.AMPALS_RDCA_DAP_FORM_ENABLED]: {
    scopes: ['AMP_ALS'],
    displayName: 'Data Access Requests to RDCA-DAP',
  },
  [FeatureFlagEnum.ADD_WIKI_WIDGETS]: {
    scopes: ['SYNAPSE'],
    displayName: 'Experimental Wiki Widgets',
  },
  [FeatureFlagEnum.PROJECT_VISIBILITY_CHIP]: {
    scopes: ['SYNAPSE'],
    displayName: 'Display Project Visibility',
  },
  [FeatureFlagEnum.QUERY_BUILDER_CONTROL]: {
    scopes: ['SYNAPSE'],
    displayName: 'Query Builder for Tables and Views',
  },
  [FeatureFlagEnum.COHORT_BUILDER_V2]: { scopes: [] },
  [FeatureFlagEnum.GRID_AGENT_SIDEBAR]: {
    scopes: ['SYNAPSE'],
    displayName: 'Curator AI Assistant Sidebar',
  },
  [FeatureFlagEnum.DISABLE_ERROR_BOUNDARY_LOGGING]: { scopes: [] },
  [FeatureFlagEnum.CURATION_TASK_EXECUTORS]: {
    scopes: ['SYNAPSE'],
    displayName: 'Task Executors and Upload Tasks',
  },
  [FeatureFlagEnum.TEST_ONLY]: { scopes: [] },
  [FeatureFlagEnum.TEST_ONLY_2]: { scopes: ['TEST'] },
  [FeatureFlagEnum.TEST_ONLY_ACT_MEMBERS]: {
    scopes: ['TEST'],
    actMembersOnly: true,
  },
}

/** Every flag a menu can show, except those reserved for unit tests */
export const NON_TEST_FEATURE_FLAGS = Object.values(FeatureFlagEnum).filter(
  flag =>
    !flag.startsWith('TEST_ONLY') &&
    FEATURE_FLAG_CONFIG[flag].scopes.length > 0,
)

export function getFeatureFlagDisplayName(flag: FeatureFlagEnum): string {
  return FEATURE_FLAG_CONFIG[flag]?.displayName ?? startCase(flag.toLowerCase())
}
