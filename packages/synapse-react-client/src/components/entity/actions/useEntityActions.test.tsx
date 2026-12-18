import { APPROVE_USER_ACCESS_DIALOG_TITLE } from '@/components/ApproveUserAccess/ApproveUserAccessDialog'
import { PROVENANCE_EDITOR_TITLE } from '@/components/ProvenanceEditor/ProvenanceEditorDialog'
import { STORAGE_LOCATION_DIALOG_TITLE } from '@/components/StorageLocationEditor/StorageLocationEditorDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import {
  ALL_ENTITY_ACTION_PERMISSIONS,
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_ENTITY_ID,
  MOCK_ENTITY_ACTIONS_ENTITY_NAME,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import { mockFileHandle } from '@/mocks/mock_file_handle'
import { getAddToDownloadListStatsHandlers } from '@/mocks/msw/handlers/addToDownloadListStatsHandlers'
import {
  getChallengeHandler,
  getNoChallengeHandler,
} from '@/mocks/msw/handlers/challengeHandlers'
import {
  getCreateEntityHandler,
  getCreateTableVersionHandlers,
  MOCK_SNAPSHOT_VERSION_NUMBER,
} from '@/mocks/msw/handlers/entityMetadataHandlers'
import { getCsvPreviewHandlers } from '@/mocks/msw/handlers/csvUploadHandlers'
import {
  getCreateColumnModelBatchHandler,
  getTableTransactionHandlers,
} from '@/mocks/msw/handlers/tableQueryHandlers'
import { addColumnModelToForm } from '@/components/TableColumnSchemaEditor/TableColumnSchemaEditorTestUtils'
import type { BasicFileHandleUploadProps } from '@/components/file/upload/BasicFileHandleUpload'
import { getEntityBundleHandler } from '@/mocks/msw/handlers/entityHandlers'
import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import {
  dispatchEntry,
  generateAsyncJobHandlers,
} from '@/mocks/msw/handlers/asyncJobHandlers'
import { getWikiHeaderTreeHandler } from '@/mocks/msw/handlers/wikiHandlers'
import { WIKI_PAGE_ACTION_TEXT } from '@/components/Wiki/WikiPageActions/wikiPageActionStates'
import { getCurrentUserCertifiedValidatedHandler } from '@/mocks/msw/handlers/userProfileHandlers'
import { server } from '@/mocks/msw/server'
import { mockUserBundle } from '@/mocks/user/mock_user_profile'
import { getLocationTracker } from '@/testutils/LocationTracker'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { ENTITY_BUNDLE_V2, ENTITY_ID, USER_BUNDLE } from '@/utils/APIConstants'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { CURRENT_USER_PROFILE_ID } from '@/utils/places/ProfilePlaceToken'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import {
  ENTITY_AREAS,
  EntityArea,
  getSynapsePlacePath,
} from '@/utils/places/SynapsePlaceToken'
import { REPORT_VIOLATION_URL } from '@/utils/SynapseConstants'
import {
  EntityType,
  RestrictableObjectType,
} from '@sage-bionetworks/synapse-client'
import { getAccessRequirementsPath } from '@/utils/places/AccessRequirementPlaceToken'
import {
  ENTITY_VIEW_TYPE_MASK_FILE,
  Entity,
  EntityBundle,
  EXTERNAL_FILE_HANDLE_CONCRETE_TYPE_VALUE,
  ExternalFileHandle,
  RestrictionLevel,
  UserEntityPermissions,
} from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MouseEvent, ReactNode, useState } from 'react'
import { MemoryRouter } from 'react-router'
import { CONFIRM_DELETE_CHALLENGE_TITLE } from './challenge/DeleteChallengeDialog'
import { SELECT_PARTICIPANT_TEAM_TITLE } from './challenge/SelectParticipantTeamDialog'
import { SUBMIT_TO_CHALLENGE_TITLE } from './challenge/SubmitToChallengeDialog'
import { CERTIFICATION_REQUIRED_TITLE } from './CertificationRequiredDialog'
import { ADD_DOCKER_COMMIT_TITLE } from './dialogs/AddDockerCommitDialog'
import { ADD_EXTERNAL_REPO_TITLE } from './dialogs/AddExternalDockerRepoDialog'
import {
  ALLOW_ANONYMOUS_DOWNLOAD_CONFIRM_TITLE,
  getAnonymousDownloadAllowedMessage,
} from './dialogs/ChangeOpenDataDialog'
import { NEW_FOLDER_TITLE } from './dialogs/CreateFolderDialog'
import { getCreateLinkTitle } from './dialogs/CreateLinkDialog'
import {
  CREATE_SNAPSHOT_TITLE,
  CREATE_TABLE_VERSION_CONFIRM_TEXT,
} from './dialogs/CreateTableVersionDialog'
import {
  CONFIRM_DELETE_ENTITY_TITLE,
  DELETE_ENTITY_BUTTON_TEXT,
  getEntityDeletedMessage,
} from './dialogs/DeleteEntityDialog'
import { EDIT_FILE_METADATA_TITLE } from './dialogs/EditFileMetadataDialog'
import { EDIT_PROJECT_METADATA_TITLE } from './dialogs/EditProjectMetadataDialog'
import { getMoveEntityTitle } from './dialogs/MoveEntityDialog'
import { PROJECT_STATISTICS_TITLE } from './dialogs/ProjectStatisticsDialog'
import { DEFINING_SQL_TITLE } from './dialogs/ViewDefiningSqlDialog'
import { EntityActionDialogName } from './EntityActionDialogs'
import { EntityActionHost } from './EntityActionHost'
import { ENTITY_ACTION_GUARDS } from './entityActionGuards'
import { getEntityActionMenuLayout } from './entityActionMenuLayouts'
import { HOST_OWNED_ENTITY_ACTIONS } from './entityActionNames'
import {
  getGridSessionPath,
  getSnapshotPath,
  LOGIN_PATH,
} from './entityActionPaths'
import {
  EntityActionStateName,
  EntityActionStatesFacts,
  getDataFileHandle,
  getDownloadMenuConfiguration,
  getEntityActionStates,
  getEntityActionStatesInput,
  getEntityTypeDisplayName,
  getStaleVersionErrorMessage,
  RENAME_PREFIX,
  SHARING_SETTINGS_SUFFIX,
  UPDATE_DOI_FOR,
} from './entityActionStates'
import EntityPageActionMenu from './EntityPageActionMenu'
import { getFullTextSearchToggledMessage } from './useEntityActionHandlers'
import { getPreflightOutcome } from './useEntityActionPreflight'
import { CREATING_WORKING_COPY_TITLE } from './WorkingCopyProgressDialog'
import {
  EntityActionRequest,
  useEntityActions,
  UseEntityActionsOptions,
  UseEntityActionsResult,
} from './useEntityActions'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)
const mockDisplayToast = vi.mocked(displayToast)

const MOCK_FILE_UPLOAD_BUTTON = 'Simulate CSV upload'
// Uploading a file goes straight to S3, which the mock server can't stand in for
vi.mock('@/components/file/upload/BasicFileHandleUpload', () => ({
  BasicFileHandleUpload: ({
    onFileUploadComplete,
  }: BasicFileHandleUploadProps) => (
    <button
      onClick={() =>
        onFileUploadComplete?.(
          'mock-file-handle-id',
          new File(['name,age'], 'data.csv', { type: 'text/csv' }),
        )
      }
    >
      {MOCK_FILE_UPLOAD_BUTTON}
    </button>
  ),
}))

const TABLE_UPDATE_RESPONSE = {
  concreteType:
    'org.sagebionetworks.repo.model.table.TableUpdateTransactionResponse' as const,
  results: [],
}

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
/** Where the page is before an action navigates */
const START_PATH = '/start'

const host = {
  onEntityUpdated: vi.fn(),
  getWikiPagePath: (wikiPageId?: string) => `/wiki/${wikiPageId ?? ''}`,
} satisfies EntityActionHost

const { getLocation, LocationTracker } = getLocationTracker()

type MockServerOptions = {
  isACTMember?: boolean
  /** Whether the project runs a challenge */
  hasChallenge?: boolean
}

function mockServer(bundle: EntityBundle, options: MockServerOptions = {}) {
  const { isACTMember = false, hasChallenge = false } = options
  server.use(
    getEntityBundleHandler(REPO_ENDPOINT, bundle),
    isACTMember
      ? http.get(`${REPO_ENDPOINT}${USER_BUNDLE}`, () =>
          HttpResponse.json({ ...mockUserBundle, isACTMember: true }),
        )
      : getCurrentUserCertifiedValidatedHandler(REPO_ENDPOINT, true, true),
    hasChallenge
      ? getChallengeHandler(REPO_ENDPOINT)
      : getNoChallengeHandler(REPO_ENDPOINT),
  )
}

/** A wiki with a subpage, whose order can be edited */
function mockWikiWithSubpages() {
  server.use(
    http.get(`${REPO_ENDPOINT}/repo/v1/entity/:id/wikikey`, ({ params }) =>
      HttpResponse.json({
        ownerObjectId: params.id,
        ownerObjectType: 'ENTITY',
        wikiPageId: '1',
      }),
    ),
    getWikiHeaderTreeHandler(REPO_ENDPOINT, [
      { id: '1', title: 'Root' },
      { id: '2', title: 'Methods', parentId: '1' },
    ]),
  )
}

type RenderOptions = {
  /** Renders for an anonymous user */
  isSignedOut?: boolean
}

function renderInRouter(ui: ReactNode, { isSignedOut }: RenderOptions = {}) {
  const { wrapperFn: ContextWrapper, queryClient } =
    createWrapperAndQueryClient(
      isSignedOut ? { isAuthenticated: false } : undefined,
    )
  const result = render(
    <ContextWrapper>
      <MemoryRouter initialEntries={[START_PATH]}>
        {ui}
        <LocationTracker />
      </MemoryRouter>
    </ContextWrapper>,
  )
  return { ...result, queryClient }
}

async function renderEntityActions(
  bundle: EntityBundle,
  options: Partial<UseEntityActionsOptions> = {},
  renderOptions?: RenderOptions,
) {
  const result: { current?: UseEntityActionsResult } = {}
  function Harness() {
    const entityActions = useEntityActions({
      entityId: bundle.entity.id!,
      host,
      ...options,
    })
    result.current = entityActions
    return <>{entityActions.dialogs}</>
  }
  renderInRouter(<Harness />, renderOptions)
  await waitFor(() => expect(result.current!.isLoading).toBe(false))
  return result as { current: UseEntityActionsResult }
}

/** What the hook knows once the mock server has answered, for a signed-in user who isn't in the ACT */
function getFactsForMockBundle(
  bundle: EntityBundle,
  area: EntityArea | undefined,
): EntityActionStatesFacts {
  const isChallengeMenu =
    bundle.entityType === EntityType.project &&
    (area == null || area === 'challenge')
  return {
    bundle,
    area,
    isCurrentVersion: true,
    isLoggedIn: true,
    userBundle: { isACTMember: false },
    isUserBundleError: false,
    challenge: undefined,
    challengeError: isChallengeMenu ? { status: 404 } : undefined,
    restrictionInformation: bundle.restrictionInformation,
    dataFileHandle: getDataFileHandle(bundle),
    downloadListStats: undefined,
    actionsRequired: undefined,
    isGridEnabled: false,
  }
}

function click(onClick: ((e: MouseEvent) => void) | undefined) {
  const preventDefault = vi.fn()
  act(() => onClick!({ preventDefault } as unknown as MouseEvent))
  return preventDefault
}

const MENUS: [EntityType, EntityArea | undefined][] = [
  ...Object.values(EntityType).map(
    entityType => [entityType, undefined] as [EntityType, undefined],
  ),
  ...ENTITY_AREAS.map(
    area => [EntityType.project, area] as [EntityType, EntityArea],
  ),
]

type DialogAction = {
  action: EntityActionDialogName
  entityType: EntityType
  area?: EntityArea
  /** The name of the dialog the action opens */
  title: string
  serverOptions?: MockServerOptions
  permissions?: Partial<UserEntityPermissions>
}

const DIALOG_ACTIONS: DialogAction[] = [
  {
    action: 'VIEW_SHARING_SETTINGS',
    entityType: EntityType.file,
    title: 'File' + SHARING_SETTINGS_SUFFIX,
  },
  {
    action: 'SHARE_THIS_PAGE',
    entityType: EntityType.file,
    title: 'Share this page',
  },
  {
    action: 'CHANGE_ENTITY_NAME',
    entityType: EntityType.table,
    title: RENAME_PREFIX + 'Table',
  },
  {
    action: 'EDIT_PROJECT_METADATA',
    entityType: EntityType.project,
    title: EDIT_PROJECT_METADATA_TITLE,
  },
  {
    action: 'EDIT_FILE_METADATA',
    entityType: EntityType.file,
    title: EDIT_FILE_METADATA_TITLE,
  },
  {
    action: 'CHANGE_STORAGE_LOCATION',
    entityType: EntityType.folder,
    title: STORAGE_LOCATION_DIALOG_TITLE,
  },
  {
    action: 'SUBMIT_TO_CHALLENGE',
    entityType: EntityType.file,
    title: SUBMIT_TO_CHALLENGE_TITLE,
  },
  {
    action: 'MOVE_ENTITY',
    entityType: EntityType.file,
    title: getMoveEntityTitle('File'),
  },
  {
    action: 'DELETE_ENTITY',
    entityType: EntityType.file,
    title: CONFIRM_DELETE_ENTITY_TITLE,
  },
  {
    action: 'CREATE_LINK',
    entityType: EntityType.file,
    title: getCreateLinkTitle('File'),
  },
  {
    action: 'UPLOAD_NEW_FILE',
    entityType: EntityType.file,
    title: 'Upload or Link to File',
  },
  {
    action: 'UPLOAD_FILE',
    entityType: EntityType.folder,
    title: 'Upload or Link to File',
  },
  {
    action: 'CREATE_FOLDER',
    entityType: EntityType.project,
    area: 'files',
    title: NEW_FOLDER_TITLE,
  },
  {
    action: 'EDIT_PROVENANCE',
    entityType: EntityType.file,
    title: PROVENANCE_EDITOR_TITLE,
  },
  {
    action: 'CREATE_OR_UPDATE_DOI',
    entityType: EntityType.file,
    title: 'Create or Update a DOI',
  },
  {
    action: 'ADD_CONDITIONS_FOR_USE',
    entityType: EntityType.file,
    title: 'Conditions for Use',
  },
  {
    action: 'CREATE_CHALLENGE',
    entityType: EntityType.project,
    title: SELECT_PARTICIPANT_TEAM_TITLE,
  },
  {
    action: 'DELETE_CHALLENGE',
    entityType: EntityType.project,
    area: 'challenge',
    title: CONFIRM_DELETE_CHALLENGE_TITLE,
    serverOptions: { hasChallenge: true },
  },
  {
    action: 'EDIT_DEFINING_SQL',
    entityType: EntityType.materializedview,
    title: 'Update SQL',
  },
  {
    action: 'VIEW_DEFINING_SQL',
    entityType: EntityType.materializedview,
    title: DEFINING_SQL_TITLE,
    permissions: { canCertifiedUserEdit: false },
  },
  {
    action: 'UPLOAD_TABLE_DATA',
    entityType: EntityType.table,
    title: 'Upload CSV',
  },
  {
    action: 'CREATE_TABLE_VERSION',
    entityType: EntityType.table,
    title: CREATE_SNAPSHOT_TITLE,
  },
  {
    action: 'UPLOAD_TABLE',
    entityType: EntityType.project,
    area: 'tables',
    title: 'Upload CSV',
  },
  {
    action: 'ADD_TABLE',
    entityType: EntityType.project,
    area: 'tables',
    title: 'Create Table or View',
  },
  {
    action: 'ADD_DATASET',
    entityType: EntityType.project,
    area: 'datasets',
    title: 'Create Dataset',
  },
  {
    action: 'ADD_DATASET_COLLECTION',
    entityType: EntityType.project,
    area: 'datasets',
    title: 'Create Dataset Collection',
  },
  {
    action: 'CREATE_EXTERNAL_DOCKER_REPO',
    entityType: EntityType.project,
    area: 'docker',
    title: ADD_EXTERNAL_REPO_TITLE,
  },
  {
    action: 'ADD_DOCKER_COMMIT',
    entityType: EntityType.dockerrepo,
    title: ADD_DOCKER_COMMIT_TITLE,
  },
  {
    action: 'SHOW_PROJECT_STATS',
    entityType: EntityType.project,
    title: PROJECT_STATISTICS_TITLE,
  },
  {
    action: 'SHOW_ANNOTATIONS',
    entityType: EntityType.file,
    title: `Annotations for ${MOCK_ENTITY_ACTIONS_ENTITY_NAME}`,
  },
  {
    action: 'APPROVE_USER_ACCESS',
    entityType: EntityType.file,
    title: APPROVE_USER_ACCESS_DIALOG_TITLE,
    serverOptions: { isACTMember: true },
  },
  {
    action: 'CHANGE_OPEN_DATA',
    entityType: EntityType.file,
    title: ALLOW_ANONYMOUS_DOWNLOAD_CONFIRM_TITLE,
    serverOptions: { isACTMember: true },
  },
]

/** The actions that only apply to an entity's newest version, on a menu that offers each */
const NEWEST_VERSION_ONLY_ACTIONS = DIALOG_ACTIONS.filter(
  ({ action, entityType }) =>
    getStaleVersionErrorMessage(action, {
      entityType,
      isCurrentVersion: false,
      isLatestVersion: false,
    }) !== undefined,
)

/** A user who could edit the entity only once certified, and isn't */
const UNCERTIFIED_EDITOR_PERMISSIONS: UserEntityPermissions = {
  ...ALL_ENTITY_ACTION_PERMISSIONS,
  canEdit: false,
  isCertifiedUser: false,
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useEntityActions', () => {
  it.each(MENUS)(
    "passes the bundle's facts to the rules for the menu of a %s (area %s)",
    async (entityType, area) => {
      const bundle = getMockEntityActionBundle(entityType)
      mockServer(bundle)
      const result = await renderEntityActions(bundle, { area })

      const input = getEntityActionStatesInput(
        getFactsForMockBundle(bundle, area),
      )!
      const expectedStates = getEntityActionStates(input)
      for (const name of Object.keys(
        expectedStates,
      ) as EntityActionStateName[]) {
        if (!(HOST_OWNED_ENTITY_ACTIONS as readonly string[]).includes(name)) {
          expect(result.current.actionConfiguration[name]).toMatchObject(
            expectedStates[name],
          )
        }
      }
      expect(result.current.layout).toEqual(
        getEntityActionMenuLayout(entityType, area),
      )
      expect(result.current.menuConfiguration.DOWNLOAD).toEqual(
        getDownloadMenuConfiguration(input),
      )
      // The menu never shows SynapseWebClient's dead actions, or host-owned actions the host doesn't supply
      for (const name of [
        'PROJECT_DISPLAY',
        'FOLLOW',
        ...HOST_OWNED_ENTITY_ACTIONS,
      ] as const) {
        expect(result.current.actionConfiguration[name].visible).toBe(false)
      }
    },
  )

  it('names an entity with a DOI as having one', async () => {
    const bundle = getMockEntityActionBundle(EntityType.file, {
      doiAssociation: {
        objectId: MOCK_ENTITY_ACTIONS_ENTITY_ID,
        objectType: 'ENTITY',
      },
    })
    mockServer(bundle)
    const result = await renderEntityActions(bundle)
    expect(result.current.actionConfiguration.CREATE_OR_UPDATE_DOI.text).toBe(
      UPDATE_DOI_FOR + 'File',
    )
  })

  it('names a file view by its view type', async () => {
    const bundle = getMockEntityActionBundle(EntityType.entityview)
    bundle.entity = {
      ...bundle.entity,
      viewTypeMask: ENTITY_VIEW_TYPE_MASK_FILE,
    } as EntityBundle['entity']
    mockServer(bundle)
    const result = await renderEntityActions(bundle)
    expect(result.current.actionConfiguration.VIEW_SHARING_SETTINGS.text).toBe(
      getEntityTypeDisplayName(
        EntityType.entityview,
        ENTITY_VIEW_TYPE_MASK_FILE,
      ) + SHARING_SETTINGS_SUFFIX,
    )
  })

  it('opens a file linked to an external URL', async () => {
    const externalFileHandle: ExternalFileHandle = {
      ...mockFileHandle,
      concreteType: EXTERNAL_FILE_HANDLE_CONCRETE_TYPE_VALUE,
      externalURL: 'https://example.com/data.csv',
    }
    const bundle = getMockEntityActionBundle(EntityType.file, {
      fileHandles: [externalFileHandle],
    })
    mockServer(bundle)
    const result = await renderEntityActions(bundle)
    expect(result.current.actionConfiguration.OPEN_EXTERNAL_FILE.visible).toBe(
      true,
    )
  })

  it('disables downloading a file with an unmet access requirement', async () => {
    const bundle = getMockEntityActionBundle(EntityType.file, {
      restrictionInformation: {
        objectId: 8189001,
        restrictionDetails: [],
        restrictionLevel: RestrictionLevel.CONTROLLED_BY_ACT,
        hasUnmetAccessRequirement: true,
      },
    })
    mockServer(bundle)
    const result = await renderEntityActions(bundle)
    expect(result.current.actionConfiguration.DOWNLOAD_FILE.disabled).toBe(true)
  })

  it('offers wiki page actions only where SynapseWebClient did', async () => {
    const project = getMockEntityActionBundle(EntityType.project)
    mockServer(project)
    const wikiMenu = await renderEntityActions(project, { area: 'wiki' })
    expect(wikiMenu.current.actionConfiguration.EDIT_WIKI_PAGE.visible).toBe(
      true,
    )

    const filesMenu = await renderEntityActions(project, { area: 'files' })
    expect(filesMenu.current.actionConfiguration.EDIT_WIKI_PAGE.visible).toBe(
      false,
    )
    expect(filesMenu.current.actionConfiguration.VIEW_WIKI_SOURCE.visible).toBe(
      false,
    )

    const folder = getMockEntityActionBundle(EntityType.folder)
    mockServer(folder)
    const folderMenu = await renderEntityActions(folder)
    expect(folderMenu.current.actionConfiguration.EDIT_WIKI_PAGE.visible).toBe(
      true,
    )

    const link = getMockEntityActionBundle(EntityType.link)
    mockServer(link)
    const linkMenu = await renderEntityActions(link)
    expect(linkMenu.current.actionConfiguration.EDIT_WIKI_PAGE.visible).toBe(
      false,
    )
  })

  it('sends an anonymous user who chooses Edit Wiki to log in', async () => {
    const folder = getMockEntityActionBundle(EntityType.folder)
    mockServer(folder)
    const result = await renderEntityActions(folder, {}, { isSignedOut: true })

    click(result.current.actionConfiguration.EDIT_WIKI_PAGE.onClick)

    await waitFor(() => expect(getLocation().pathname).toBe(LOGIN_PATH))
  })

  it("shows the ACT's actions to ACT members", async () => {
    const bundle = getMockEntityActionBundle(EntityType.file)
    mockServer(bundle, { isACTMember: true })
    const result = await renderEntityActions(bundle)
    const { actionConfiguration } = result.current
    expect(actionConfiguration.APPROVE_USER_ACCESS.visible).toBe(true)
    expect(actionConfiguration.CHANGE_OPEN_DATA.visible).toBe(true)
    expect(actionConfiguration.MANAGE_ACCESS_REQUIREMENTS.visible).toBe(true)
    // The ACT adds access requirements directly instead
    expect(actionConfiguration.ADD_CONDITIONS_FOR_USE.visible).toBe(false)
  })

  it('offers to delete the challenge of a project running one', async () => {
    const bundle = getMockEntityActionBundle(EntityType.project)
    mockServer(bundle, { hasChallenge: true })
    const result = await renderEntityActions(bundle, { area: 'challenge' })
    expect(result.current.actionConfiguration.DELETE_CHALLENGE.visible).toBe(
      true,
    )
    expect(result.current.actionConfiguration.CREATE_CHALLENGE.visible).toBe(
      false,
    )
  })

  it('opens no dialog for Delete Challenge on a project without a challenge', async () => {
    const bundle = getMockEntityActionBundle(EntityType.project)
    mockServer(bundle)
    const result = await renderEntityActions(bundle, { area: 'challenge' })

    click(result.current.actionConfiguration.DELETE_CHALLENGE.onClick)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('disables adding a folder without accessible files to the Download List', async () => {
    const bundle = getMockEntityActionBundle(EntityType.folder, {
      hasChildren: true,
    })
    mockServer(bundle)
    server.use(...getAddToDownloadListStatsHandlers(REPO_ENDPOINT, 0))
    const result = await renderEntityActions(bundle)
    expect(result.current.actionConfiguration.ADD_TO_DOWNLOAD_CART).toEqual(
      expect.objectContaining({ visible: true, disabled: true }),
    )
  })

  describe('Working Copy of a record set', () => {
    beforeEach(() => {
      server.use(
        getFeatureFlagsOverride({
          portalOrigin: getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT),
          overrides: { [FeatureFlagEnum.SYNAPSE_GRID]: true },
        }),
      )
    })

    async function renderRecordSetActions() {
      const bundle = getMockEntityActionBundle(EntityType.recordset)
      mockServer(bundle)
      const result = await renderEntityActions(bundle)
      await waitFor(() =>
        expect(result.current.actionConfiguration.CREATE_NEW_GRID.visible).toBe(
          true,
        ),
      )
      return result
    }

    it('creates a grid session while showing progress, then opens it', async () => {
      const sessionId = 'grid-session-1'
      const { promise: jobStarted, resolve: startJob } =
        Promise.withResolvers<void>()
      server.use(
        // Holds the job's start until the progress dialog is checked, then lets the job handlers answer
        http.post(
          `${REPO_ENDPOINT}/repo/v1/grid/session/async/start`,
          async () => {
            await jobStarted
          },
        ),
        ...generateAsyncJobHandlers(
          dispatchEntry(
            'org.sagebionetworks.repo.model.grid.CreateGridRequest',
            () => ({
              concreteType:
                'org.sagebionetworks.repo.model.grid.CreateGridResponse',
              gridSession: { sessionId },
            }),
          ),
          {
            asyncTypeServicePaths: {
              requestPath: '/repo/v1/grid/session/async/start',
              responsePath: token => `/repo/v1/grid/session/async/get/${token}`,
            },
            backendOrigin: REPO_ENDPOINT,
          },
        ),
      )
      const result = await renderRecordSetActions()

      click(result.current.actionConfiguration.CREATE_NEW_GRID.onClick)

      expect(
        await screen.findByRole('dialog', {
          name: CREATING_WORKING_COPY_TITLE,
        }),
      ).toBeInTheDocument()
      startJob()

      await waitFor(() =>
        expect(`${getLocation().pathname}${getLocation().search}`).toBe(
          getGridSessionPath(sessionId),
        ),
      )
    })

    it('says why the working copy could not be created', async () => {
      server.use(
        http.post(`${REPO_ENDPOINT}/repo/v1/grid/session/async/start`, () =>
          HttpResponse.json(
            { reason: 'Grid sessions are unavailable.' },
            { status: 403 },
          ),
        ),
      )
      const result = await renderRecordSetActions()

      click(result.current.actionConfiguration.CREATE_NEW_GRID.onClick)

      await waitFor(() =>
        expect(mockDisplayToast).toHaveBeenCalledWith(
          'Grid sessions are unavailable.',
          'danger',
        ),
      )
      expect(getLocation().pathname).toBe(START_PATH)
    })
  })

  it.each(DIALOG_ACTIONS)(
    '$action on a $entityType (area $area) opens its dialog',
    async ({ action, entityType, area, title, serverOptions, permissions }) => {
      const bundle = getMockEntityActionBundle(entityType, {
        permissions: { ...ALL_ENTITY_ACTION_PERMISSIONS, ...permissions },
      })
      mockServer(bundle, serverOptions)
      const result = await renderEntityActions(bundle, { area })
      const config = result.current.actionConfiguration[action]
      expect(config.visible).toBe(true)

      click(config.onClick)

      expect(
        await screen.findByRole('dialog', { name: title }, { timeout: 5000 }),
      ).toBeInTheDocument()
    },
  )

  describe.each([
    {
      user: 'an anonymous user',
      permissions: ALL_ENTITY_ACTION_PERMISSIONS,
      isSignedOut: true,
    },
    {
      user: 'a user who could edit only once certified',
      permissions: UNCERTIFIED_EDITOR_PERMISSIONS,
      isSignedOut: false,
    },
  ])('for $user', ({ permissions, isSignedOut }) => {
    it.each(DIALOG_ACTIONS)(
      '$action runs only once its preflight check passes',
      async ({ action, entityType, area, title, serverOptions }) => {
        const bundle = getMockEntityActionBundle(entityType, { permissions })
        mockServer(bundle, serverOptions)
        const result = await renderEntityActions(
          bundle,
          { area },
          { isSignedOut },
        )

        const { visible, onClick } = result.current.actionConfiguration[action]
        click(onClick)

        switch (
          getPreflightOutcome(ENTITY_ACTION_GUARDS[action].preflight, {
            permissions,
            isLoggedIn: !isSignedOut,
          })
        ) {
          case 'login':
            await waitFor(() => expect(getLocation().pathname).toBe(LOGIN_PATH))
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
            break
          case 'certify':
            expect(
              await screen.findByRole('dialog', {
                name: CERTIFICATION_REQUIRED_TITLE,
              }),
            ).toBeInTheDocument()
            expect(
              screen.queryByRole('dialog', { name: title }),
            ).not.toBeInTheDocument()
            break
          case 'proceed':
            // An action the user can't edit enough to see (e.g. Delete Challenge without its challenge) can't run
            if (visible) {
              expect(
                await screen.findByRole(
                  'dialog',
                  { name: title },
                  { timeout: 5000 },
                ),
              ).toBeInTheDocument()
            }
            expect(getLocation().pathname).toBe(START_PATH)
            expect(
              screen.queryByRole('dialog', {
                name: CERTIFICATION_REQUIRED_TITLE,
              }),
            ).not.toBeInTheDocument()
            break
        }
      },
    )
  })

  it.each(NEWEST_VERSION_ONLY_ACTIONS)(
    'shows SynapseWebClient’s error instead of $action on an old version',
    async ({ action, entityType, area }) => {
      const mockBundle = getMockEntityActionBundle(entityType)
      const bundle: EntityBundle = {
        ...mockBundle,
        entity: { ...mockBundle.entity, isLatestVersion: false },
      } as EntityBundle
      mockServer(bundle)
      const result = await renderEntityActions(bundle, {
        area,
        isCurrentVersion: false,
      })

      click(result.current.actionConfiguration[action].onClick)

      const error = getStaleVersionErrorMessage(action, {
        entityType,
        isCurrentVersion: false,
        isLatestVersion: false,
      })
      expect(error).toBeDefined()
      expect(mockDisplayToast).toHaveBeenCalledWith(error, 'danger')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    },
  )

  it('deletes an entity once confirmed and goes to where its parent lists it', async () => {
    const bundle = getMockEntityActionBundle(EntityType.file)
    mockServer(bundle)
    const deleteRequest = vi.fn()
    server.use(
      http.get(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
        HttpResponse.json(bundle.entity),
      ),
      http.delete(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, ({ params }) => {
        deleteRequest(params.id)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const result = await renderEntityActions(bundle)

    click(result.current.actionConfiguration.DELETE_ENTITY.onClick)
    await screen.findByRole('dialog', { name: CONFIRM_DELETE_ENTITY_TITLE })
    await userEvent.click(
      screen.getByRole('button', { name: DELETE_ENTITY_BUTTON_TEXT }),
    )

    await waitFor(() =>
      expect(getLocation().pathname).toBe(
        getSynapsePlacePath({
          entityId: MOCK_ENTITY_ACTIONS_PROJECT_ID,
          area: 'files',
        }),
      ),
    )
    expect(deleteRequest).toHaveBeenCalledWith(MOCK_ENTITY_ACTIONS_ENTITY_ID)
    expect(mockDisplayToast).toHaveBeenCalledWith(
      getEntityDeletedMessage('File'),
      'info',
    )
  })

  it('sends a deleted project to the signed-in user’s projects', async () => {
    const bundle = getMockEntityActionBundle(EntityType.project)
    mockServer(bundle)
    server.use(
      http.get(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
        HttpResponse.json(bundle.entity),
      ),
      http.delete(
        `${REPO_ENDPOINT}${ENTITY_ID(':id')}`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    )
    const result = await renderEntityActions(bundle)

    click(result.current.actionConfiguration.DELETE_ENTITY.onClick)
    await userEvent.click(
      await screen.findByRole('button', { name: DELETE_ENTITY_BUTTON_TEXT }),
    )

    await waitFor(() =>
      expect(getLocation().pathname).toBe(
        getPlacePath('Profile', `${CURRENT_USER_PROFILE_ID}/projects`),
      ),
    )
  })

  it('goes to the new snapshot of a table once it is created', async () => {
    const bundle = getMockEntityActionBundle(EntityType.table)
    mockServer(bundle)
    server.use(...getCreateTableVersionHandlers(REPO_ENDPOINT))
    const result = await renderEntityActions(bundle)

    click(result.current.actionConfiguration.CREATE_TABLE_VERSION.onClick)
    await screen.findByRole('dialog', { name: CREATE_SNAPSHOT_TITLE })
    await userEvent.click(
      screen.getByRole('button', { name: CREATE_TABLE_VERSION_CONFIRM_TEXT }),
    )

    await waitFor(() =>
      expect(`${getLocation().pathname}`).toBe(
        getSnapshotPath(
          MOCK_ENTITY_ACTIONS_ENTITY_ID,
          EntityType.table,
          MOCK_SNAPSHOT_VERSION_NUMBER,
        ),
      ),
    )
  })

  it('reports the entity updated when the upload dialog closes', async () => {
    const bundle = getMockEntityActionBundle(EntityType.folder)
    mockServer(bundle)
    const result = await renderEntityActions(bundle)

    click(result.current.actionConfiguration.UPLOAD_FILE.onClick)
    await screen.findByRole('dialog', { name: 'Upload or Link to File' })
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(host.onEntityUpdated).toHaveBeenCalledWith(
      MOCK_ENTITY_ACTIONS_ENTITY_ID,
    )
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  })

  it('closes Upload Data to Table once the rows are added to the table and reports it updated', async () => {
    const bundle = getMockEntityActionBundle(EntityType.table)
    mockServer(bundle)
    const transactionTableIds: string[] = []
    server.use(
      ...getCsvPreviewHandlers(REPO_ENDPOINT),
      // Returning nothing passes the request on to the transaction handlers
      http.post(
        `${REPO_ENDPOINT}/repo/v1/entity/:entityId/table/transaction/async/start`,
        ({ params }) => {
          transactionTableIds.push(params.entityId as string)
        },
      ),
      ...getTableTransactionHandlers(TABLE_UPDATE_RESPONSE, REPO_ENDPOINT),
    )
    const result = await renderEntityActions(bundle)

    click(result.current.actionConfiguration.UPLOAD_TABLE_DATA.onClick)
    await screen.findByRole('dialog', { name: 'Upload CSV' })
    await userEvent.click(
      screen.getByRole('button', { name: MOCK_FILE_UPLOAD_BUTTON }),
    )
    await userEvent.click(
      await screen.findByRole('button', { name: 'Confirm' }),
    )

    await waitFor(() =>
      expect(host.onEntityUpdated).toHaveBeenCalledWith(
        MOCK_ENTITY_ACTIONS_ENTITY_ID,
      ),
    )
    expect(transactionTableIds).toEqual([MOCK_ENTITY_ACTIONS_ENTITY_ID])
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  })

  it('closes Upload Table once the table is created in the project and reports the project updated', async () => {
    const project = getMockEntityActionBundle(EntityType.project)
    mockServer(project)
    const createdEntities: Entity[] = []
    server.use(
      ...getCsvPreviewHandlers(REPO_ENDPOINT),
      getCreateColumnModelBatchHandler(REPO_ENDPOINT),
      getCreateEntityHandler(REPO_ENDPOINT, {
        onRequest: entity => createdEntities.push(entity),
      }),
      ...getTableTransactionHandlers(TABLE_UPDATE_RESPONSE, REPO_ENDPOINT),
    )
    const result = await renderEntityActions(project, { area: 'tables' })

    click(result.current.actionConfiguration.UPLOAD_TABLE.onClick)
    await screen.findByRole('dialog', { name: 'Upload CSV' })
    await userEvent.click(
      screen.getByRole('button', { name: MOCK_FILE_UPLOAD_BUTTON }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Next' }))
    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Table Name' }),
      'My Table',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() =>
      expect(host.onEntityUpdated).toHaveBeenCalledWith(project.entity.id),
    )
    expect(createdEntities).toEqual([
      expect.objectContaining({
        name: 'My Table',
        parentId: project.entity.id,
      }),
    ])
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  })

  it('goes to the new table once Add Table creates it', async () => {
    const project = getMockEntityActionBundle(EntityType.project)
    mockServer(project)
    const newTableId = 'syn100'
    server.use(
      getCreateColumnModelBatchHandler(REPO_ENDPOINT),
      getCreateEntityHandler(REPO_ENDPOINT, { id: newTableId }),
    )
    const result = await renderEntityActions(project, { area: 'tables' })

    click(result.current.actionConfiguration.ADD_TABLE.onClick)
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Table' }),
    )
    await addColumnModelToForm('foo')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Name' }),
      'tableName',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }))

    await waitFor(() =>
      expect(getLocation().pathname).toBe(
        getSynapsePlacePath({ entityId: newTableId }),
      ),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('mints a DOI for the version shown when it is not the latest', async () => {
    const mockBundle = getMockEntityActionBundle(EntityType.file)
    const bundle: EntityBundle = {
      ...mockBundle,
      entity: {
        ...mockBundle.entity,
        isLatestVersion: false,
        versionNumber: 2,
      },
    } as EntityBundle
    mockServer(bundle)
    const requestedVersions: string[] = []
    server.use(
      http.post(
        `${REPO_ENDPOINT}/repo/v1/entity/:id/version/:version/bundle2`,
        ({ params }) => {
          requestedVersions.push(params.version as string)
          return HttpResponse.json(bundle)
        },
      ),
    )
    const result = await renderEntityActions(bundle)

    click(result.current.actionConfiguration.CREATE_OR_UPDATE_DOI.onClick)

    await waitFor(() => expect(requestedVersions).toContain('2'))
  })

  it('changes a file to Open Data once an ACT member confirms', async () => {
    const bundle = getMockEntityActionBundle(EntityType.file)
    mockServer(bundle, { isACTMember: true })
    const dataTypeRequest = vi.fn()
    server.use(
      http.put(
        `${REPO_ENDPOINT}${ENTITY_ID(':id')}/datatype`,
        ({ request }) => {
          dataTypeRequest(new URL(request.url).searchParams.get('type'))
          return HttpResponse.json({})
        },
      ),
    )
    const result = await renderEntityActions(bundle)

    click(result.current.actionConfiguration.CHANGE_OPEN_DATA.onClick)
    await screen.findByRole('dialog', {
      name: ALLOW_ANONYMOUS_DOWNLOAD_CONFIRM_TITLE,
    })
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))

    await waitFor(() =>
      expect(host.onEntityUpdated).toHaveBeenCalledWith(
        MOCK_ENTITY_ACTIONS_ENTITY_ID,
      ),
    )
    expect(dataTypeRequest).toHaveBeenCalledWith('OPEN_DATA')
    expect(mockDisplayToast).toHaveBeenCalledWith(
      getAnonymousDownloadAllowedMessage(
        `File ${MOCK_ENTITY_ACTIONS_ENTITY_NAME} (${MOCK_ENTITY_ACTIONS_ENTITY_ID})`,
      ),
      'success',
    )
  })

  it('toggles full text search of the current table and reports the entity updated', async () => {
    const shownVersion = getMockEntityActionBundle(EntityType.table)
    mockServer(shownVersion)
    const current = { ...shownVersion.entity, name: 'Current table' }
    const updateRequest = vi.fn()
    server.use(
      http.get(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
        HttpResponse.json(current),
      ),
      http.put(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, async ({ request }) => {
        const body = await request.json()
        updateRequest(body)
        return HttpResponse.json(body)
      }),
    )
    const result = await renderEntityActions(shownVersion)
    expect(
      result.current.actionConfiguration.TOGGLE_FULL_TEXT_SEARCH.text,
    ).toBe('Enable Full Text Search')

    click(result.current.actionConfiguration.TOGGLE_FULL_TEXT_SEARCH.onClick)

    await waitFor(() =>
      expect(host.onEntityUpdated).toHaveBeenCalledWith(
        MOCK_ENTITY_ACTIONS_ENTITY_ID,
      ),
    )
    expect(updateRequest).toHaveBeenCalledWith({
      ...current,
      isSearchEnabled: true,
    })
    expect(mockDisplayToast).toHaveBeenCalledWith(
      getFullTextSearchToggledMessage(
        true,
        getEntityTypeDisplayName(EntityType.table),
      ),
      'success',
    )
  })

  it('asks a user who could edit only once certified to become certified first', async () => {
    const bundle = getMockEntityActionBundle(EntityType.table, {
      permissions: UNCERTIFIED_EDITOR_PERMISSIONS,
    })
    mockServer(bundle)
    const result = await renderEntityActions(bundle)

    click(result.current.actionConfiguration.TOGGLE_FULL_TEXT_SEARCH.onClick)

    expect(
      await screen.findByRole('dialog', { name: CERTIFICATION_REQUIRED_TITLE }),
    ).toBeInTheDocument()
  })

  it('links to the access requirements and the violation help desk', async () => {
    const bundle = getMockEntityActionBundle(EntityType.file)
    mockServer(bundle, { isACTMember: true })
    const result = await renderEntityActions(bundle)
    const { MANAGE_ACCESS_REQUIREMENTS, REPORT_VIOLATION } =
      result.current.actionConfiguration
    const openWindow = vi.spyOn(window, 'open').mockReturnValue(null)
    const accessRequirementsPath = getAccessRequirementsPath({
      id: MOCK_ENTITY_ACTIONS_ENTITY_ID,
      type: RestrictableObjectType.ENTITY,
    })

    expect(MANAGE_ACCESS_REQUIREMENTS.href).toBe(accessRequirementsPath)
    click(MANAGE_ACCESS_REQUIREMENTS.onClick)
    await waitFor(() =>
      expect(`${getLocation().pathname}${getLocation().search}`).toBe(
        accessRequirementsPath,
      ),
    )

    expect(REPORT_VIOLATION.href).toBe(REPORT_VIOLATION_URL)
    click(REPORT_VIOLATION.onClick)
    expect(openWindow).toHaveBeenCalledWith(
      REPORT_VIOLATION_URL,
      '_blank',
      'noopener',
    )
  })

  it('lets the host own and override actions', async () => {
    const bundle = getMockEntityActionBundle(EntityType.table)
    mockServer(bundle)
    const showSchema = vi.fn()
    const result = await renderEntityActions(bundle, {
      hostActions: {
        SHOW_TABLE_SCHEMA: {
          visible: true,
          text: 'Hide Schema',
          onClick: showSchema,
        },
        EDIT_TABLE_DATA: { visible: true, text: 'Edit Table' },
      },
    })
    const { SHOW_TABLE_SCHEMA, EDIT_TABLE_DATA } =
      result.current.actionConfiguration

    expect(SHOW_TABLE_SCHEMA).toMatchObject({
      visible: true,
      text: 'Hide Schema',
    })
    click(SHOW_TABLE_SCHEMA.onClick)
    expect(showSchema).toHaveBeenCalled()
    // A host-owned action the host gives nothing to do is hidden
    expect(EDIT_TABLE_DATA.visible).toBe(false)
  })

  it('looks up no wiki for a project area without wiki actions', async () => {
    const project = getMockEntityActionBundle(EntityType.project)
    mockServer(project)
    const wikiRequests: string[] = []
    const recordWikiRequest = ({ request }: { request: Request }) => {
      if (new URL(request.url).pathname.includes('/wiki')) {
        wikiRequests.push(request.url)
      }
    }
    server.events.on('request:start', recordWikiRequest)

    try {
      await renderEntityActions(project, { area: 'files' })
      expect(wikiRequests).toEqual([])
    } finally {
      server.events.removeListener('request:start', recordWikiRequest)
    }
  })
})

describe('EntityPageActionMenu', () => {
  it('shows a placeholder, then the entity’s actions, which open their dialogs', async () => {
    const bundle = getMockEntityActionBundle(EntityType.folder)
    mockServer(bundle)
    const { container } = renderInRouter(
      <EntityPageActionMenu entityId={bundle.entity.id!} host={host} />,
    )
    // The placeholder is a skeleton of a button
    expect(container.querySelector('.MuiSkeleton-root')).toBeInTheDocument()

    await userEvent.click(
      await screen.findByRole('button', { name: NEW_FOLDER_TITLE }),
    )

    expect(
      await screen.findByRole('dialog', { name: NEW_FOLDER_TITLE }),
    ).toBeInTheDocument()
    expect(container.querySelector('.MuiSkeleton-root')).not.toBeInTheDocument()
  })

  it('hides Edit Wiki Page Order unless the host supplies its click', async () => {
    const project = getMockEntityActionBundle(EntityType.project)
    mockServer(project)
    mockWikiWithSubpages()
    renderInRouter(
      <EntityPageActionMenu
        entityId={project.entity.id!}
        area="wiki"
        host={host}
      />,
    )
    await userEvent.click(
      await screen.findByRole('button', { name: 'Tools' }, { timeout: 5000 }),
    )

    expect(
      await screen.findByRole('menuitem', {
        name: WIKI_PAGE_ACTION_TEXT.ADD_WIKI_SUBPAGE,
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', {
        name: WIKI_PAGE_ACTION_TEXT.REORDER_WIKI_SUBPAGES,
      }),
    ).not.toBeInTheDocument()
  })

  it('runs the host’s click for Edit Wiki Page Order', async () => {
    const project = getMockEntityActionBundle(EntityType.project)
    mockServer(project)
    mockWikiWithSubpages()
    const reorderPages = vi.fn()
    renderInRouter(
      <EntityPageActionMenu
        entityId={project.entity.id!}
        area="wiki"
        host={host}
        hostActions={{ REORDER_WIKI_SUBPAGES: { onClick: reorderPages } }}
      />,
    )
    await userEvent.click(
      await screen.findByRole('button', { name: 'Tools' }, { timeout: 5000 }),
    )
    await userEvent.click(
      await screen.findByRole('menuitem', {
        name: WIKI_PAGE_ACTION_TEXT.REORDER_WIKI_SUBPAGES,
      }),
    )

    expect(reorderPages).toHaveBeenCalledTimes(1)
  })

  it('keeps Edit Wiki Page Order hidden when the wiki has one page, though the host supplies its click', async () => {
    const project = getMockEntityActionBundle(EntityType.project)
    mockServer(project)
    mockWikiWithSubpages()
    server.use(
      getWikiHeaderTreeHandler(REPO_ENDPOINT, [{ id: '1', title: 'Root' }]),
    )
    const { queryClient } = renderInRouter(
      <EntityPageActionMenu
        entityId={project.entity.id!}
        area="wiki"
        host={host}
        hostActions={{ REORDER_WIKI_SUBPAGES: { onClick: vi.fn() } }}
      />,
    )
    await userEvent.click(
      await screen.findByRole('button', { name: 'Tools' }, { timeout: 5000 }),
    )

    expect(
      await screen.findByRole('menuitem', {
        name: WIKI_PAGE_ACTION_TEXT.ADD_WIKI_SUBPAGE,
      }),
    ).toBeInTheDocument()
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(
      screen.queryByRole('menuitem', {
        name: WIKI_PAGE_ACTION_TEXT.REORDER_WIKI_SUBPAGES,
      }),
    ).not.toBeInTheDocument()
  })
})

describe('an action the page requests', () => {
  const REQUEST_BUTTON = 'Request the action'

  /** The menu of a page that asks it to run an action when its own button is clicked */
  function RequestingPage({
    bundle,
    name,
    hostActions,
  }: {
    bundle: EntityBundle
    name: EntityActionRequest['name']
    hostActions?: UseEntityActionsOptions['hostActions']
  }) {
    const [actionRequest, setActionRequest] = useState<EntityActionRequest>()
    const [renderCount, setRenderCount] = useState(0)
    return (
      <>
        <button
          onClick={() =>
            setActionRequest(previous => ({
              name,
              id: (previous?.id ?? 0) + 1,
            }))
          }
        >
          {REQUEST_BUTTON}
        </button>
        <button onClick={() => setRenderCount(renderCount + 1)}>
          Render again
        </button>
        <EntityPageActionMenu
          entityId={bundle.entity.id!}
          host={host}
          hostActions={hostActions}
          actionRequest={actionRequest}
        />
      </>
    )
  }

  async function waitForMenu() {
    expect(
      await screen.findByRole('button', { name: 'Tools' }, { timeout: 5000 }),
    ).toBeInTheDocument()
  }

  it('opens the dialog of a menu action', async () => {
    const bundle = getMockEntityActionBundle(EntityType.table)
    mockServer(bundle)
    renderInRouter(
      <RequestingPage bundle={bundle} name="CREATE_TABLE_VERSION" />,
    )
    await waitForMenu()

    await userEvent.click(screen.getByRole('button', { name: REQUEST_BUTTON }))

    expect(
      await screen.findByRole('dialog', { name: CREATE_SNAPSHOT_TITLE }),
    ).toBeInTheDocument()
  })

  it('runs the checks a click would, sending an anonymous user to sign in', async () => {
    const bundle = getMockEntityActionBundle(EntityType.table)
    mockServer(bundle)
    renderInRouter(
      <RequestingPage bundle={bundle} name="CREATE_TABLE_VERSION" />,
      { isSignedOut: true },
    )
    await waitForMenu()

    await userEvent.click(screen.getByRole('button', { name: REQUEST_BUTTON }))

    await waitFor(() => expect(getLocation().pathname).toBe(LOGIN_PATH))
    expect(
      screen.queryByRole('dialog', { name: CREATE_SNAPSHOT_TITLE }),
    ).not.toBeInTheDocument()
  })

  it('runs a host-owned action once for each new request', async () => {
    const bundle = getMockEntityActionBundle(EntityType.table)
    mockServer(bundle)
    const toggleSchema = vi.fn()
    renderInRouter(
      <RequestingPage
        bundle={bundle}
        name="SHOW_TABLE_SCHEMA"
        hostActions={{ SHOW_TABLE_SCHEMA: { onClick: toggleSchema } }}
      />,
    )
    await waitForMenu()

    await userEvent.click(screen.getByRole('button', { name: REQUEST_BUTTON }))
    await waitFor(() => expect(toggleSchema).toHaveBeenCalledTimes(1))
    await userEvent.click(screen.getByRole('button', { name: 'Render again' }))
    expect(toggleSchema).toHaveBeenCalledTimes(1)

    await userEvent.click(screen.getByRole('button', { name: REQUEST_BUTTON }))
    await waitFor(() => expect(toggleSchema).toHaveBeenCalledTimes(2))
  })

  it('does not run an action the menu hides', async () => {
    const bundle = getMockEntityActionBundle(EntityType.table)
    mockServer(bundle)
    const toggleScope = vi.fn()
    renderInRouter(
      <RequestingPage
        bundle={bundle}
        name="SHOW_VIEW_SCOPE"
        hostActions={{ SHOW_VIEW_SCOPE: { onClick: toggleScope } }}
      />,
    )
    await waitForMenu()

    await userEvent.click(screen.getByRole('button', { name: REQUEST_BUTTON }))
    await userEvent.click(screen.getByRole('button', { name: 'Render again' }))

    expect(toggleScope).not.toHaveBeenCalled()
  })

  it('runs an action requested while the menu loads once it has loaded', async () => {
    const bundle = getMockEntityActionBundle(EntityType.table)
    mockServer(bundle)
    const bundleRequested = Promise.withResolvers<void>()
    const bundleReleased = Promise.withResolvers<void>()
    // Registered after mockServer's bundle handler, so it answers first; the menu loads until it answers
    server.use(
      http.post(
        `${REPO_ENDPOINT}${ENTITY_BUNDLE_V2(':entityId')}`,
        async () => {
          bundleRequested.resolve()
          await bundleReleased.promise
          return HttpResponse.json(bundle)
        },
      ),
    )
    renderInRouter(
      <RequestingPage bundle={bundle} name="CREATE_TABLE_VERSION" />,
    )
    await bundleRequested.promise

    await userEvent.click(screen.getByRole('button', { name: REQUEST_BUTTON }))
    expect(
      screen.queryByRole('dialog', { name: CREATE_SNAPSHOT_TITLE }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Tools' }),
    ).not.toBeInTheDocument()

    bundleReleased.resolve()

    expect(
      await screen.findByRole(
        'dialog',
        { name: CREATE_SNAPSHOT_TITLE },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
  })

  it('does not run an action the menu disables', async () => {
    const bundle = getMockEntityActionBundle(EntityType.table)
    mockServer(bundle)
    const toggleSchema = vi.fn()
    renderInRouter(
      <RequestingPage
        bundle={bundle}
        name="SHOW_TABLE_SCHEMA"
        hostActions={{
          SHOW_TABLE_SCHEMA: { disabled: true, onClick: toggleSchema },
        }}
      />,
    )
    await waitForMenu()

    await userEvent.click(screen.getByRole('button', { name: REQUEST_BUTTON }))
    await userEvent.click(screen.getByRole('button', { name: 'Render again' }))

    expect(toggleSchema).not.toHaveBeenCalled()
  })

  it('navigates to the path of a link action, which has no click of its own', async () => {
    const bundle = getMockEntityActionBundle(EntityType.table)
    mockServer(bundle, { isACTMember: true })
    renderInRouter(
      <RequestingPage bundle={bundle} name="MANAGE_ACCESS_REQUIREMENTS" />,
    )
    await waitForMenu()

    await userEvent.click(screen.getByRole('button', { name: REQUEST_BUTTON }))

    await waitFor(() =>
      expect(getLocation().pathname).toBe(
        getAccessRequirementsPath({
          id: bundle.entity.id!,
          type: RestrictableObjectType.ENTITY,
        }),
      ),
    )
  })
})
