import { getEntityByIdHandlers } from '@/mocks/msw/handlers/entityBundleByIdHandlers'
import { server } from '@/mocks/msw/server'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import {
  getEndpoint,
  BackendDestinationEnum,
} from '@/utils/functions/getEndpoint'
import {
  EntityArea,
  getSynapsePlacePath,
  SynapsePlace,
} from '@/utils/places/SynapsePlaceToken'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  DATASET_CONCRETE_TYPE_VALUE,
  Entity,
  EntityBundle,
  EntityHeader,
  FILE_ENTITY_CONCRETE_TYPE_VALUE,
  FileEntity,
  LINK_CONCRETE_TYPE_VALUE,
  TABLE_ENTITY_CONCRETE_TYPE_VALUE,
  VersionInfo,
} from '@sage-bionetworks/synapse-types'
import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  ERROR_GENERIC_RELOAD,
  ERROR_NO_LINK_DEFINED,
  resolveEntityPageTarget,
  useEntityPageTarget,
} from './useEntityPageTarget'

const PROJECT_TYPE = 'org.sagebionetworks.repo.model.Project' as const
const FOLDER_TYPE = 'org.sagebionetworks.repo.model.Folder' as const
const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

const ROOT: EntityHeader = header('syn4489', 'root', FOLDER_TYPE)
const PROJECT: EntityHeader = header('syn1', 'My project', PROJECT_TYPE)

function header(
  id: string,
  name: string,
  type: EntityHeader['type'],
): EntityHeader {
  return {
    id,
    name,
    type,
    versionNumber: 1,
    versionLabel: '1',
    benefactorId: 1,
    createdOn: '',
    modifiedOn: '',
    createdBy: '',
    modifiedBy: '',
    isLatestVersion: true,
  }
}

function bundleOf(
  entity: Partial<Entity> & { id: string },
  ancestors: EntityHeader[],
): Partial<EntityBundle> {
  const self = header(entity.id, entity.name ?? entity.id, entity.concreteType!)
  return {
    entity: entity as Entity,
    path: { path: [ROOT, ...ancestors, self] },
    permissions: { canEdit: true } as EntityBundle['permissions'],
  }
}

function version(versionNumber: number): VersionInfo {
  return {
    id: 'syn4',
    versionNumber,
    versionLabel: String(versionNumber),
    versionComment: '',
    modifiedBy: '',
    modifiedByPrincipalId: '',
    modifiedOn: '',
    isLatestVersion: false,
  }
}

const projectBundle: Partial<EntityBundle> = {
  entity: {
    id: 'syn1',
    name: 'My project',
    concreteType: PROJECT_TYPE,
  } as Entity,
  path: { path: [ROOT, PROJECT] },
  permissions: { canEdit: true } as EntityBundle['permissions'],
}
const folderBundle = bundleOf(
  { id: 'syn2', name: 'Folder', concreteType: FOLDER_TYPE },
  [PROJECT],
)
const fileEntity = {
  id: 'syn3',
  name: 'File',
  concreteType: FILE_ENTITY_CONCRETE_TYPE_VALUE,
  versionNumber: 2,
  isLatestVersion: true,
} as FileEntity
const fileBundle = bundleOf({ ...fileEntity, id: 'syn3' }, [PROJECT])
const datasetBundle = bundleOf(
  { id: 'syn4', name: 'Dataset', concreteType: DATASET_CONCRETE_TYPE_VALUE },
  [PROJECT],
)
const linkBundle = bundleOf(
  {
    id: 'syn5',
    concreteType: LINK_CONCRETE_TYPE_VALUE,
    linksTo: { targetId: 'syn3', targetVersionNumber: 1 },
  } as Partial<Entity> & { id: string },
  [PROJECT],
)
const brokenLinkBundle = bundleOf(
  { id: 'syn6', concreteType: LINK_CONCRETE_TYPE_VALUE } as Partial<Entity> & {
    id: string
  },
  [PROJECT],
)
const orphanBundle = bundleOf({ id: 'syn7', concreteType: FOLDER_TYPE }, [])
const tableBundle = bundleOf(
  { id: 'syn8', concreteType: TABLE_ENTITY_CONCRETE_TYPE_VALUE },
  [PROJECT],
)
const dockerBundle = bundleOf(
  {
    id: 'syn9',
    concreteType: 'org.sagebionetworks.repo.model.docker.DockerRepository',
  },
  [PROJECT],
)

function useEntities(datasetVersions: VersionInfo[] = []) {
  server.use(
    ...getEntityByIdHandlers(REPO_ORIGIN, {
      syn1: { bundle: projectBundle },
      syn3: { bundle: fileBundle },
      syn4: { bundle: datasetBundle, versions: datasetVersions },
    }),
  )
}

function placeOf(place: Partial<SynapsePlace> & { entityId: string }) {
  return { isDraft: false, ...place }
}

async function resolve(place: Partial<SynapsePlace> & { entityId: string }) {
  const { result } = renderHook(() => useEntityPageTarget(placeOf(place)), {
    wrapper: createWrapper(),
  })
  await waitFor(() => expect(result.current.status).not.toBe('loading'))
  return result.current
}

/** Resolves `place` with its bundle, the project's bundle and the dataset versions all loaded */
function resolveLoaded(
  place: Partial<SynapsePlace> & { entityId: string },
  bundle: Partial<EntityBundle>,
  latestVersions: VersionInfo[] = [version(3)],
) {
  return resolveEntityPageTarget(placeOf(place), {
    bundle: bundle as EntityBundle,
    latestVersions: { results: latestVersions, totalNumberOfResults: 1 },
    projectBundle: projectBundle as EntityBundle,
  })
}

const serverError = new SynapseClientError(500, 'Server error', '')

describe('resolveEntityPageTarget', () => {
  it.each(['123', 'synABC', 'syn12x', ''])(
    'is not found for the invalid ID "%s"',
    entityId => {
      const target = resolveEntityPageTarget(placeOf({ entityId }), {})
      expect(
        target.status === 'error' &&
          (target.error as SynapseClientError).status,
      ).toBe(404)
    },
  )

  it('is loading until the bundle arrives, and an error if it fails', () => {
    const place = placeOf({ entityId: 'syn3' })
    expect(resolveEntityPageTarget(place, {})).toEqual({ status: 'loading' })
    expect(
      resolveEntityPageTarget(place, { bundleError: serverError }),
    ).toEqual({ status: 'error', error: serverError })
  })

  it('keeps showing a loaded bundle whose refetch failed', () => {
    const target = resolveEntityPageTarget(placeOf({ entityId: 'syn3' }), {
      bundle: fileBundle as EntityBundle,
      bundleError: serverError,
      projectBundle: projectBundle as EntityBundle,
      projectBundleError: serverError,
    })
    expect(target).toMatchObject({
      status: 'ready',
      project: { bundle: projectBundle },
    })
  })

  it('redirects a request for the current version to the unversioned path, keeping the area token', () => {
    const target = resolveLoaded(
      { entityId: 'syn3', versionNumber: 2, area: 'files', areaToken: 'q' },
      fileBundle,
    )
    expect(target).toEqual({
      status: 'redirect',
      path: getSynapsePlacePath({
        entityId: 'syn3',
        area: 'files',
        areaToken: 'q',
      }),
    })
  })

  it("redirects a request for a dataset's current version to its draft on the Datasets tab", () => {
    // Otherwise the unversioned path would open the latest stable version, whose query of the draft's version opens
    // this path again
    const draftBundle = bundleOf(
      {
        id: 'syn4',
        name: 'Dataset',
        concreteType: DATASET_CONCRETE_TYPE_VALUE,
        versionNumber: 4,
        isLatestVersion: true,
      } as Partial<Entity> & { id: string },
      [PROJECT],
    )
    expect(
      resolveLoaded(
        { entityId: 'syn4', versionNumber: 4, area: 'datasets' },
        draftBundle,
      ),
    ).toEqual({
      status: 'redirect',
      path: getSynapsePlacePath({
        entityId: 'syn4',
        isDraft: true,
        area: 'datasets',
      }),
    })
    expect(
      resolveLoaded(
        { entityId: 'syn4', versionNumber: 4, area: 'files' },
        draftBundle,
      ),
    ).toEqual({
      status: 'redirect',
      path: getSynapsePlacePath({ entityId: 'syn4', area: 'files' }),
    })
  })

  it('redirects a Link to its target', () => {
    expect(resolveLoaded({ entityId: 'syn5' }, linkBundle)).toEqual({
      status: 'redirect',
      path: getSynapsePlacePath({ entityId: 'syn3', versionNumber: 1 }),
    })
  })

  it('is an error for a Link without a target', () => {
    const target = resolveLoaded({ entityId: 'syn6' }, brokenLinkBundle)
    expect(target.status === 'error' && target.error.message).toBe(
      ERROR_NO_LINK_DEFINED,
    )
  })

  it('redirects a dataset to its latest stable version, keeping the area token', () => {
    const target = resolveLoaded(
      { entityId: 'syn4', area: 'datasets', areaToken: 'q' },
      datasetBundle,
    )
    expect(target).toEqual({
      status: 'redirect',
      path: getSynapsePlacePath({
        entityId: 'syn4',
        versionNumber: 3,
        area: 'datasets',
        areaToken: 'q',
      }),
    })
  })

  it('redirects a dataset without stable versions to its draft', () => {
    expect(resolveLoaded({ entityId: 'syn4' }, datasetBundle, [])).toEqual({
      status: 'redirect',
      path: getSynapsePlacePath({
        entityId: 'syn4',
        isDraft: true,
        area: 'datasets',
      }),
    })
  })

  it('is an error when the dataset versions cannot be loaded', () => {
    const target = resolveEntityPageTarget(placeOf({ entityId: 'syn4' }), {
      bundle: datasetBundle as EntityBundle,
      latestVersionsError: serverError,
    })
    expect(target).toEqual({ status: 'error', error: serverError })
  })

  it('shows the draft of a dataset requested on the Datasets tab', () => {
    const target = resolveLoaded(
      { entityId: 'syn4', isDraft: true, area: 'datasets' },
      datasetBundle,
    )
    expect(target).toMatchObject({ status: 'ready', area: 'datasets' })
  })

  it('still redirects a draft requested outside the Datasets tab', () => {
    const target = resolveLoaded(
      { entityId: 'syn4', isDraft: true },
      datasetBundle,
    )
    expect(target.status).toBe('redirect')
  })

  it('is an error when the entity is not in a project', () => {
    const target = resolveLoaded({ entityId: 'syn7' }, orphanBundle)
    expect(target.status === 'error' && target.error.message).toBe(
      ERROR_GENERIC_RELOAD,
    )
  })

  it('uses the project bundle as its own project and leaves its area to the page', () => {
    const target = resolveEntityPageTarget(placeOf({ entityId: 'syn1' }), {
      bundle: projectBundle as EntityBundle,
    })
    expect(target).toMatchObject({
      status: 'ready',
      isCurrentVersion: true,
      project: { id: 'syn1', name: 'My project', bundle: projectBundle },
      area: undefined,
    })
  })

  it('keeps the area and area token given for a project', () => {
    const target = resolveLoaded(
      { entityId: 'syn1', area: 'wiki', areaToken: '42' },
      projectBundle,
    )
    expect(target).toMatchObject({ area: 'wiki', areaToken: '42' })
  })

  it('is loading until the project of a folder arrives, then opens the Files tab', () => {
    const place = placeOf({ entityId: 'syn2' })
    expect(
      resolveEntityPageTarget(place, { bundle: folderBundle as EntityBundle }),
    ).toEqual({ status: 'loading' })
    expect(resolveLoaded(place, folderBundle)).toMatchObject({
      status: 'ready',
      bundle: folderBundle,
      isCurrentVersion: true,
      project: { id: 'syn1', name: 'My project', bundle: projectBundle },
      area: 'files',
    })
  })

  it('still shows the target when its project cannot be loaded', () => {
    const target = resolveEntityPageTarget(placeOf({ entityId: 'syn3' }), {
      bundle: fileBundle as EntityBundle,
      projectBundleError: serverError,
    })
    expect(target).toMatchObject({
      status: 'ready',
      project: { id: 'syn1', name: 'My project', error: serverError },
    })
  })

  // GWT shows an entity that is not a project on its own tab whatever tab the URL names
  it.each<
    [
      string,
      Partial<SynapsePlace> & { entityId: string },
      Partial<EntityBundle>,
      Partial<SynapsePlace>,
    ]
  >([
    [
      'a file on the Wiki tab',
      { entityId: 'syn3', area: 'wiki' },
      fileBundle,
      {},
    ],
    [
      'a folder on the Tables tab',
      { entityId: 'syn2', area: 'tables', areaToken: 'x' },
      folderBundle,
      {},
    ],
    [
      'a table without a tab',
      { entityId: 'syn8' },
      tableBundle,
      { area: 'tables' },
    ],
    [
      'a table on the Discussion tab',
      { entityId: 'syn8', area: 'discussion', areaToken: 'threadId=1' },
      tableBundle,
      { area: 'tables' },
    ],
    [
      'a dataset version on the Wiki tab',
      { entityId: 'syn4', versionNumber: 3, area: 'wiki' },
      datasetBundle,
      { versionNumber: 3, area: 'datasets' },
    ],
    [
      'a dataset draft on the Wiki tab',
      { entityId: 'syn4', isDraft: true, area: 'wiki' },
      datasetBundle,
      { versionNumber: 3, area: 'datasets' },
    ],
    [
      'a Docker repository on the Files tab',
      { entityId: 'syn9', area: 'files' },
      dockerBundle,
      {},
    ],
  ])('redirects %s to its own tab', (_, place, bundle, expectedPlace) => {
    expect(resolveLoaded(place, bundle)).toEqual({
      status: 'redirect',
      path: getSynapsePlacePath({ entityId: place.entityId, ...expectedPlace }),
    })
  })

  it.each<
    [
      string,
      Partial<SynapsePlace> & { entityId: string },
      Partial<EntityBundle>,
    ]
  >([
    ['a file', { entityId: 'syn3', area: 'files', areaToken: 'x' }, fileBundle],
    ['a Docker repository', { entityId: 'syn9', area: 'docker' }, dockerBundle],
  ])(
    'drops the area from the path of %s, which is shown at its own place',
    (_, place, bundle) => {
      expect(resolveLoaded(place, bundle)).toEqual({
        status: 'redirect',
        path: getSynapsePlacePath({ entityId: place.entityId }),
      })
    },
  )

  it.each<
    [
      string,
      Partial<SynapsePlace> & { entityId: string },
      Partial<EntityBundle>,
      EntityArea,
    ]
  >([
    ['a file', { entityId: 'syn3' }, fileBundle, 'files'],
    ['a folder', { entityId: 'syn2' }, folderBundle, 'files'],
    [
      'a table',
      { entityId: 'syn8', area: 'tables', areaToken: 'q' },
      tableBundle,
      'tables',
    ],
    [
      'a dataset version',
      { entityId: 'syn4', versionNumber: 3, area: 'datasets' },
      datasetBundle,
      'datasets',
    ],
    ['a Docker repository', { entityId: 'syn9' }, dockerBundle, 'docker'],
  ])('shows %s at its own path on its own tab', (_, place, bundle, area) => {
    expect(resolveLoaded(place, bundle)).toMatchObject({
      status: 'ready',
      area,
      areaToken: place.areaToken,
    })
  })
})

describe('useEntityPageTarget', () => {
  it('is an error when the entity does not exist', async () => {
    useEntities()
    expect((await resolve({ entityId: 'syn999' })).status).toBe('error')
    expect(
      (await resolve({ entityId: 'syn999', versionNumber: 2 })).status,
    ).toBe('error')
  })

  it('redirects a request for the current version to the unversioned path', async () => {
    useEntities()
    const target = await resolve({
      entityId: 'syn3',
      versionNumber: fileEntity.versionNumber,
      area: 'files',
    })
    expect(target).toEqual({
      status: 'redirect',
      path: getSynapsePlacePath({ entityId: 'syn3', area: 'files' }),
    })
  })

  it('shows an older version as not current', async () => {
    server.use(
      ...getEntityByIdHandlers(REPO_ORIGIN, {
        syn1: { bundle: projectBundle },
        syn3: {
          bundle: fileBundle,
          versionBundles: {
            1: {
              ...fileBundle,
              entity: {
                ...fileEntity,
                versionNumber: 1,
                isLatestVersion: false,
              } as FileEntity,
            },
          },
        },
      }),
    )
    const target = await resolve({ entityId: 'syn3', versionNumber: 1 })
    expect(target).toMatchObject({
      status: 'ready',
      versionNumber: 1,
      isCurrentVersion: false,
      area: 'files',
    })
  })

  it('loads the dataset versions to redirect a dataset to its latest stable version', async () => {
    useEntities([version(3), version(2)])
    const target = await resolve({ entityId: 'syn4', area: 'datasets' })
    expect(target).toEqual({
      status: 'redirect',
      path: getSynapsePlacePath({
        entityId: 'syn4',
        versionNumber: 3,
        area: 'datasets',
      }),
    })
  })

  it('gives when the bundle was loaded', async () => {
    useEntities()
    const loadedAfter = Date.now()
    const target = await resolve({ entityId: 'syn3' })
    expect(
      target.status === 'ready' && target.bundleUpdatedAt,
    ).toBeGreaterThanOrEqual(loadedAfter)
  })

  it('loads the project of a file', async () => {
    useEntities()
    const target = await resolve({ entityId: 'syn3' })
    expect(target).toMatchObject({
      status: 'ready',
      project: { id: 'syn1', name: 'My project', bundle: projectBundle },
    })
  })

  it('still shows the target when its project cannot be loaded', async () => {
    server.use(
      ...getEntityByIdHandlers(REPO_ORIGIN, { syn3: { bundle: fileBundle } }),
    )
    const target = await resolve({ entityId: 'syn3' })
    expect(target.status === 'ready' && target.project.error).toBeInstanceOf(
      SynapseClientError,
    )
  })

  it('keeps showing a loaded page when a refetch of the entity fails', async () => {
    useEntities()
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useEntityPageTarget(placeOf({ entityId: 'syn3' })),
      { wrapper: wrapperFn },
    )
    await waitFor(() => expect(result.current.status).toBe('ready'))

    // The shown entity was deleted
    server.use(...getEntityByIdHandlers(REPO_ORIGIN, {}))
    await queryClient.refetchQueries()

    expect(
      queryClient
        .getQueryCache()
        .findAll()
        .some(query => query.state.error),
    ).toBe(true)
    expect(result.current).toMatchObject({
      status: 'ready',
      bundle: fileBundle,
    })
  })
})
