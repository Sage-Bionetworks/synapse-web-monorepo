import * as EntityPageActionMenuModule from '@/components/entity/actions/EntityPageActionMenu'
import * as EntityVersionHistoryModule from '@/components/entity/page/versions/EntityVersionHistory'
import * as EntityCitationModule from '@/components/EntityCitation/EntityCitation'
import * as EntitySidebarModule from '@/components/EntitySidebar/EntitySidebar'
import * as EntityTreeTableModule from '@/components/EntityTreeTable/EntityTreeTable'
import * as DiscussionThreadModule from '@/components/Forum/DiscussionThread'
import { SYNAPSE_FORUM_PROJECT_ID } from '@/utils/places/DiscussionPlaceToken'
import {
  HIDE_DELETED_THREADS_TEXT,
  SHOW_DELETED_THREADS_TEXT,
} from './areas/DiscussionArea'
import * as ForumTableModule from '@/components/Forum/ForumTable'
import {
  NOT_FOUND_TITLE,
  ACCESS_DENIED_TITLE,
} from '@/components/error/ErrorPage'
import * as ProjectInfoModule from '@/components/ProjectInfo/ProjectInfo'
import * as ProjectVisibilityChipModule from '@/components/ProjectVisibilityChip/ProjectVisibilityChip'
import { PROVENANCE_EDITOR_TITLE } from '@/components/ProvenanceEditor/ProvenanceEditorDialog'
import * as ProvenanceGraphModule from '@/components/ProvenanceGraph/ProvenanceGraph'
import { EDIT_PROVENANCE_TEXT } from '@/components/ProvenanceGraph/ProvenanceGraph'
import * as QueryWrapperPlotNavModule from '@/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import { QueryWrapperPlotNavProps } from '@/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import * as SearchQueryWrapperPlotNavModule from '@/components/SearchQueryWrapperPlotNav/SearchQueryWrapperPlotNav'
import * as UserOrTeamBadgeModule from '@/components/UserOrTeamBadge/UserOrTeamBadge'
import * as WikiPageModule from '@/components/Wiki/WikiPage/WikiPage'
import {
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import { mockDockerCommits } from '@/mocks/docker/mockDockerCommits'
import { getActivityHandlers } from '@/mocks/msw/handlers/activityHandlers'
import {
  getChallengeHandler,
  getNoChallengeHandler,
} from '@/mocks/msw/handlers/challengeHandlers'
import { getDockerTagsHandler } from '@/mocks/msw/handlers/dockerHandlers'
import {
  getEntityByIdHandlers,
  MockEntityById,
} from '@/mocks/msw/handlers/entityBundleByIdHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_CHALLENGE_PARTICIPANT_TEAM_ID } from '@/mocks/team/mockTeam'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { convertToConcreteEntityType } from '@/utils/functions/EntityTypeUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { parsePlaceUrl } from '@/utils/places/PlaceUrl'
import { parseSynapsePlaceToken } from '@/utils/places/SynapsePlaceToken'
import { DiscussionFilter, EntityType } from '@sage-bionetworks/synapse-client'
import {
  Entity,
  EntityBundle,
  Query,
  VersionInfo,
} from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  createMemoryRouter,
  DataRouter,
  RouterProvider,
  useLocation,
} from 'react-router'
import { BACK_TO_CHALLENGE_TEXT } from './areas/ChallengeArea'
import {
  CHALLENGE_NAME_LABEL,
  CHALLENGE_PANEL_TITLE,
  EDIT_TEAM_TEXT,
} from './areas/ChallengePanel'
import {
  DOCKER_PULL_COMMAND_TITLE,
  getDockerPullCommand,
  TAGS_TITLE,
} from './areas/docker/DockerRepoContent'
import { PROVENANCE_TITLE } from './areas/EntityProvenance'
import {
  encodeTableQueryHash,
  getDefaultTableQuery,
} from './areas/tables/tableQueryHash'
import EntityPage from './EntityPage'
import { getProjectListTypes } from './entityPageAreas'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const REPO = `${REPO_ORIGIN}/repo/v1`

const PROJECT_ID = MOCK_ENTITY_ACTIONS_PROJECT_ID
const FOLDER_ID = 'syn8190001'
const FILE_ID = 'syn8190002'
const LINK_ID = 'syn8190003'
const FORBIDDEN_ID = 'syn8190004'
const TABLE_ID = 'syn8190005'
const SEARCH_INDEX_ID = 'syn8190006'
const DOCKER_ID = 'syn8190007'
const OTHER_PROJECT_ID = 'syn8190008'
/** The child each mocked tree opens */
const TREE_CHILD_ID = 'syn8190009'
const DATASET_ID = 'syn8190010'
const FORUM_ID = '8190'
const PROJECT_NAME = 'My project'
/** Short enough that its breadcrumb isn't truncated */
const REPOSITORY_NAME = 'docker.synapse.org/syn8190007/qc'

const projectBundle = getMockEntityActionBundle(EntityType.project, {
  entity: {
    ...getMockEntityActionBundle(EntityType.project).entity,
    name: PROJECT_NAME,
  } as Entity,
})

const otherProjectBundle: EntityBundle = {
  ...projectBundle,
  entity: {
    ...projectBundle.entity,
    id: OTHER_PROJECT_ID,
    name: 'Other project',
  } as Entity,
  path: {
    path: [
      projectBundle.path.path[0],
      {
        ...projectBundle.path.path[1],
        id: OTHER_PROJECT_ID,
        name: 'Other project',
      },
    ],
  },
}

function childBundle(
  entityType: EntityType,
  id: string,
  name: string,
  entity: Partial<Entity> = {},
  bundle: Partial<EntityBundle> = {},
): EntityBundle {
  const base = getMockEntityActionBundle(entityType)
  const concreteType = convertToConcreteEntityType(entityType)
  return {
    ...base,
    ...bundle,
    entity: { ...base.entity, id, name, ...entity } as Entity,
    path: {
      path: [
        ...projectBundle.path.path,
        { id, name, type: concreteType } as EntityBundle['path']['path'][0],
      ],
    },
  }
}

const folderBundle = childBundle(EntityType.folder, FOLDER_ID, 'My folder')
const fileBundle = childBundle(EntityType.file, FILE_ID, 'data.csv', {
  versionNumber: 2,
} as Partial<Entity>)
const fileVersion1Bundle = childBundle(EntityType.file, FILE_ID, 'data.csv', {
  versionNumber: 1,
  isLatestVersion: false,
} as Partial<Entity>)
const linkBundle = childBundle(EntityType.link, LINK_ID, 'A link', {
  linksTo: { targetId: FOLDER_ID },
} as Partial<Entity>)
const TABLE_WITH_COLUMNS: Partial<EntityBundle> = {
  tableBundle: {
    columnModels: [{ id: '1', name: 'sample', columnType: 'STRING' }],
    maxRowsPerPage: 25,
  },
}
const tableBundle = childBundle(
  EntityType.table,
  TABLE_ID,
  'Samples',
  { versionNumber: 3 } as Partial<Entity>,
  TABLE_WITH_COLUMNS,
)
const tableVersion2Bundle = childBundle(
  EntityType.table,
  TABLE_ID,
  'Samples',
  { versionNumber: 2, isLatestVersion: false } as Partial<Entity>,
  TABLE_WITH_COLUMNS,
)
const searchIndexBundle = childBundle(
  EntityType.searchindex,
  SEARCH_INDEX_ID,
  'Search',
)
const dockerBundle = childBundle(
  EntityType.dockerrepo,
  DOCKER_ID,
  'analysis',
  { repositoryName: REPOSITORY_NAME } as Partial<Entity>,
  { rootWikiId: '5' },
)
const datasetDraftBundle = childBundle(
  EntityType.dataset,
  DATASET_ID,
  'Cohort',
  {
    versionNumber: 4,
    isLatestVersion: true,
    items: [{ entityId: FILE_ID, versionNumber: 2 }],
  } as Partial<Entity>,
  TABLE_WITH_COLUMNS,
)
const datasetVersion3Bundle = childBundle(
  EntityType.dataset,
  DATASET_ID,
  'Cohort',
  {
    versionNumber: 3,
    isLatestVersion: false,
    items: [{ entityId: FILE_ID, versionNumber: 2 }],
  } as Partial<Entity>,
  TABLE_WITH_COLUMNS,
)

function mockBackend(
  options: {
    canEditProject?: boolean
    hasRootWiki?: boolean
    canModerate?: boolean
  } = {},
) {
  const {
    canEditProject = true,
    hasRootWiki = true,
    canModerate = true,
  } = options
  const entities: Record<string, MockEntityById> = {
    [PROJECT_ID]: {
      bundle: {
        ...projectBundle,
        permissions: {
          ...projectBundle.permissions,
          canEdit: canEditProject,
          canModerate,
        },
      },
    },
    [OTHER_PROJECT_ID]: { bundle: otherProjectBundle },
    [SYNAPSE_FORUM_PROJECT_ID]: {
      bundle: {
        ...otherProjectBundle,
        entity: {
          ...otherProjectBundle.entity,
          id: SYNAPSE_FORUM_PROJECT_ID,
        } as Entity,
        path: {
          path: [
            otherProjectBundle.path.path[0],
            {
              ...otherProjectBundle.path.path[1],
              id: SYNAPSE_FORUM_PROJECT_ID,
            },
          ],
        },
      },
    },
    [FOLDER_ID]: { bundle: folderBundle },
    [FILE_ID]: {
      bundle: fileBundle,
      versionBundles: { 1: fileVersion1Bundle },
    },
    [LINK_ID]: { bundle: linkBundle },
    [TABLE_ID]: {
      bundle: tableBundle,
      versionBundles: { 2: tableVersion2Bundle },
    },
    [SEARCH_INDEX_ID]: { bundle: searchIndexBundle },
    [DOCKER_ID]: { bundle: dockerBundle },
    [DATASET_ID]: {
      bundle: datasetDraftBundle,
      versionBundles: { 3: datasetVersion3Bundle },
      versions: [
        {
          id: DATASET_ID,
          versionNumber: 3,
          versionLabel: '3',
          modifiedBy: '1',
          modifiedOn: '2026-01-01T00:00:00.000Z',
          contentSize: '0',
          contentMd5: '',
        } as VersionInfo,
      ],
    },
  }
  const forbidden = () =>
    HttpResponse.json({ reason: 'Forbidden' }, { status: 403 })
  server.use(
    http.post(`${REPO}/entity/${FORBIDDEN_ID}/bundle2`, forbidden),
    ...getEntityByIdHandlers(REPO_ORIGIN, entities),
    getNoChallengeHandler(REPO_ORIGIN),
    http.get(`${REPO}/entity/:id/evaluation`, () =>
      HttpResponse.json({ totalNumberOfResults: 0, results: [] }),
    ),
    http.post(`${REPO}/curation/task/list`, () =>
      HttpResponse.json({ page: [] }),
    ),
    http.post(`${REPO}/entity/children`, () => HttpResponse.json({ page: [] })),
    http.get(`${REPO}/entity/:id/wikikey`, ({ params }) =>
      hasRootWiki
        ? HttpResponse.json({ ownerObjectId: params.id, wikiPageId: '1' })
        : HttpResponse.json({ reason: 'Not found' }, { status: 404 }),
    ),
    http.get(`${REPO}/project/:id/forum`, ({ params }) =>
      HttpResponse.json({ id: FORUM_ID, projectId: params.id }),
    ),
  )
}

/** A response the test holds until it calls `release` */
function holdResponse() {
  const { promise: released, resolve: release } = Promise.withResolvers<void>()
  return { released, release }
}

// The Files tab's preview, upload dialog and discussion have their own tests
vi.mock('@/components/FilePreview/FileEntityPreview', () => ({
  default: () => <p>File preview</p>,
}))
vi.mock('@/components/EntityUpload/EntityUploadModal', () => ({
  EntityUploadModal: () => null,
}))
const mockForumTable: typeof ForumTableModule.ForumTable = props =>
  'forumId' in props ? (
    <button onClick={() => props.onClickLink('9')}>
      {`Threads of forum ${props.forumId} (${props.filter})`}
    </button>
  ) : (
    <p>Threads about the file</p>
  )
vi.spyOn(ForumTableModule, 'default').mockImplementation(mockForumTable)
vi.spyOn(ForumTableModule, 'ForumTable').mockImplementation(mockForumTable)

// Renders the host actions the tab supplies, so tests can run them
vi.spyOn(EntityPageActionMenuModule, 'default').mockImplementation(props => (
  <div>
    <button>{`Menu of ${props.entityId} ${props.area ?? ''}`}</button>
    {Object.entries(props.hostActions ?? {})
      .filter(([, action]) => action.visible)
      .map(([name, action]) => (
        <button key={name} onClick={() => action.onClick?.()}>
          {action.text}
        </button>
      ))}
  </div>
))
vi.spyOn(EntityCitationModule, 'default').mockImplementation(() => <div />)
vi.spyOn(ProjectInfoModule, 'default').mockImplementation(() => <div />)
vi.spyOn(ProjectVisibilityChipModule, 'default').mockImplementation(() => (
  <span />
))
vi.spyOn(EntitySidebarModule, 'default').mockImplementation(() => (
  <aside aria-label="Entity sidebar" />
))
vi.spyOn(EntityVersionHistoryModule, 'default').mockImplementation(() => (
  <div />
))
vi.spyOn(EntityTreeTableModule, 'default').mockImplementation(props => (
  <div>
    <p>{`Contents of ${props.rootId}`}</p>
    <button onClick={() => props.onEntityIdClicked?.(TREE_CHILD_ID)}>
      {`Open a child of ${props.rootId}`}
    </button>
  </div>
))
vi.spyOn(ProvenanceGraphModule, 'default').mockImplementation(props => (
  <div>
    <p>Provenance graph</p>
    {props.onEditProvenanceClicked && (
      <button onClick={props.onEditProvenanceClicked}>
        {EDIT_PROVENANCE_TEXT}
      </button>
    )}
  </div>
))
let queryProps: QueryWrapperPlotNavProps
vi.spyOn(QueryWrapperPlotNavModule, 'default').mockImplementation(props => {
  queryProps = props
  return <p>{`Query ${props.query?.sql}`}</p>
})
vi.spyOn(SearchQueryWrapperPlotNavModule, 'default').mockImplementation(
  props => <p>{`Search of ${props.searchIndexId}`}</p>,
)
vi.spyOn(UserOrTeamBadgeModule, 'default').mockImplementation(props => (
  <span>{`Team ${props.principalId}`}</span>
))
vi.spyOn(WikiPageModule, 'default').mockImplementation(props => (
  <p>{`Wiki page ${props.wikiPage.wikiPageId ?? 'root'}`}</p>
))
const mockDiscussionThread: typeof DiscussionThreadModule.DiscussionThread =
  props => (
    <div>
      <p>
        {`Thread ${props.threadId}`}
        {props.replyId && ` reply ${props.replyId}`}
      </p>
      {props.onShowAllReplies && (
        <button onClick={props.onShowAllReplies}>
          {DiscussionThreadModule.SHOW_ALL_REPLIES_TEXT}
        </button>
      )}
    </div>
  )
vi.spyOn(DiscussionThreadModule, 'default').mockImplementation(
  mockDiscussionThread,
)
vi.spyOn(DiscussionThreadModule, 'DiscussionThread').mockImplementation(
  mockDiscussionThread,
)
const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

const METADATA_CONTENT = 'Tasks of the project'
const renderMetadataArea = vi.fn(() => <p>{METADATA_CONTENT}</p>)

function SynapsePlaceRoute() {
  const { pathname } = useLocation()
  const placeUrl = parsePlaceUrl(pathname)!
  if (placeUrl.prefix !== 'Synapse') {
    return null
  }
  const place = parseSynapsePlaceToken(placeUrl.token)
  return <EntityPage place={place} renderMetadataArea={renderMetadataArea} />
}

function renderPage(path: string) {
  const router = createMemoryRouter(
    [{ path: '*', element: <SynapsePlaceRoute /> }],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return router
}

async function waitForPath(router: DataRouter, path: string) {
  await waitFor(() => expect(router.state.location.pathname).toBe(path))
}

describe('EntityPage', () => {
  it('opens a project on its default tab, replacing its URL, under the project header', async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${PROJECT_ID}`)

    await waitForPath(router, `/Synapse:${PROJECT_ID}/wiki/`)
    expect(router.state.historyAction).toBe('REPLACE')
    expect(
      await screen.findByRole('heading', { level: 3, name: PROJECT_NAME }),
    ).toBeVisible()
    const tabs = screen.getByRole('tablist', { name: 'Project tabs' })
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map(tab => tab.textContent),
    ).toEqual(['Wiki', 'Files', 'Datasets', 'Tables', 'Discussion', 'Docker'])
    expect(screen.getByRole('tab', { name: 'Wiki' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(await screen.findByText('Wiki page root')).toBeVisible()
    expect(
      screen.getByRole('button', { name: `Menu of ${PROJECT_ID} wiki` }),
    ).toBeVisible()
    await waitFor(() =>
      expect(document.title).toBe(`${PROJECT_NAME} - ${PROJECT_ID} - Wiki`),
    )
  })

  it("opens an editor's project on the wiki without waiting for the challenge check", async () => {
    mockBackend()
    const challenge = holdResponse()
    server.use(
      http.get(`${REPO}/entity/:id/challenge`, async () => {
        await challenge.released
        return HttpResponse.json({ reason: 'No challenge' }, { status: 404 })
      }),
    )
    const router = renderPage(`/Synapse:${PROJECT_ID}`)

    try {
      await waitForPath(router, `/Synapse:${PROJECT_ID}/wiki/`)
      expect(await screen.findByText('Wiki page root')).toBeVisible()
    } finally {
      challenge.release()
    }
  })

  it('pushes the tab a user chooses and returns to where each tab was left', async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${PROJECT_ID}/wiki/42`)
    expect(await screen.findByText('Wiki page 42')).toBeVisible()

    await userEvent.click(screen.getByRole('tab', { name: 'Files' }))

    await waitForPath(router, `/Synapse:${PROJECT_ID}/files/`)
    expect(router.state.historyAction).toBe('PUSH')
    expect(scrollTo).toHaveBeenCalled()
    expect(await screen.findByText(`Contents of ${PROJECT_ID}`)).toBeVisible()
    expect(screen.getByRole('tab', { name: 'Wiki' })).toHaveAttribute(
      'href',
      `/Synapse:${PROJECT_ID}/wiki/42`,
    )
  })

  it('forgets where the tabs of a project were left when another project opens', async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${PROJECT_ID}/wiki/42`)
    expect(await screen.findByText('Wiki page 42')).toBeVisible()
    await userEvent.click(screen.getByRole('tab', { name: 'Files' }))
    await waitForPath(router, `/Synapse:${PROJECT_ID}/files/`)

    await router.navigate(`/Synapse:${OTHER_PROJECT_ID}/files/`)

    expect(
      await screen.findByText(`Contents of ${OTHER_PROJECT_ID}`),
    ).toBeVisible()
    expect(screen.getByRole('tab', { name: 'Wiki' })).toHaveAttribute(
      'href',
      `/Synapse:${OTHER_PROJECT_ID}/wiki/`,
    )
  })

  it('takes the open Files tab back to the project', async () => {
    mockBackend()
    renderPage(`/Synapse:${FOLDER_ID}`)
    expect(
      await screen.findByRole('tab', { name: 'Files', selected: true }),
    ).toHaveAttribute('href', `/Synapse:${PROJECT_ID}/files/`)
  })

  it('keeps the project header and tabs while the next entity loads, showing a spinner as the content', async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${FOLDER_ID}`)
    expect(await screen.findByText(`Contents of ${FOLDER_ID}`)).toBeVisible()
    const file = holdResponse()
    server.use(
      http.post(`${REPO}/entity/${FILE_ID}/bundle2`, async () => {
        await file.released
        return HttpResponse.json(fileBundle)
      }),
    )

    await router.navigate(`/Synapse:${FILE_ID}`)

    await waitFor(() =>
      expect(
        screen.queryByText(`Contents of ${FOLDER_ID}`),
      ).not.toBeInTheDocument(),
    )
    expect(
      screen.getByRole('heading', { level: 3, name: PROJECT_NAME }),
    ).toBeVisible()
    expect(
      screen.getByRole('tablist', { name: 'Project tabs' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('progressbar')).not.toHaveLength(0)

    file.release()

    expect(await screen.findByText('Provenance graph')).toBeVisible()
  })

  it('keeps the project header mounted while the next entity redirects', async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${PROJECT_ID}/wiki/`)
    expect(await screen.findByText('Wiki page root')).toBeVisible()
    const header = screen.getByRole('heading', {
      level: 3,
      name: PROJECT_NAME,
    })

    await router.navigate(`/Synapse:${LINK_ID}`)

    await waitForPath(router, `/Synapse:${FOLDER_ID}`)
    expect(await screen.findByText(`Contents of ${FOLDER_ID}`)).toBeVisible()
    // A header that was unmounted, even for a frame, would be a new element
    expect(screen.getByRole('heading', { level: 3, name: PROJECT_NAME })).toBe(
      header,
    )
  })

  it('shows the thread and reply its URL names, and takes the open Discussion tab back to the threads', async () => {
    mockBackend()
    renderPage(`/Synapse:${PROJECT_ID}/discussion/replyId=3&threadId=7`)
    expect(await screen.findByText('Thread 7 reply 3')).toBeVisible()
    expect(
      screen.getByRole('tab', { name: 'Discussion', selected: true }),
    ).toHaveAttribute('href', `/Synapse:${PROJECT_ID}/discussion/`)
  })

  it("lists the project forum's threads, opens the one chosen and shows all of a thread's replies", async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${PROJECT_ID}/discussion/`)

    await userEvent.click(
      await screen.findByRole('button', {
        name: `Threads of forum ${FORUM_ID} (${DiscussionFilter.EXCLUDE_DELETED})`,
      }),
    )

    await waitForPath(router, `/Synapse:${PROJECT_ID}/discussion/threadId=9`)
    expect(router.state.historyAction).toBe('PUSH')
    expect(await screen.findByText('Thread 9')).toBeVisible()

    await router.navigate(
      `/Synapse:${PROJECT_ID}/discussion/threadId=9&replyId=4`,
    )
    await userEvent.click(
      await screen.findByRole('button', {
        name: DiscussionThreadModule.SHOW_ALL_REPLIES_TEXT,
      }),
    )
    await waitForPath(router, `/Synapse:${PROJECT_ID}/discussion/threadId=9`)
  })

  it("toggles the forum's deleted threads from the Tools menu of a moderator's thread list", async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${PROJECT_ID}/discussion/`)
    const deletedList = `Threads of forum ${FORUM_ID} (${DiscussionFilter.DELETED_ONLY})`
    await screen.findByRole('button', {
      name: `Threads of forum ${FORUM_ID} (${DiscussionFilter.EXCLUDE_DELETED})`,
    })
    expect(
      screen.queryByRole('button', { name: deletedList }),
    ).not.toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: SHOW_DELETED_THREADS_TEXT }),
    )
    expect(
      await screen.findByRole('button', { name: deletedList }),
    ).toBeVisible()

    await userEvent.click(
      screen.getByRole('button', { name: HIDE_DELETED_THREADS_TEXT }),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: deletedList }),
      ).not.toBeInTheDocument(),
    )

    // Not in a thread
    await router.navigate(`/Synapse:${PROJECT_ID}/discussion/threadId=9`)
    expect(await screen.findByText('Thread 9')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: SHOW_DELETED_THREADS_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('offers no deleted threads to a user who cannot moderate the project', async () => {
    mockBackend({ canModerate: false })
    renderPage(`/Synapse:${PROJECT_ID}/discussion/`)
    await screen.findByRole('button', {
      name: `Threads of forum ${FORUM_ID} (${DiscussionFilter.EXCLUDE_DELETED})`,
    })
    expect(
      screen.queryByRole('button', { name: SHOW_DELETED_THREADS_TEXT }),
    ).not.toBeInTheDocument()
  })

  it("replaces the help forum project's Discussion tab with the help forum", async () => {
    mockBackend()
    const router = renderPage(
      `/Synapse:${SYNAPSE_FORUM_PROJECT_ID}/discussion/threadId=5`,
    )
    await waitForPath(router, '/SynapseForum:threadId=5')
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it.each(['replyid', 'replyId'])(
    'moves the reply a legacy ?%s= names into the URL',
    async parameter => {
      mockBackend()
      const router = renderPage(
        `/Synapse:${PROJECT_ID}/discussion/threadId=7?${parameter}=3`,
      )
      await waitForPath(
        router,
        `/Synapse:${PROJECT_ID}/discussion/threadId=7&replyId=3`,
      )
      expect(router.state.historyAction).toBe('REPLACE')
      expect(router.state.location.search).toBe('')
      expect(await screen.findByText('Thread 7 reply 3')).toBeVisible()
    },
  )

  it('says why the project forum could not be loaded', async () => {
    mockBackend()
    server.use(
      http.get(`${REPO}/project/:id/forum`, () =>
        HttpResponse.json(
          { reason: 'The forum is unavailable' },
          { status: 500 },
        ),
      ),
    )
    renderPage(`/Synapse:${PROJECT_ID}/discussion/`)

    expect(
      await screen.findByText('The forum is unavailable', { exact: false }),
    ).toBeVisible()
  })

  it('shows a folder in the Files tab with its breadcrumbs and contents, keeping its URL', async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${FOLDER_ID}`)

    expect(await screen.findByText(`Contents of ${FOLDER_ID}`)).toBeVisible()
    expect(
      screen.getByRole('tab', { name: 'Files', selected: true }),
    ).toBeVisible()
    // The project crumb reads as the tab and links to it
    expect(screen.getByRole('link', { name: 'Files' })).toHaveAttribute(
      'href',
      `/Synapse:${PROJECT_ID}/files/`,
    )
    expect(screen.getAllByText('My folder')).not.toHaveLength(0)
    expect(router.state.location.pathname).toBe(`/Synapse:${FOLDER_ID}`)
  })

  it('shows a file in the Files tab with its provenance, keeping its URL', async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${FILE_ID}`)

    expect(await screen.findByText('Provenance graph')).toBeVisible()
    expect(
      screen.getByRole('tab', { name: 'Files', selected: true }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Files' })).toHaveAttribute(
      'href',
      `/Synapse:${PROJECT_ID}/files/`,
    )
    expect(screen.getAllByText('data.csv')).not.toHaveLength(0)
    expect(router.state.location.pathname).toBe(`/Synapse:${FILE_ID}`)
    await waitFor(() =>
      expect(document.title).toBe(`data.csv - ${FILE_ID} - Files`),
    )
  })

  it("edits the provenance of a file's current version from its graph", async () => {
    mockBackend()
    server.use(...getActivityHandlers(REPO_ORIGIN, new Map()))
    renderPage(`/Synapse:${FILE_ID}`)

    await userEvent.click(
      await screen.findByRole('button', { name: EDIT_PROVENANCE_TEXT }),
    )

    expect(await screen.findByText(PROVENANCE_EDITOR_TITLE)).toBeVisible()
  })

  it('shows the version of a file its URL names, whose provenance cannot be edited', async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${FILE_ID}.1`)

    await screen.findByText('Provenance graph')
    await waitFor(() =>
      expect(EntitySidebarModule.default).toHaveBeenRenderedWithProps({
        entityId: FILE_ID,
        versionNumber: 1,
      }),
    )
    expect(router.state.location.pathname).toBe(`/Synapse:${FILE_ID}.1`)
    expect(
      screen.queryByRole('button', { name: EDIT_PROVENANCE_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('shows the file without the project header and tabs when its project cannot be loaded', async () => {
    mockBackend()
    server.use(
      http.post(`${REPO}/entity/${PROJECT_ID}/bundle2`, () =>
        HttpResponse.json({ reason: 'Server error' }, { status: 500 }),
      ),
    )
    renderPage(`/Synapse:${FILE_ID}`)

    expect(await screen.findByText('Provenance graph')).toBeVisible()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { level: 3, name: PROJECT_NAME }),
    ).not.toBeInTheDocument()
  })

  it('queries the version of a table its URL names in the Tables tab', async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${TABLE_ID}.2/tables/`)

    expect(
      await screen.findByText(`Query SELECT * FROM ${TABLE_ID}.2`),
    ).toBeVisible()
    expect(QueryWrapperPlotNavModule.default).toHaveBeenRenderedWithProps(
      expect.objectContaining({
        query: getDefaultTableQuery(TABLE_ID, 2),
      }),
    )
    expect(
      screen.getByRole('tab', { name: 'Tables', selected: true }),
    ).toBeVisible()
    expect(screen.getByText('Provenance graph')).toBeVisible()
    expect(router.state.location.pathname).toBe(
      `/Synapse:${TABLE_ID}.2/tables/`,
    )
  })

  it.each([
    ['an entity without its tab', `/Synapse:${TABLE_ID}`],
    ['the current version', `/Synapse:${TABLE_ID}.3/tables/`],
  ])(
    'keeps the query in the hash when a link to %s redirects',
    async (_, path) => {
      mockBackend()
      const query: Query = { sql: `SELECT * FROM ${TABLE_ID}`, offset: 25 }
      const hash = encodeTableQueryHash(query)
      const router = renderPage(path + hash)

      await waitForPath(router, `/Synapse:${TABLE_ID}/tables/`)
      expect(router.state.location.hash).toBe(hash)
      expect(await screen.findByText(`Query ${query.sql}`)).toBeVisible()
      expect(QueryWrapperPlotNavModule.default).toHaveBeenRenderedWithProps(
        expect.objectContaining({ query }),
      )
    },
  )

  it("settles on a dataset's draft when its stable version's tab queries the draft (SWC-4942)", async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${DATASET_ID}.3/datasets/`)
    await screen.findByText(`Query SELECT * FROM ${DATASET_ID}.3`)
    const draftQuery: Query = { sql: `SELECT * FROM ${DATASET_ID}`, limit: 25 }
    const reportDraftResults = () =>
      act(() =>
        queryProps.onQueryResultBundleChange!(
          JSON.stringify({
            concreteType:
              'org.sagebionetworks.repo.model.table.QueryResultBundle',
            queryResult: {
              concreteType: 'org.sagebionetworks.repo.model.table.QueryResult',
              queryResults: { tableId: DATASET_ID, headers: [], rows: [] },
            },
          }),
          JSON.stringify(draftQuery),
        ),
      )

    reportDraftResults()
    await waitForPath(router, `/Synapse:${DATASET_ID}.draft/datasets/`)
    expect(
      await screen.findByText(`Query SELECT * FROM ${DATASET_ID}`),
    ).toBeVisible()
    const { key } = router.state.location

    // The draft's tab runs the query again, which is now of the draft shown
    reportDraftResults()
    expect(router.state.location.key).toBe(key)
    expect(router.state.location.pathname).toBe(
      `/Synapse:${DATASET_ID}.draft/datasets/`,
    )
  })

  it('searches a search index in the Tables tab', async () => {
    mockBackend()
    renderPage(`/Synapse:${SEARCH_INDEX_ID}/tables/`)

    expect(
      await screen.findByText(`Search of ${SEARCH_INDEX_ID}`),
    ).toBeVisible()
    expect(QueryWrapperPlotNavModule.default).not.toHaveBeenCalled()
  })

  it("lists the project's datasets in the Datasets tab, whose children open in the tab", async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${PROJECT_ID}/datasets/`)

    await userEvent.click(
      await screen.findByRole('button', {
        name: `Open a child of ${PROJECT_ID}`,
      }),
    )

    expect(EntityTreeTableModule.default).toHaveBeenRenderedWithProps(
      expect.objectContaining({
        rootId: PROJECT_ID,
        includeTypes: getProjectListTypes('datasets'),
      }),
    )
    await waitForPath(router, `/Synapse:${TREE_CHILD_ID}/datasets/`)
  })

  it('shows a Docker repository in the Docker tab with its repository name, pull command, tags, wiki and provenance, keeping its URL', async () => {
    mockBackend()
    server.use(getDockerTagsHandler(REPO_ORIGIN))
    const router = renderPage(`/Synapse:${DOCKER_ID}`)

    expect(await screen.findByText('Wiki page 5')).toBeVisible()
    expect(
      screen.getByRole('tab', { name: 'Docker', selected: true }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Docker' })).toHaveAttribute(
      'href',
      `/Synapse:${PROJECT_ID}/docker/`,
    )
    // The breadcrumbs are the page's only navigation landmark
    expect(
      within(screen.getByRole('navigation')).getByText(REPOSITORY_NAME),
    ).toBeVisible()
    expect(
      within(
        screen.getByRole('region', { name: DOCKER_PULL_COMMAND_TITLE }),
      ).getByDisplayValue(getDockerPullCommand(REPOSITORY_NAME)),
    ).toBeVisible()
    expect(
      await within(screen.getByRole('region', { name: TAGS_TITLE })).findByText(
        mockDockerCommits[0].tag!,
      ),
    ).toBeVisible()
    expect(
      within(screen.getByRole('region', { name: PROVENANCE_TITLE })).getByText(
        'Provenance graph',
      ),
    ).toBeVisible()
    expect(router.state.location.pathname).toBe(`/Synapse:${DOCKER_ID}`)
  })

  it("lists the project's Docker repositories by repository name in the Docker tab, opening each at its own place", async () => {
    mockBackend()
    server.use(
      http.post(`${REPO}/entity/children`, () =>
        HttpResponse.json({
          page: [
            {
              id: DOCKER_ID,
              name: DOCKER_ID,
              type: dockerBundle.entity.concreteType,
              modifiedOn: '2026-01-02T00:00:00.000Z',
            },
          ],
        }),
      ),
    )
    const router = renderPage(`/Synapse:${PROJECT_ID}/docker/`)

    expect(await screen.findByRole('heading', { name: 'Docker' })).toBeVisible()
    expect(
      screen.queryByText(`Contents of ${PROJECT_ID}`),
    ).not.toBeInTheDocument()
    await userEvent.click(
      await screen.findByRole('link', { name: REPOSITORY_NAME }),
    )
    await waitForPath(router, `/Synapse:${DOCKER_ID}`)
  })

  it("shows the project's challenge, its participant team and the tab's queue actions in the Challenge tab", async () => {
    mockBackend()
    server.use(getChallengeHandler(REPO_ORIGIN))
    renderPage(`/Synapse:${PROJECT_ID}/challenge/`)

    const panel = await screen.findByRole('region', {
      name: CHALLENGE_PANEL_TITLE,
    })
    // A challenge is named after its project
    expect(
      within(panel).getByText(CHALLENGE_NAME_LABEL).nextElementSibling,
    ).toHaveTextContent(projectBundle.path.path.at(-1)!.name)
    expect(
      within(panel).getByText(`Team ${MOCK_CHALLENGE_PARTICIPANT_TEAM_ID}`),
    ).toBeVisible()
    expect(
      within(panel).getByRole('button', { name: EDIT_TEAM_TEXT }),
    ).toBeVisible()
    expect(
      screen.getByRole('tab', { name: 'Challenge', selected: true }),
    ).toBeVisible()
    expect(EntityPageActionMenuModule.default).toHaveBeenRenderedWithProps(
      expect.objectContaining({
        entityId: PROJECT_ID,
        area: 'challenge',
        hostActions: {
          ADD_EVALUATION_QUEUE: { onClick: expect.any(Function) },
        },
      }),
    )
  })

  it('opens the evaluation queue editor the Challenge tab URL names, in the Challenge tab', async () => {
    mockBackend()
    server.use(getChallengeHandler(REPO_ORIGIN))
    renderPage(`/Synapse:${PROJECT_ID}/challenge/newEvaluation`)

    expect(await screen.findByText('Create Evaluation Queue')).toBeVisible()
    expect(
      screen.getByRole('link', { name: BACK_TO_CHALLENGE_TEXT }),
    ).toHaveAttribute('href', `/Synapse:${PROJECT_ID}/challenge/`)
    expect(
      await screen.findByRole('tab', { name: 'Challenge', selected: true }),
    ).toBeVisible()
    expect(
      screen.queryByRole('region', { name: CHALLENGE_PANEL_TITLE }),
    ).not.toBeInTheDocument()
  })

  it('switches from a tab the user cannot see to the first they can', async () => {
    mockBackend({ canEditProject: false })
    const router = renderPage(`/Synapse:${PROJECT_ID}/tables/`)

    await waitForPath(router, `/Synapse:${PROJECT_ID}/wiki/`)
    expect(router.state.historyAction).toBe('REPLACE')
    expect(await screen.findByText('Wiki page root')).toBeVisible()
  })

  it('shows the project tasks the host mounts at the Tasks and Actions path', async () => {
    mockBackend()
    server.use(
      http.post(`${REPO}/curation/task/list`, () =>
        HttpResponse.json({ page: [{ taskId: 1 }] }),
      ),
    )
    renderPage(`/Synapse:${PROJECT_ID}/metadata/`)

    expect(await screen.findByText(METADATA_CONTENT)).toBeVisible()
    expect(renderMetadataArea).toHaveBeenCalledWith({
      projectId: PROJECT_ID,
      basename: `/Synapse:${PROJECT_ID}/metadata`,
    })
    expect(
      await screen.findByRole('tab', {
        name: 'Tasks and Actions',
        selected: true,
      }),
    ).toBeVisible()
  })

  it('follows a link to its target, replacing its URL', async () => {
    mockBackend()
    const router = renderPage(`/Synapse:${LINK_ID}`)

    await waitForPath(router, `/Synapse:${FOLDER_ID}`)
    expect(router.state.historyAction).toBe('REPLACE')
    expect(await screen.findByText(`Contents of ${FOLDER_ID}`)).toBeVisible()
  })

  it('says an entity was not found', async () => {
    mockBackend()
    renderPage('/Synapse:syn404')

    expect(await screen.findByText(NOT_FOUND_TITLE)).toBeVisible()
  })

  it('says the user may not see an entity', async () => {
    mockBackend()
    renderPage(`/Synapse:${FORBIDDEN_ID}`)

    expect(await screen.findByText(ACCESS_DENIED_TITLE)).toBeVisible()
  })
})
