import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  getWikiPageActionStates,
  WIKI_PAGE_ACTION_TEXT,
  WikiPageActionName,
  WikiPageActionStatesInput,
  WikiPagePermissions,
} from './wikiPageActionStates'

const ROOT_ID = '100'
const SUBPAGE_ID = '128'

const ALL_PERMISSIONS: WikiPagePermissions = {
  canEdit: true,
  canCertifiedUserEdit: true,
  canDelete: true,
}
const NO_PERMISSIONS: WikiPagePermissions = {
  canEdit: false,
  canCertifiedUserEdit: false,
  canDelete: false,
}

const SETTLED: WikiPageActionStatesInput = {
  entityType: EntityType.project,
  permissions: ALL_PERMISSIONS,
  rootWikiPageId: ROOT_ID,
  currentWikiPageId: ROOT_ID,
  pageCount: 2,
  isCreatingRootPage: false,
  isCreatingSubpage: false,
}

const ALL_ACTIONS: WikiPageActionName[] = [
  'EDIT_WIKI_PAGE',
  'VIEW_WIKI_SOURCE',
  'ADD_WIKI_SUBPAGE',
  'REORDER_WIKI_SUBPAGES',
  'DELETE_WIKI_PAGE',
]

// The page tree is read once the root page is known, so until then the wiki's pages are not counted
const NO_ROOT_PAGE = { rootWikiPageId: undefined, pageCount: 0 }
const NO_WIKI = { rootWikiPageId: null, pageCount: 0 }

function getVisible(input: Partial<WikiPageActionStatesInput>) {
  const states = getWikiPageActionStates({ ...SETTLED, ...input })
  return ALL_ACTIONS.filter(name => states[name].visible)
}

describe('getWikiPageActionStates', () => {
  test('gives every action, in the order SynapseWebClient listed them, with its text', () => {
    const states = getWikiPageActionStates(SETTLED)
    expect(Object.keys(states)).toEqual(ALL_ACTIONS)
    for (const name of ALL_ACTIONS) {
      expect(states[name].text).toBe(WIKI_PAGE_ACTION_TEXT[name])
    }
  })

  describe('on a project', () => {
    test.each<{
      name: string
      permissions: WikiPagePermissions
      expected: WikiPageActionName[]
    }>([
      {
        name: 'every action to a user with every permission',
        permissions: ALL_PERMISSIONS,
        expected: ALL_ACTIONS,
      },
      {
        name: 'no Edit Wiki to an uncertified editor',
        permissions: { ...ALL_PERMISSIONS, canCertifiedUserEdit: false },
        expected: [
          'VIEW_WIKI_SOURCE',
          'ADD_WIKI_SUBPAGE',
          'REORDER_WIKI_SUBPAGES',
          'DELETE_WIKI_PAGE',
        ],
      },
      {
        // canCertifiedUserEdit implies canEdit in practice; set alone, it shows which actions read which permission
        name: 'Edit Wiki by canCertifiedUserEdit alone, and the page-tree actions by canEdit alone',
        permissions: { ...NO_PERMISSIONS, canCertifiedUserEdit: true },
        expected: ['EDIT_WIKI_PAGE', 'VIEW_WIKI_SOURCE'],
      },
      {
        name: 'no Delete Wiki Page without delete permission',
        permissions: { ...ALL_PERMISSIONS, canDelete: false },
        expected: [
          'EDIT_WIKI_PAGE',
          'VIEW_WIKI_SOURCE',
          'ADD_WIKI_SUBPAGE',
          'REORDER_WIKI_SUBPAGES',
        ],
      },
      {
        name: 'only Delete Wiki Page and Wiki Source to a user who may only delete',
        permissions: { ...NO_PERMISSIONS, canDelete: true },
        expected: ['VIEW_WIKI_SOURCE', 'DELETE_WIKI_PAGE'],
      },
      {
        name: 'only Wiki Source to a reader',
        permissions: NO_PERMISSIONS,
        expected: ['VIEW_WIKI_SOURCE'],
      },
    ])('shows $name', ({ permissions, expected }) => {
      const states = getWikiPageActionStates({ ...SETTLED, permissions })
      expect(getVisible({ permissions })).toEqual(expected)
      for (const name of expected) {
        expect(states[name].disabled).toBe(false)
      }
    })

    test('hides Edit Wiki Page Order when the wiki has one page', () => {
      expect(getVisible({ pageCount: 1 })).not.toContain(
        'REORDER_WIKI_SUBPAGES',
      )
    })
  })

  test.each(
    Object.values(EntityType).filter(
      type => type !== EntityType.project && type !== EntityType.link,
    ),
  )(
    'shows only Edit Wiki and Wiki Source on a %s, whatever the permissions',
    entityType => {
      expect(getVisible({ entityType })).toEqual([
        'EDIT_WIKI_PAGE',
        'VIEW_WIKI_SOURCE',
      ])
    },
  )

  test('shows nothing on a link, which shows its target’s wiki', () => {
    expect(getVisible({ entityType: EntityType.link })).toEqual([])
  })

  describe('while loading, creating, or without a wiki', () => {
    test.each<{
      name: string
      input: Partial<WikiPageActionStatesInput>
      visible: WikiPageActionName[]
      disabled: WikiPageActionName[]
    }>([
      {
        name: 'the root page is still loading',
        input: { ...NO_ROOT_PAGE, currentWikiPageId: undefined },
        visible: ['EDIT_WIKI_PAGE', 'VIEW_WIKI_SOURCE', 'DELETE_WIKI_PAGE'],
        disabled: ['EDIT_WIKI_PAGE', 'VIEW_WIKI_SOURCE', 'DELETE_WIKI_PAGE'],
      },
      {
        name: 'the root page is still loading, on a page named in the URL',
        input: { ...NO_ROOT_PAGE, currentWikiPageId: SUBPAGE_ID },
        visible: [
          'EDIT_WIKI_PAGE',
          'VIEW_WIKI_SOURCE',
          'ADD_WIKI_SUBPAGE',
          'DELETE_WIKI_PAGE',
        ],
        disabled: ['VIEW_WIKI_SOURCE'],
      },
      {
        name: 'the owner has no wiki',
        input: { ...NO_WIKI, currentWikiPageId: undefined },
        visible: ['EDIT_WIKI_PAGE', 'VIEW_WIKI_SOURCE', 'DELETE_WIKI_PAGE'],
        disabled: ['VIEW_WIKI_SOURCE', 'DELETE_WIKI_PAGE'],
      },
      {
        name: 'the owner has no wiki, on a page named in the URL',
        input: { ...NO_WIKI, currentWikiPageId: SUBPAGE_ID },
        visible: [
          'EDIT_WIKI_PAGE',
          'VIEW_WIKI_SOURCE',
          'ADD_WIKI_SUBPAGE',
          'DELETE_WIKI_PAGE',
        ],
        disabled: ['VIEW_WIKI_SOURCE'],
      },
      {
        name: 'the root page is being created',
        input: { isCreatingRootPage: true },
        visible: ALL_ACTIONS,
        disabled: ['EDIT_WIKI_PAGE'],
      },
      {
        name: 'a subpage is being created',
        input: { isCreatingSubpage: true },
        visible: ALL_ACTIONS,
        disabled: ['ADD_WIKI_SUBPAGE'],
      },
    ])('when $name', ({ input, visible, disabled }) => {
      const states = getWikiPageActionStates({ ...SETTLED, ...input })
      expect(getVisible(input)).toEqual(visible)
      expect(visible.filter(name => states[name].disabled)).toEqual(disabled)
    })

    test.each([
      [EntityType.project, 'This Project has no wiki.'],
      [EntityType.folder, 'This Folder has no wiki.'],
    ])(
      'on a %s without a wiki, says why Wiki Source is disabled',
      (entityType, tooltipText) => {
        const states = getWikiPageActionStates({
          ...SETTLED,
          entityType,
          rootWikiPageId: null,
          currentWikiPageId: undefined,
        })
        expect(states.VIEW_WIKI_SOURCE).toMatchObject({
          disabled: true,
          tooltipText,
        })
      },
    )

    test('gives no reason while the root page is loading', () => {
      const states = getWikiPageActionStates({
        ...SETTLED,
        rootWikiPageId: undefined,
        currentWikiPageId: undefined,
      })
      expect(states.VIEW_WIKI_SOURCE.tooltipText).toBeUndefined()
    })
  })
})
