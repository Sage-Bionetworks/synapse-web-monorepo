import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityArea } from '@/utils/places/SynapsePlaceToken'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  ENTITY_AREA_FACTS,
  isProjectListArea,
  ProjectListArea,
} from './entityPageAreas'
import { useEntityPageTabs } from './useEntityPageTabs'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const PROJECT_ID = 'syn40'

const PROJECT_LIST_AREAS = (
  Object.keys(ENTITY_AREA_FACTS) as EntityArea[]
).filter(isProjectListArea)

type Backend = {
  hasRootWiki?: boolean
  areasWithChildren?: ProjectListArea[]
  challenge?: boolean
  shareableEvaluationCount?: number
  curationTaskCount?: number
}

const childrenRequests: string[][] = []
const requestedPaths: string[] = []

function useBackend({
  hasRootWiki = false,
  areasWithChildren = [],
  challenge = false,
  shareableEvaluationCount = 0,
  curationTaskCount = 0,
}: Backend) {
  const notFound = () =>
    HttpResponse.json({ reason: 'Not found' }, { status: 404 })
  server.use(
    http.get(`${REPO}/entity/:id/wikikey`, () =>
      hasRootWiki
        ? HttpResponse.json({ ownerObjectId: PROJECT_ID, wikiPageId: '1' })
        : notFound(),
    ),
    http.post(`${REPO}/entity/children`, async ({ request }) => {
      const { includeTypes } = (await request.json()) as {
        includeTypes: string[]
      }
      childrenRequests.push(includeTypes)
      const hasChildren = areasWithChildren.some(
        area =>
          ENTITY_AREA_FACTS[area].childTypes.join() === includeTypes.join(),
      )
      return HttpResponse.json({
        page: hasChildren ? [{ id: 'syn99', name: 'child', type: 'x' }] : [],
      })
    }),
    http.get(`${REPO}/entity/:id/challenge`, ({ params }) =>
      challenge
        ? HttpResponse.json({
            id: '7',
            projectId: params.id,
            participantTeamId: '8',
          })
        : notFound(),
    ),
    http.get(`${REPO}/entity/:id/evaluation`, ({ request }) => {
      expect(new URL(request.url).searchParams.get('accessType')).toBe(
        'CHANGE_PERMISSIONS',
      )
      return HttpResponse.json({
        totalNumberOfResults: shareableEvaluationCount,
        results: Array.from({ length: shareableEvaluationCount }, (_, i) => ({
          id: String(i),
        })),
      })
    }),
    http.post(`${REPO}/curation/task/list`, () =>
      HttpResponse.json({
        page: Array.from({ length: curationTaskCount }, (_, i) => ({
          taskId: i,
        })),
      }),
    ),
  )
}

function bundleWithCanEdit(canEdit: boolean) {
  return { permissions: { canEdit } } as EntityBundle
}

function renderTabs(
  options: {
    canEdit?: boolean
    targetEntityType?: EntityType
    signedIn?: boolean
  } = {},
) {
  const {
    canEdit = false,
    targetEntityType = EntityType.project,
    signedIn = true,
  } = options
  return renderHook(
    () =>
      useEntityPageTabs({
        projectId: PROJECT_ID,
        projectBundle: bundleWithCanEdit(canEdit),
        targetEntityType,
      }),
    {
      wrapper: createWrapper(signedIn ? undefined : { isAuthenticated: false }),
    },
  ).result
}

async function renderSettledTabs(options?: Parameters<typeof renderTabs>[0]) {
  const result = renderTabs(options)
  await waitFor(() => expect(result.current.isLoading).toBe(false))
  return result
}

describe('useEntityPageTabs', () => {
  beforeEach(() => {
    childrenRequests.length = 0
    requestedPaths.length = 0
    server.events.on('request:start', ({ request }) => {
      requestedPaths.push(new URL(request.url).pathname)
    })
  })

  afterEach(() => {
    server.events.removeAllListeners()
  })

  it('shows only Discussion, without a tab strip, to a non-editor of an empty project', async () => {
    useBackend({})
    const result = await renderSettledTabs()
    expect([...result.current.visibleAreas]).toEqual(['discussion'])
    expect(result.current.showsTabStrip).toBe(false)
  })

  it('shows every list tab to an editor without checking for content', async () => {
    useBackend({})
    const result = await renderSettledTabs({ canEdit: true })
    expect([...result.current.visibleAreas]).toEqual([
      'wiki',
      'files',
      'datasets',
      'tables',
      'discussion',
      'docker',
    ])
    expect(result.current.showsTabStrip).toBe(true)
    expect(childrenRequests).toEqual([])
    expect(requestedPaths).not.toContainEqual(
      expect.stringContaining('wikikey'),
    )
  })

  it('treats a project bundle without permissions as an editor', async () => {
    useBackend({})
    const { result } = renderHook(
      () =>
        useEntityPageTabs({
          projectId: PROJECT_ID,
          targetEntityType: EntityType.project,
        }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.visibleAreas.has('wiki')).toBe(true)
  })

  it('shows Wiki to a non-editor when the project has a root wiki', async () => {
    useBackend({ hasRootWiki: true })
    const result = await renderSettledTabs()
    expect([...result.current.visibleAreas]).toEqual(['wiki', 'discussion'])
  })

  it.each(PROJECT_LIST_AREAS)(
    'checks the project for children of the %s types and shows it to a non-editor when there are some',
    async area => {
      useBackend({ areasWithChildren: [area] })
      const result = await renderSettledTabs()
      expect(result.current.visibleAreas).toEqual(new Set([area, 'discussion']))
      expect(childrenRequests).toContainEqual([
        ...ENTITY_AREA_FACTS[area].childTypes,
      ])
    },
  )

  it('does not check for files when the target is shown in Files', async () => {
    useBackend({})
    const result = await renderSettledTabs({
      targetEntityType: EntityType.folder,
    })
    expect(result.current.visibleAreas.has('files')).toBe(true)
    expect(childrenRequests).not.toContainEqual([
      ...ENTITY_AREA_FACTS.files.childTypes,
    ])
  })

  it.each([
    [true, true],
    [false, false],
  ])(
    'with a challenge, shows Challenge to a user who can edit the project (%s): %s',
    async (canEdit, expected) => {
      useBackend({ challenge: true, shareableEvaluationCount: 1 })
      const result = await renderSettledTabs({ canEdit })
      expect(result.current.visibleAreas.has('challenge')).toBe(expected)
      expect(requestedPaths).not.toContainEqual(
        expect.stringContaining('permissions'),
      )
    },
  )

  it.each([
    [0, false],
    [1, true],
  ])(
    'without a challenge, with %i shareable evaluations, shows Challenge: %s',
    async (shareableEvaluationCount, expected) => {
      useBackend({ shareableEvaluationCount })
      const result = await renderSettledTabs()
      expect(result.current.visibleAreas.has('challenge')).toBe(expected)
    },
  )

  it('shows Tasks and Actions to a signed-in user when the project has curation tasks', async () => {
    useBackend({ curationTaskCount: 1 })
    const result = await renderSettledTabs()
    expect(result.current.visibleAreas.has('metadata')).toBe(true)
  })

  it('does not check an anonymous user for curation tasks', async () => {
    useBackend({ curationTaskCount: 1 })
    const result = await renderSettledTabs({ signedIn: false })
    expect(result.current.visibleAreas.has('metadata')).toBe(false)
    expect(requestedPaths).not.toContainEqual(
      expect.stringContaining('curation'),
    )
  })

  it('knows the default tab before the checks that cannot change it settle, and is loading until every check settles', async () => {
    const challenge = Promise.withResolvers<void>()
    const curationTasks = Promise.withResolvers<void>()
    const dockerChildren = Promise.withResolvers<void>()
    useBackend({ hasRootWiki: true, areasWithChildren: ['docker'] })
    server.use(
      http.get(`${REPO}/entity/:id/challenge`, async () => {
        await challenge.promise
        return HttpResponse.json({ reason: 'Not found' }, { status: 404 })
      }),
      http.post(`${REPO}/curation/task/list`, async () => {
        await curationTasks.promise
        return HttpResponse.json({ page: [{ taskId: 1 }] })
      }),
      // Holds the Docker check, then lets the backend answer it
      http.post(`${REPO}/entity/children`, async ({ request }) => {
        const { includeTypes } = (await request.clone().json()) as {
          includeTypes: string[]
        }
        if (
          includeTypes.join() === ENTITY_AREA_FACTS.docker.childTypes.join()
        ) {
          await dockerChildren.promise
        }
        return undefined
      }),
    )
    const result = renderTabs()
    await waitFor(() => expect(result.current.isDefaultAreaLoading).toBe(false))
    expect(result.current.visibleAreas.has('wiki')).toBe(true)
    expect(result.current.isLoading).toBe(true)

    challenge.resolve()
    curationTasks.resolve()
    dockerChildren.resolve()
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.visibleAreas.has('metadata')).toBe(true)
    expect(result.current.visibleAreas.has('docker')).toBe(true)
  })
})
