import { ENTITY_AREAS } from '@/utils/places/SynapsePlaceToken'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityHeader } from '@sage-bionetworks/synapse-types'
import { DEFAULT_ENTITY_TREE_TYPES } from '@/components/EntityTreeTable/entityTreeTypes'
import {
  AREAS_DECIDING_DEFAULT_PROJECT_AREA,
  EMPTY_ENTITY_AREA_PATHS,
  ENTITY_AREA_FACTS,
  ENTITY_AREA_TITLES,
  EntityAreaVisibility,
  EntityAreaVisibilityInput,
  getDefaultProjectArea,
  getEntityArea,
  getEntityAreaPath,
  getEntityBreadcrumbItems,
  getEntityPageTabPath,
  getEntityPageTitle,
  getFallbackArea,
  getProjectListChildPath,
  getProjectListTypes,
  getRememberedAreaPaths,
  getVisibleEntityAreas,
  isProjectListArea,
  ProjectListArea,
  rememberAreaPath,
  resolveEntityPageArea,
} from './entityPageAreas'

const PROJECT_TYPE = 'org.sagebionetworks.repo.model.Project'
const FOLDER_TYPE = 'org.sagebionetworks.repo.model.Folder'
const FILE_TYPE = 'org.sagebionetworks.repo.model.FileEntity'

function header(id: string, name: string, type: string): EntityHeader {
  return { id, name, type } as EntityHeader
}

const ROOT = header('syn4489', 'root', FOLDER_TYPE)
const PROJECT = header('syn1', 'My project', PROJECT_TYPE)
const FOLDER = header('syn2', 'Folder', FOLDER_TYPE)
const FILE = header('syn3', 'file.txt', FILE_TYPE)

const EXPECTED_ENTITY_AREA: Record<EntityType, string> = {
  [EntityType.project]: 'files',
  [EntityType.folder]: 'files',
  [EntityType.file]: 'files',
  [EntityType.link]: 'files',
  [EntityType.recordset]: 'files',
  [EntityType.table]: 'tables',
  [EntityType.entityview]: 'tables',
  [EntityType.submissionview]: 'tables',
  [EntityType.materializedview]: 'tables',
  [EntityType.virtualtable]: 'tables',
  [EntityType.searchindex]: 'tables',
  [EntityType.dataset]: 'datasets',
  [EntityType.datasetcollection]: 'datasets',
  [EntityType.dockerrepo]: 'docker',
}

describe('entityPageAreas', () => {
  it('titles the metadata area Tasks and Actions', () => {
    expect(ENTITY_AREA_TITLES.metadata).toBe('Tasks and Actions')
  })

  it('decides the default tab by exactly the areas ahead of the always-visible Discussion tab', () => {
    const others = ENTITY_AREAS.filter(
      area =>
        !(AREAS_DECIDING_DEFAULT_PROJECT_AREA as readonly string[]).includes(
          area,
        ),
    )
    expect(getDefaultProjectArea(new Set(others))).toBe('discussion')
    for (const area of AREAS_DECIDING_DEFAULT_PROJECT_AREA) {
      expect(getDefaultProjectArea(new Set([...others, area]))).toBe(area)
    }
  })

  it('lists the project children in Files, Datasets, Tables and Docker', () => {
    expect(ENTITY_AREAS.filter(isProjectListArea)).toEqual([
      'files',
      'datasets',
      'tables',
      'docker',
    ])
  })

  it.each(ENTITY_AREAS.filter(isProjectListArea))(
    'checks %s for children of the types the tab shows',
    area => {
      const expected =
        area === 'files'
          ? [EntityType.file, EntityType.folder]
          : Object.values(EntityType).filter(
              type =>
                type !== EntityType.project && getEntityArea(type) === area,
            )
      expect(ENTITY_AREA_FACTS[area].childTypes).toEqual(expected)
    },
  )

  it('checks Tables for every table type and search indexes', () => {
    expect(ENTITY_AREA_FACTS.tables.childTypes.toSorted()).toEqual(
      [
        EntityType.table,
        EntityType.entityview,
        EntityType.materializedview,
        EntityType.submissionview,
        EntityType.virtualtable,
        EntityType.searchindex,
      ].toSorted(),
    )
  })

  it.each([
    ['files', DEFAULT_ENTITY_TREE_TYPES],
    ['datasets', [EntityType.dataset, EntityType.datasetcollection]],
    ['tables', ENTITY_AREA_FACTS.tables.childTypes],
    ['docker', [EntityType.dockerrepo]],
  ] as const)('lists the %s children of a project', (area, expected) => {
    expect(getProjectListTypes(area)).toEqual(expected)
  })

  it.each([
    ['files', '/Synapse:syn9'],
    ['datasets', '/Synapse:syn9/datasets/'],
    ['tables', '/Synapse:syn9/tables/'],
    ['docker', '/Synapse:syn9'],
  ] as const)('links a child listed in %s to %s', (area, expected) => {
    expect(getProjectListChildPath('syn9', area)).toBe(expected)
  })

  it.each(Object.values(EntityType))('chooses the tab of a %s', type => {
    expect(getEntityArea(type)).toBe(EXPECTED_ENTITY_AREA[type])
  })

  it('opens a project on the first visible usual tab, otherwise the wiki', () => {
    expect(getDefaultProjectArea(new Set(['docker', 'files']))).toBe('files')
    expect(getDefaultProjectArea(new Set(['challenge', 'discussion']))).toBe(
      'discussion',
    )
    expect(getDefaultProjectArea(new Set(['metadata']))).toBe('wiki')
    expect(getDefaultProjectArea(new Set())).toBe('wiki')
  })

  const FALLBACK_ORDER = [
    'wiki',
    'files',
    'datasets',
    'tables',
    'challenge',
    'docker',
    'metadata',
    'discussion',
  ] as const

  it.each(
    FALLBACK_ORDER.slice(1).map((later, i) => [FALLBACK_ORDER[i], later]),
  )('falls back to %s before %s (SWC-5808)', (earlier, later) => {
    expect(getFallbackArea(new Set([later, earlier]))).toBe(earlier)
  })

  it('falls back through every area', () => {
    expect(FALLBACK_ORDER.toSorted()).toEqual(ENTITY_AREAS.toSorted())
  })

  it('falls back to discussion last', () => {
    expect(getFallbackArea(new Set(['discussion', 'metadata']))).toBe(
      'metadata',
    )
    expect(getFallbackArea(new Set())).toBe('discussion')
  })

  it.each(ENTITY_AREAS)('titles the page in the %s tab', area => {
    expect(getEntityPageTitle('Name', 'syn1', area)).toBe(
      `Name - syn1 - ${ENTITY_AREA_TITLES[area]}`,
    )
  })

  it('titles a page that names no tab by its entity alone', () => {
    expect(getEntityPageTitle('Name', 'syn1')).toBe('Name - syn1')
  })

  describe('getEntityAreaPath', () => {
    it.each(ENTITY_AREAS)('names the %s tab of a project', area => {
      expect(
        getEntityAreaPath({
          entityId: 'syn1',
          entityType: EntityType.project,
          area,
          areaToken: '7',
        }),
      ).toBe(`/Synapse:syn1/${area}/7`)
    })

    it.each(Object.values(EntityType).filter(t => t !== EntityType.project))(
      'shows a %s in its own tab',
      type => {
        const area = getEntityArea(type)
        const path = getEntityAreaPath({
          entityId: 'syn2',
          entityType: type,
          versionNumber: 3,
          area,
        })
        expect(path).toBe(
          area === 'files' || area === 'docker'
            ? '/Synapse:syn2.3'
            : `/Synapse:syn2.3/${area}/`,
        )
      },
    )

    it('keeps the draft of a dataset', () => {
      expect(
        getEntityAreaPath({
          entityId: 'syn2',
          entityType: EntityType.dataset,
          isDraft: true,
          area: 'datasets',
        }),
      ).toBe('/Synapse:syn2.draft/datasets/')
    })
  })

  describe('getEntityBreadcrumbItems', () => {
    it('links ancestors, omitting the root, and ends with the current entity', () => {
      expect(getEntityBreadcrumbItems([ROOT, PROJECT, FOLDER, FILE])).toEqual([
        { text: 'My project', to: '/Synapse:syn1' },
        { text: 'Folder', to: '/Synapse:syn2' },
        { text: 'file.txt', current: true },
      ])
    })

    it.each(['files', 'datasets', 'tables'] as const)(
      'shows the project as the %s tab',
      area => {
        expect(
          getEntityBreadcrumbItems([ROOT, PROJECT, FOLDER, FILE], area)[0],
        ).toEqual({
          text: ENTITY_AREA_TITLES[area],
          to: `/Synapse:syn1/${area}/`,
        })
      },
    )

    it('shows a Docker repository under the Docker tab only', () => {
      const repo = header(
        'syn5',
        'repo',
        'org.sagebionetworks.repo.model.docker.DockerRepository',
      )
      expect(getEntityBreadcrumbItems([ROOT, PROJECT, repo], 'docker')).toEqual(
        [
          { text: 'Docker', to: '/Synapse:syn1/docker/' },
          { text: 'repo', current: true },
        ],
      )
    })

    it('names the current crumb as given', () => {
      const repo = header(
        'syn5',
        'repo',
        'org.sagebionetworks.repo.model.docker.DockerRepository',
      )
      expect(
        getEntityBreadcrumbItems(
          [ROOT, PROJECT, repo],
          'docker',
          'docker.synapse.org/syn1/repo',
        ).at(-1),
      ).toEqual({ text: 'docker.synapse.org/syn1/repo', current: true })
    })

    it('has no crumbs for the root or an empty path', () => {
      expect(getEntityBreadcrumbItems([])).toEqual([])
      expect(getEntityBreadcrumbItems([ROOT])).toEqual([])
    })
  })

  describe('getVisibleEntityAreas', () => {
    const NON_EDITOR: EntityAreaVisibilityInput = {
      canEdit: false,
      isSignedIn: true,
      targetEntityType: EntityType.project,
      hasRootWiki: false,
      areasWithChildren: new Set(),
      isChallengeManager: false,
      hasCurationTasks: false,
    }
    const LIST_AREAS = ENTITY_AREAS.filter(isProjectListArea)

    it('shows only Discussion to a non-editor of an empty project', () => {
      expect([...getVisibleEntityAreas(NON_EDITOR)]).toEqual(['discussion'])
    })

    it('shows the wiki and every list tab to an editor, in tab order', () => {
      expect([
        ...getVisibleEntityAreas({ ...NON_EDITOR, canEdit: true }),
      ]).toEqual([
        'wiki',
        'files',
        'datasets',
        'tables',
        'discussion',
        'docker',
      ])
    })

    it('shows the wiki to a non-editor when the project has one', () => {
      expect(
        getVisibleEntityAreas({ ...NON_EDITOR, hasRootWiki: true }).has('wiki'),
      ).toBe(true)
    })

    it.each(LIST_AREAS)(
      'shows %s to a non-editor when the project has children of its types',
      area => {
        expect([
          ...getVisibleEntityAreas({
            ...NON_EDITOR,
            areasWithChildren: new Set<ProjectListArea>([area]),
          }),
        ]).toEqual(ENTITY_AREAS.filter(a => a === area || a === 'discussion'))
      },
    )

    it.each(Object.values(EntityType))(
      'shows Files for a %s target only when the target is shown in Files (SWC-7233)',
      targetEntityType => {
        expect(
          getVisibleEntityAreas({ ...NON_EDITOR, targetEntityType }).has(
            'files',
          ),
        ).toBe(
          targetEntityType === EntityType.file ||
            targetEntityType === EntityType.folder,
        )
      },
    )

    it.each([
      [true, true],
      [false, false],
    ])(
      'shows Challenge to a challenge manager (%s): %s, even to an editor',
      (isChallengeManager, expected) => {
        expect(
          getVisibleEntityAreas({
            ...NON_EDITOR,
            canEdit: true,
            isChallengeManager,
          }).has('challenge'),
        ).toBe(expected)
      },
    )

    it.each([
      [true, true, true],
      [true, false, false],
      [false, true, false],
    ])(
      'signed in: %s, with curation tasks: %s, shows Tasks and Actions: %s',
      (isSignedIn, hasCurationTasks, expected) => {
        expect(
          getVisibleEntityAreas({
            ...NON_EDITOR,
            canEdit: true,
            isSignedIn,
            hasCurationTasks,
          }).has('metadata'),
        ).toBe(expected)
      },
    )
  })

  describe('resolveEntityPageArea', () => {
    const SETTLED: EntityAreaVisibility = {
      visibleAreas: new Set(['files', 'discussion']),
      isLoading: false,
      isDefaultAreaLoading: false,
    }

    it('waits for the default tab when the place names none', () => {
      expect(
        resolveEntityPageArea({
          projectId: 'syn1',
          tabs: { ...SETTLED, isLoading: true, isDefaultAreaLoading: true },
        }),
      ).toEqual({ status: 'loading' })
    })

    it('redirects to the default tab once it is known, before every check settles', () => {
      expect(
        resolveEntityPageArea({
          projectId: 'syn1',
          tabs: { ...SETTLED, isLoading: true },
        }),
      ).toEqual({ status: 'redirect', path: '/Synapse:syn1/files/' })
    })

    it('shows a named tab while the checks are running', () => {
      expect(
        resolveEntityPageArea({
          projectId: 'syn1',
          area: 'tables',
          tabs: {
            ...SETTLED,
            isLoading: true,
            isDefaultAreaLoading: true,
          },
        }),
      ).toEqual({ status: 'ready', area: 'tables' })
    })

    it('redirects from a hidden tab to the fallback once every check settles (SWC-5808)', () => {
      expect(
        resolveEntityPageArea({
          projectId: 'syn1',
          area: 'tables',
          tabs: SETTLED,
        }),
      ).toEqual({ status: 'redirect', path: '/Synapse:syn1/files/' })
    })

    it('shows a visible tab', () => {
      expect(
        resolveEntityPageArea({
          projectId: 'syn1',
          area: 'discussion',
          tabs: SETTLED,
        }),
      ).toEqual({ status: 'ready', area: 'discussion' })
    })
  })

  describe('tab paths', () => {
    it('remembers where each tab of a project was left', () => {
      const state = rememberAreaPath(
        rememberAreaPath(EMPTY_ENTITY_AREA_PATHS, 'syn1', 'wiki', '/a'),
        'syn1',
        'files',
        '/b',
      )
      expect(getRememberedAreaPaths(state, 'syn1')).toEqual({
        wiki: '/a',
        files: '/b',
      })
    })

    it('forgets the tabs of the previous project', () => {
      const state = rememberAreaPath(
        { projectId: 'syn1', paths: { wiki: '/a' } },
        'syn2',
        'files',
        '/b',
      )
      expect(state).toEqual({ projectId: 'syn2', paths: { files: '/b' } })
      expect(getRememberedAreaPaths(state, 'syn1')).toEqual({})
    })

    const remembered = { wiki: '/wiki-page', files: '/folder' }

    it.each([
      ['files', 'wiki', '/folder'],
      ['discussion', 'wiki', '/Synapse:syn1/discussion/'],
      ['files', 'files', '/Synapse:syn1/files/'],
      ['discussion', 'discussion', '/Synapse:syn1/discussion/'],
      ['wiki', 'wiki', '/current'],
      ['wiki', 'files', '/wiki-page'],
    ] as const)(
      'links the %s tab, with %s open, to %s',
      (tab, openArea, expected) => {
        expect(
          getEntityPageTabPath({
            tab,
            openArea,
            currentPath: '/current',
            projectId: 'syn1',
            remembered,
          }),
        ).toBe(expected)
      },
    )
  })
})
