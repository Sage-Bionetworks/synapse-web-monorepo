import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  DEFAULT_ENTITY_ACTION_TEXT,
  getDefaultActionConfigurations,
} from './defaultActionConfigurations'
import {
  DOCKER_TOOLS_MENU_TEXT,
  getEntityActionMenuLayout,
  NEW_MENU_TEXT,
  TOOLS_MENU_TEXT,
  WIKI_TOOLS_MENU_TEXT,
} from './entityActionMenuLayouts'
import { ENTITY_ACTION_NAMES } from './entityActionNames'
import { ENTITY_AREAS, EntityArea } from '@/utils/places/SynapsePlaceToken'
import type { EntityActionMenuLayout } from '@/components/entity/page/action_menu/EntityActionMenu'

const allEntityTypes = Object.values(EntityType)
const allAreas: (EntityArea | undefined)[] = [undefined, ...ENTITY_AREAS]

function layoutActionNames(layout: EntityActionMenuLayout): string[] {
  return [
    ...layout.buttonActions,
    ...layout.primaryMenuActions.flat(),
    ...layout.downloadMenuActions.flat(),
  ].map(view => view.action)
}

describe('getDefaultActionConfigurations', () => {
  it('configures every action, hidden, with its default text', () => {
    const defaults = getDefaultActionConfigurations()
    expect(Object.keys(defaults)).toEqual([...ENTITY_ACTION_NAMES])
    for (const name of ENTITY_ACTION_NAMES) {
      expect(defaults[name]).toEqual({
        visible: false,
        text: DEFAULT_ENTITY_ACTION_TEXT[name],
      })
      expect(defaults[name].text).not.toBe('')
    }
  })

  it('returns a new map on each call', () => {
    expect(getDefaultActionConfigurations()).not.toBe(
      getDefaultActionConfigurations(),
    )
  })
})

describe('getEntityActionMenuLayout', () => {
  describe.each(allEntityTypes)('entity type %s', entityType => {
    it.each(allAreas)('in area %s references only known actions', area => {
      const layout = getEntityActionMenuLayout(entityType, area)
      for (const name of layoutActionNames(layout)) {
        expect(ENTITY_ACTION_NAMES).toContain(name)
      }
    })

    it.each(allAreas)('in area %s uses no empty groups', area => {
      const layout = getEntityActionMenuLayout(entityType, area)
      for (const group of [
        ...layout.primaryMenuActions,
        ...layout.downloadMenuActions,
      ]) {
        expect(group.length).toBeGreaterThan(0)
      }
    })

    it('ignores the area unless the entity is a project', () => {
      if (entityType === EntityType.project) return
      for (const area of ENTITY_AREAS) {
        expect(getEntityActionMenuLayout(entityType, area)).toEqual(
          getEntityActionMenuLayout(entityType),
        )
      }
    })
  })

  it('returns new arrays on each call so a caller cannot change another layout', () => {
    const first = getEntityActionMenuLayout(EntityType.file)
    first.primaryMenuActions[0].push({ action: 'FOLLOW' })
    expect(
      getEntityActionMenuLayout(EntityType.file).primaryMenuActions[0],
    ).not.toContainEqual({ action: 'FOLLOW' })
  })

  it('uses the area layout for a project shown in an area', () => {
    const expectedText: Record<EntityArea, string> = {
      wiki: WIKI_TOOLS_MENU_TEXT,
      files: '',
      datasets: NEW_MENU_TEXT,
      tables: NEW_MENU_TEXT,
      challenge: TOOLS_MENU_TEXT,
      discussion: TOOLS_MENU_TEXT,
      docker: DOCKER_TOOLS_MENU_TEXT,
      metadata: '',
    }
    for (const area of ENTITY_AREAS) {
      expect(
        getEntityActionMenuLayout(EntityType.project, area).primaryMenuText,
      ).toBe(expectedText[area])
    }
    expect(
      layoutActionNames(getEntityActionMenuLayout(EntityType.project, 'wiki')),
    ).toEqual([
      'EDIT_WIKI_PAGE',
      'VIEW_WIKI_SOURCE',
      'ADD_WIKI_SUBPAGE',
      'REORDER_WIKI_SUBPAGES',
      'DELETE_WIKI_PAGE',
    ])
  })

  it('gives the Metadata tab no actions', () => {
    expect(
      layoutActionNames(
        getEntityActionMenuLayout(EntityType.project, 'metadata'),
      ),
    ).toEqual([])
  })

  it("uses the project's own layout when no area is shown", () => {
    const layout = getEntityActionMenuLayout(EntityType.project)
    expect(layout.primaryMenuText).toBe('Project Tools')
    expect(layout.primaryMenuEndIcon).toBe('expandMore')
    expect(layout.menuButtonSx).toBeUndefined()
    expect(layout.primaryMenuActions[0].map(v => v.action)).toEqual([
      'VIEW_SHARING_SETTINGS',
      'EDIT_PROJECT_METADATA',
      'SHOW_ANNOTATIONS',
      'SHOW_PROJECT_STATS',
      'CHANGE_STORAGE_LOCATION',
      'CREATE_CHALLENGE',
    ])
  })

  it('lays out a file with its download menu and styled actions', () => {
    const layout = getEntityActionMenuLayout(EntityType.file)
    expect(layout.downloadMenuVariant).toBe('contained')
    expect(layout.downloadMenuActions[0].map(v => v.action)).toEqual([
      'DOWNLOAD_FILE',
      'OPEN_EXTERNAL_FILE',
      'ADD_TO_DOWNLOAD_CART',
      'SHOW_PROGRAMMATIC_OPTIONS',
    ])
    expect(layout.buttonActions[0]).toMatchObject({
      action: 'SHARE_THIS_PAGE',
      icon: 'share',
      variant: 'text',
    })
    const groups = layout.primaryMenuActions
    expect(groups.at(-2)).toEqual([
      expect.objectContaining({ action: 'REPORT_VIOLATION', icon: 'flag' }),
    ])
    expect(groups.at(-1)?.map(v => v.action)).toEqual([
      'APPROVE_USER_ACCESS',
      'CHANGE_OPEN_DATA',
      'MANAGE_ACCESS_REQUIREMENTS',
    ])
  })

  it('gives a link no actions, as links have no entity page', () => {
    expect(
      layoutActionNames(getEntityActionMenuLayout(EntityType.link)),
    ).toEqual([])
  })
})
