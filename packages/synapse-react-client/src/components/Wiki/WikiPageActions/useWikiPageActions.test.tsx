import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { MOCK_FILE_ENTITY_ID } from '@/mocks/entity/mockFileEntity'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import {
  MOCK_WIKI_ETAG,
  mockEntityRootWikiPage,
  mockEntityWikiPage,
} from '@/mocks/mockWiki'
import { getWikiHeaderTreeHandler } from '@/mocks/msw/handlers/wikiHandlers'
import { server } from '@/mocks/msw/server'
import { getLocationTracker } from '@/testutils/LocationTracker'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  createIsEditingStore,
  IsEditingStore,
} from '@/utils/context/GlobalIsEditingContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType, V2WikiHeader } from '@sage-bionetworks/synapse-client'
import { ObjectType, WikiPage } from '@sage-bionetworks/synapse-types'
import {
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import {
  ENTER_PAGE_TITLE,
  ERROR_PAGE_CREATION_FAILED,
} from './AddWikiSubpageDialog'
import { INSERT_MENU_LABEL } from '@/components/WikiMarkdownEditor/widgets/WikiWidgetInsertMenu'
import { EDIT_WIKI_TITLE } from '@/components/WikiMarkdownEditor/WikiMarkdownEditor'
import {
  CONFIRM_DELETE_PAGE_TITLE,
  CONFIRM_DELETE_PAGES_TITLE,
  DELETE_WIKI_PAGE_CONFIRMATION_MESSAGE,
  WIKI_DELETED_MESSAGE,
} from './DeleteWikiPageDialog'
import {
  NEW_ROOT_WIKI_PAGE_TITLE,
  useWikiPageActions,
  UseWikiPageActionsOptions,
} from './useWikiPageActions'
import {
  WIKI_PAGE_ACTION_TEXT,
  WikiPageActionName,
  WikiPagePermissions,
} from './wikiPageActionStates'
import { WIKI_SOURCE_TITLE } from './WikiSourceDialog'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ENTITY_WIKI_PATH = `${REPO}/repo/v1/entity/:ownerId`
const ROOT_ID = mockEntityRootWikiPage.id
const SUBPAGE_ID = mockEntityWikiPage.id
const OWNER_WITHOUT_WIKI = 'syn404'
const CREATED_PAGE_ID = '5000'

const ALL_PERMISSIONS: WikiPagePermissions = {
  canEdit: true,
  canCertifiedUserEdit: true,
  canDelete: true,
}

const getWikiPagePath = (wikiPageId?: string) =>
  wikiPageId ? `/pages/${wikiPageId}` : '/pages'

/** Where the hook's host is before any action navigates */
const START_PATH = '/start'
const { getLocation, LocationTracker } = getLocationTracker()

/** The app's context and a router whose location {@link getLocation} reads */
function createRouterWrapper(isEditingStore?: IsEditingStore) {
  const { wrapperFn: ContextWrapper, queryClient } =
    createWrapperAndQueryClient(undefined, isEditingStore)
  function RouterWrapper({ children }: { children?: ReactNode }) {
    return (
      <ContextWrapper>
        <MemoryRouter initialEntries={[START_PATH]}>
          {children}
          <LocationTracker />
        </MemoryRouter>
      </ContextWrapper>
    )
  }
  return { wrapperFn: RouterWrapper, queryClient }
}

function getOptions(
  overrides: Partial<UseWikiPageActionsOptions> = {},
): UseWikiPageActionsOptions {
  return {
    wikiPage: {
      ownerObjectType: ObjectType.ENTITY,
      ownerObjectId: MOCK_FILE_ENTITY_ID,
    },
    entityType: EntityType.project,
    permissions: ALL_PERMISSIONS,
    getWikiPagePath,
    ...overrides,
  }
}

const subpage = {
  ownerObjectType: ObjectType.ENTITY,
  ownerObjectId: MOCK_FILE_ENTITY_ID,
  wikiPageId: SUBPAGE_ID,
} as const

/** The actions once every request they depend on has been answered. */
async function getSettledActions(options: UseWikiPageActionsOptions) {
  const { wrapperFn, queryClient } = createRouterWrapper()
  const { result } = renderHook(() => useWikiPageActions(options), {
    wrapper: wrapperFn,
  })
  await waitFor(() => expect(queryClient.isFetching()).toBe(0))
  return result.current.actions
}

/** A host that offers the actions as a row of buttons. */
function ActionBar(props: UseWikiPageActionsOptions) {
  const { actions, dialogs, isReorderingPages, stopReorderingPages } =
    useWikiPageActions(props)
  return (
    <>
      {Object.entries(actions)
        .filter(([, action]) => action.visible)
        .map(([name, action]) => (
          <button
            key={name}
            disabled={action.disabled}
            title={action.tooltipText}
            onClick={action.onClick}
          >
            {action.text}
          </button>
        ))}
      {isReorderingPages && (
        <button onClick={stopReorderingPages}>Stop reordering</button>
      )}
      {dialogs}
    </>
  )
}

function renderActionBar(overrides: Partial<UseWikiPageActionsOptions> = {}) {
  const isEditingStore = createIsEditingStore()
  const user = userEvent.setup()
  const { wrapperFn, queryClient } = createRouterWrapper(isEditingStore)
  render(<ActionBar {...getOptions(overrides)} />, { wrapper: wrapperFn })
  return { user, isEditingStore, queryClient }
}

async function clickAction(user: UserEvent, name: WikiPageActionName) {
  const button = await screen.findByRole('button', {
    name: WIKI_PAGE_ACTION_TEXT[name],
  })
  await waitFor(() => expect(button).toBeEnabled())
  await user.click(button)
}

type RecordedRequest = { path: string; body?: unknown }

/** Records page deletions and answers them, leaving the shared mock pages as they are. */
function recordDeletions() {
  const deletions: RecordedRequest[] = []
  server.use(
    http.delete(`${ENTITY_WIKI_PATH}/wiki2/:wikiId`, ({ request }) => {
      deletions.push({ path: new URL(request.url).pathname })
      return new HttpResponse(null, { status: 200 })
    }),
  )
  return deletions
}

/** Records page creations and answers them with a page with ID {@link CREATED_PAGE_ID}. */
function recordCreations() {
  const creations: RecordedRequest[] = []
  server.use(
    http.post<{ ownerId: string }, WikiPage>(
      `${ENTITY_WIKI_PATH}/wiki`,
      async ({ request }) => {
        const body = await request.json()
        creations.push({ path: new URL(request.url).pathname, body })
        const now = new Date().toISOString()
        const created: WikiPage = {
          ...body,
          id: CREATED_PAGE_ID,
          etag: MOCK_WIKI_ETAG,
          createdOn: now,
          createdBy: '1',
          modifiedOn: now,
          modifiedBy: '1',
        }
        server.use(
          http.get(`${ENTITY_WIKI_PATH}/wiki/${CREATED_PAGE_ID}`, () =>
            HttpResponse.json(created),
          ),
        )
        return HttpResponse.json(created, { status: 201 })
      },
    ),
  )
  return creations
}

describe('useWikiPageActions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // Which action is shown and enabled in which state is covered by getWikiPageActionStates' tests; these check that the
  // hook gives it the root page, the page on screen and the page tree
  describe('which actions are offered', () => {
    test('offers every action, enabled, once the root page and the page tree are read', async () => {
      const actions = await getSettledActions(getOptions())
      for (const [name, action] of Object.entries(actions)) {
        expect(action).toMatchObject({
          visible: true,
          disabled: false,
          text: WIKI_PAGE_ACTION_TEXT[name as WikiPageActionName],
        })
      }
    })

    test('does not offer Edit Wiki Page Order when the wiki has one page', async () => {
      server.use(getWikiHeaderTreeHandler(REPO, [{ id: ROOT_ID, title: '' }]))
      const actions = await getSettledActions(getOptions())
      expect(actions.REORDER_WIKI_SUBPAGES.visible).toBe(false)
    })

    test('on an owner without a wiki, disables Wiki Source and says why, and lets editors create the wiki', async () => {
      const actions = await getSettledActions(
        getOptions({
          wikiPage: {
            ownerObjectType: ObjectType.ENTITY,
            ownerObjectId: OWNER_WITHOUT_WIKI,
          },
        }),
      )
      expect(actions.VIEW_WIKI_SOURCE).toMatchObject({
        disabled: true,
        tooltipText: 'This Project has no wiki.',
      })
      expect(actions.EDIT_WIKI_PAGE.disabled).toBe(false)
      expect(actions.ADD_WIKI_SUBPAGE.visible).toBe(false)
      expect(actions.REORDER_WIKI_SUBPAGES.visible).toBe(false)
    })

    test('offers nothing on a link, which shows its target’s wiki', async () => {
      const actions = await getSettledActions(
        getOptions({ entityType: EntityType.link }),
      )
      Object.values(actions).forEach(action =>
        expect(action.visible).toBe(false),
      )
    })

    test('looks nothing up while disabled', async () => {
      const wikiRequests: string[] = []
      server.use(
        http.get(`${ENTITY_WIKI_PATH}/*`, ({ request }) => {
          wikiRequests.push(new URL(request.url).pathname)
        }),
      )
      await getSettledActions(getOptions({ enabled: false }))
      expect(wikiRequests).toEqual([])
    })
  })

  describe('Edit Wiki', () => {
    test('edits the page on screen and saves it', async () => {
      const updates: RecordedRequest[] = []
      // Answered here, so the shared mock page keeps its markdown for the other tests
      server.use(
        http.put(`${ENTITY_WIKI_PATH}/wiki/:wikiId`, async ({ request }) => {
          const body = await request.json()
          updates.push({ path: new URL(request.url).pathname, body })
          return HttpResponse.json(body)
        }),
      )
      const { user, isEditingStore } = renderActionBar({ wikiPage: subpage })

      await clickAction(user, 'EDIT_WIKI_PAGE')

      const markdown = await screen.findByRole('textbox', { name: 'markdown' })
      expect(markdown).toHaveValue(mockEntityWikiPage.markdown)
      expect(isEditingStore.getSnapshot()).toBe(true)
      // The editor offers the wiki's widgets
      expect(
        screen.getByRole('button', { name: INSERT_MENU_LABEL }),
      ).toBeVisible()
      await user.type(markdown, ' More.')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() =>
        expect(
          screen.queryByRole('textbox', { name: 'markdown' }),
        ).not.toBeInTheDocument(),
      )
      expect(updates).toHaveLength(1)
      expect(updates[0]).toMatchObject({
        path: `/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki/${SUBPAGE_ID}`,
        body: {
          id: SUBPAGE_ID,
          markdown: `${mockEntityWikiPage.markdown} More.`,
        },
      })
      expect(isEditingStore.getSnapshot()).toBe(false)
    })

    test('edits the root page when the page on screen is the root', async () => {
      const { user } = renderActionBar()

      await clickAction(user, 'EDIT_WIKI_PAGE')

      expect(
        await screen.findByRole('textbox', { name: 'markdown' }),
      ).toHaveValue(mockEntityRootWikiPage.markdown)
      // A root page has no title to edit
      expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull()
    })

    test('creates an empty root page first when the owner has no wiki', async () => {
      const creations = recordCreations()
      const { user } = renderActionBar({
        wikiPage: {
          ownerObjectType: ObjectType.ENTITY,
          ownerObjectId: OWNER_WITHOUT_WIKI,
        },
      })

      await clickAction(user, 'EDIT_WIKI_PAGE')

      expect(
        await screen.findByRole('textbox', { name: 'markdown' }),
      ).toHaveValue('')
      expect(creations).toEqual([
        {
          path: `/repo/v1/entity/${OWNER_WITHOUT_WIKI}/wiki`,
          body: { title: '', markdown: '', attachmentFileHandleIds: [] },
        },
      ])
    })

    test('says why the root page could not be created', async () => {
      server.use(
        http.post(`${ENTITY_WIKI_PATH}/wiki`, () =>
          HttpResponse.json(
            { reason: 'You may not create a wiki here.' },
            { status: 403 },
          ),
        ),
      )
      const { user } = renderActionBar({
        wikiPage: {
          ownerObjectType: ObjectType.ENTITY,
          ownerObjectId: OWNER_WITHOUT_WIKI,
        },
      })

      await clickAction(user, 'EDIT_WIKI_PAGE')

      await waitFor(() =>
        expect(displayToast).toHaveBeenCalledWith(
          'You may not create a wiki here.',
          'danger',
        ),
      )
      expect(
        screen.queryByRole('textbox', { name: 'markdown' }),
      ).not.toBeInTheDocument()
    })

    test('says why the page could not be read', async () => {
      server.use(
        http.get(`${ENTITY_WIKI_PATH}/wiki/:wikiId`, () =>
          HttpResponse.json(
            { reason: 'The wiki page does not exist.' },
            { status: 404 },
          ),
        ),
      )
      const { user } = renderActionBar({ wikiPage: subpage })

      await clickAction(user, 'EDIT_WIKI_PAGE')

      const dialog = await screen.findByRole('dialog', {
        name: EDIT_WIKI_TITLE,
      })
      expect(
        await within(dialog).findByText('The wiki page does not exist.'),
      ).toBeVisible()
      expect(
        within(dialog).queryByRole('textbox', { name: 'markdown' }),
      ).not.toBeInTheDocument()
    })

    test('offers Delete Page in the editor only to a user who may delete', async () => {
      const { user } = renderActionBar({
        wikiPage: subpage,
        permissions: { ...ALL_PERMISSIONS, canDelete: false },
      })

      await clickAction(user, 'EDIT_WIKI_PAGE')

      await screen.findByRole('textbox', { name: 'markdown' })
      expect(
        screen.queryByRole('button', { name: 'Delete Page' }),
      ).not.toBeInTheDocument()
    })

    test('deleting from the editor keeps the editing state until the deletion is confirmed', async () => {
      const deletions = recordDeletions()
      const { user, isEditingStore } = renderActionBar({ wikiPage: subpage })
      await clickAction(user, 'EDIT_WIKI_PAGE')
      await screen.findByRole('textbox', { name: 'markdown' })

      await user.click(screen.getByRole('button', { name: 'Delete Page' }))
      let confirmDialog = await screen.findByRole('dialog', {
        name: CONFIRM_DELETE_PAGES_TITLE,
      })
      expect(isEditingStore.getSnapshot()).toBe(true)
      await user.click(
        within(confirmDialog).getByRole('button', { name: 'Cancel' }),
      )

      await waitFor(() =>
        expect(
          screen.queryByRole('dialog', { name: CONFIRM_DELETE_PAGES_TITLE }),
        ).not.toBeInTheDocument(),
      )
      expect(screen.getByRole('textbox', { name: 'markdown' })).toBeVisible()
      expect(isEditingStore.getSnapshot()).toBe(true)
      expect(deletions).toHaveLength(0)

      await user.click(screen.getByRole('button', { name: 'Delete Page' }))
      confirmDialog = await screen.findByRole('dialog', {
        name: CONFIRM_DELETE_PAGES_TITLE,
      })
      const deleteButton = within(confirmDialog).getByRole('button', {
        name: 'Delete',
      })
      await waitFor(() => expect(deleteButton).toBeEnabled())
      await user.click(deleteButton)

      await waitFor(() =>
        expect(getLocation().pathname).toBe(getWikiPagePath(ROOT_ID)),
      )
      expect(isEditingStore.getSnapshot()).toBe(false)
      expect(deletions).toEqual([
        {
          path: `/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki2/${SUBPAGE_ID}`,
        },
      ])
      await waitFor(() =>
        expect(
          screen.queryByRole('textbox', { name: 'markdown' }),
        ).not.toBeInTheDocument(),
      )
    })

    test("previews the page's headings as the wiki page shows them", async () => {
      const { user } = renderActionBar({ wikiPage: subpage })
      await clickAction(user, 'EDIT_WIKI_PAGE')
      const markdownField = await screen.findByRole('textbox', {
        name: 'markdown',
      })
      await user.clear(markdownField)
      await user.type(markdownField, '## A section')

      await user.click(screen.getByRole('tab', { name: 'PREVIEW' }))

      expect(
        await screen.findByRole('heading', { level: 2, name: 'A section' }),
      ).not.toHaveClass('MuiTypography-root')
    })
  })

  describe('Wiki Source', () => {
    test("shows the page's markdown until closed", async () => {
      const { user } = renderActionBar({ wikiPage: subpage })

      await clickAction(user, 'VIEW_WIKI_SOURCE')

      const dialog = await screen.findByRole('dialog', {
        name: WIKI_SOURCE_TITLE,
      })
      expect(
        await within(dialog).findByText(mockEntityWikiPage.markdown),
      ).toBeVisible()
      expect(within(dialog).queryByRole('textbox')).toBeNull()
      await user.click(within(dialog).getByRole('button', { name: 'OK' }))
      await waitFor(() => expect(dialog).not.toBeInTheDocument())
    })

    test('says why the page could not be read', async () => {
      server.use(
        http.get(`${ENTITY_WIKI_PATH}/wiki/:wikiId`, () =>
          HttpResponse.json(
            { reason: 'The wiki page does not exist.' },
            { status: 404 },
          ),
        ),
      )
      const { user } = renderActionBar({ wikiPage: subpage })

      await clickAction(user, 'VIEW_WIKI_SOURCE')

      const dialog = await screen.findByRole('dialog', {
        name: WIKI_SOURCE_TITLE,
      })
      expect(
        await within(dialog).findByText('The wiki page does not exist.'),
      ).toBeVisible()
    })
  })

  describe('Add Wiki Subpage', () => {
    test('creates a subpage of the page on screen with the title the user enters, and goes to it', async () => {
      const creations = recordCreations()
      const { user } = renderActionBar()

      await clickAction(user, 'ADD_WIKI_SUBPAGE')

      const dialog = await screen.findByRole('dialog', {
        name: ENTER_PAGE_TITLE,
      })
      const ok = within(dialog).getByRole('button', { name: 'OK' })
      expect(ok).toBeDisabled()
      await user.type(
        within(dialog).getByRole('textbox', { name: ENTER_PAGE_TITLE }),
        'Methods',
      )
      await user.click(ok)

      await waitFor(() =>
        expect(getLocation().pathname).toBe(getWikiPagePath(CREATED_PAGE_ID)),
      )
      expect(creations).toEqual([
        {
          path: `/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki`,
          body: {
            title: 'Methods',
            parentWikiId: ROOT_ID,
            markdown: '',
            attachmentFileHandleIds: [],
          },
        },
      ])
      expect(displayToast).toHaveBeenCalledWith(
        "'Methods' Page Added",
        'success',
      )
      await waitFor(() => expect(dialog).not.toBeInTheDocument())
    })

    test('says when the page could not be created, and stays open', async () => {
      server.use(
        http.post(`${ENTITY_WIKI_PATH}/wiki`, () =>
          HttpResponse.json(
            { reason: 'A page with that title already exists.' },
            { status: 409 },
          ),
        ),
      )
      const { user } = renderActionBar({ wikiPage: subpage })

      await clickAction(user, 'ADD_WIKI_SUBPAGE')
      const dialog = await screen.findByRole('dialog', {
        name: ENTER_PAGE_TITLE,
      })
      await user.type(
        within(dialog).getByRole('textbox', { name: ENTER_PAGE_TITLE }),
        'Methods{Enter}',
      )

      expect(
        await within(dialog).findByText(
          'Page creation failed. Please try again: A page with that title already exists.',
        ),
      ).toBeVisible()
      expect(getLocation().pathname).toBe(START_PATH)
    })

    describe('on a page named in the URL of an owner without a root page', () => {
      const pageOfOwnerWithoutWiki = {
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: OWNER_WITHOUT_WIKI,
        wikiPageId: '1',
      } as const

      test('creates the root page, without asking for a title, and goes to it', async () => {
        const creations = recordCreations()
        const { user } = renderActionBar({ wikiPage: pageOfOwnerWithoutWiki })

        await clickAction(user, 'ADD_WIKI_SUBPAGE')

        await waitFor(() =>
          expect(getLocation().pathname).toBe(getWikiPagePath(CREATED_PAGE_ID)),
        )
        expect(
          screen.queryByRole('dialog', { name: ENTER_PAGE_TITLE }),
        ).not.toBeInTheDocument()
        expect(creations).toEqual([
          {
            path: `/repo/v1/entity/${OWNER_WITHOUT_WIKI}/wiki`,
            body: {
              title: NEW_ROOT_WIKI_PAGE_TITLE,
              markdown: '',
              attachmentFileHandleIds: [],
            },
          },
        ])
      })

      test('says why the root page could not be created', async () => {
        server.use(
          http.post(`${ENTITY_WIKI_PATH}/wiki`, () =>
            HttpResponse.json(
              { reason: 'You may not create a wiki here.' },
              { status: 403 },
            ),
          ),
        )
        const { user } = renderActionBar({ wikiPage: pageOfOwnerWithoutWiki })

        await clickAction(user, 'ADD_WIKI_SUBPAGE')

        await waitFor(() =>
          expect(displayToast).toHaveBeenCalledWith(
            `${ERROR_PAGE_CREATION_FAILED}: You may not create a wiki here.`,
            'danger',
          ),
        )
        expect(
          screen.queryByRole('dialog', { name: ENTER_PAGE_TITLE }),
        ).not.toBeInTheDocument()
        expect(getLocation().pathname).toBe(START_PATH)
      })
    })
  })

  describe('Edit Wiki Page Order', () => {
    test('starts reordering, until the host stops it', async () => {
      const { user } = renderActionBar()

      await clickAction(user, 'REORDER_WIKI_SUBPAGES')
      await user.click(screen.getByRole('button', { name: 'Stop reordering' }))

      expect(
        screen.queryByRole('button', { name: 'Stop reordering' }),
      ).not.toBeInTheDocument()
    })
  })

  describe('Delete Wiki Page', () => {
    async function confirmDeletion(user: UserEvent, dialog: HTMLElement) {
      const deleteButton = within(dialog).getByRole('button', {
        name: 'Delete',
      })
      await waitFor(() => expect(deleteButton).toBeEnabled())
      await user.click(deleteButton)
    }

    test('asks plainly when the wiki has only this page, then deletes it and goes to the wiki', async () => {
      server.use(getWikiHeaderTreeHandler(REPO, [{ id: ROOT_ID, title: '' }]))
      const deletions = recordDeletions()
      const { user } = renderActionBar()

      await clickAction(user, 'DELETE_WIKI_PAGE')

      const dialog = await screen.findByRole('dialog', {
        name: CONFIRM_DELETE_PAGE_TITLE,
      })
      expect(
        await within(dialog).findByText(DELETE_WIKI_PAGE_CONFIRMATION_MESSAGE),
      ).toBeVisible()
      await confirmDeletion(user, dialog)

      await waitFor(() =>
        expect(getLocation().pathname).toBe(getWikiPagePath(undefined)),
      )
      expect(deletions).toEqual([
        { path: `/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki2/${ROOT_ID}` },
      ])
      expect(displayToast).toHaveBeenCalledWith(WIKI_DELETED_MESSAGE, 'info')
    })

    test('lists the root page, shown as the root wiki, with every page beneath it', async () => {
      const headers: V2WikiHeader[] = [
        { id: ROOT_ID, title: '' },
        { id: SUBPAGE_ID, title: 'Methods', parentId: ROOT_ID },
        { id: '129', title: 'Protocols', parentId: SUBPAGE_ID },
        { id: '130', title: 'Results', parentId: ROOT_ID },
      ]
      server.use(getWikiHeaderTreeHandler(REPO, headers))
      const deletions = recordDeletions()
      const { user } = renderActionBar()

      await clickAction(user, 'DELETE_WIKI_PAGE')

      const dialog = await screen.findByRole('dialog', {
        name: CONFIRM_DELETE_PAGES_TITLE,
      })
      expect(
        await within(dialog).findByText(
          'Are you sure you want to delete the wiki page "(the root wiki)" and all subpages?',
        ),
      ).toBeVisible()
      const rootItem = within(dialog).getAllByRole('listitem')[0]
      expect(rootItem).toHaveTextContent(/^\(the root wiki\)/)
      const methods = within(rootItem)
        .getAllByRole('listitem')
        .find(item => item.firstChild?.textContent === 'Methods')!
      expect(within(methods).getByRole('listitem')).toHaveTextContent(
        'Protocols',
      )
      expect(within(rootItem).getAllByRole('listitem')).toHaveLength(3)
      await confirmDeletion(user, dialog)

      await waitFor(() =>
        expect(getLocation().pathname).toBe(getWikiPagePath(undefined)),
      )
      expect(deletions).toHaveLength(1)
    })

    test('lists only the subpage and the pages beneath it, deletes them, then goes to its parent', async () => {
      server.use(
        getWikiHeaderTreeHandler(REPO, [
          { id: ROOT_ID, title: '' },
          {
            id: SUBPAGE_ID,
            title: mockEntityWikiPage.title,
            parentId: ROOT_ID,
          },
          { id: '129', title: 'Protocols', parentId: SUBPAGE_ID },
          { id: '130', title: 'Results', parentId: ROOT_ID },
        ]),
      )
      const deletions = recordDeletions()
      const { user, queryClient } = renderActionBar({ wikiPage: subpage })
      const childPageKey = MOCK_CONTEXT_VALUE.keyFactory.getWikiPageQueryKey({
        ...subpage,
        wikiPageId: '129',
      })
      const siblingPageKey = MOCK_CONTEXT_VALUE.keyFactory.getWikiPageQueryKey({
        ...subpage,
        wikiPageId: '130',
      })
      queryClient.setQueryData(childPageKey, { id: '129' })
      queryClient.setQueryData(siblingPageKey, { id: '130' })

      await clickAction(user, 'DELETE_WIKI_PAGE')

      const dialog = await screen.findByRole('dialog', {
        name: CONFIRM_DELETE_PAGES_TITLE,
      })
      expect(
        await within(dialog).findByText(
          `Are you sure you want to delete the wiki page "${mockEntityWikiPage.title}" and all subpages?`,
        ),
      ).toBeVisible()
      expect(
        within(dialog)
          .getAllByRole('listitem')
          .map(item => item.textContent),
      ).toEqual([`${mockEntityWikiPage.title}Protocols`, 'Protocols'])
      await confirmDeletion(user, dialog)

      await waitFor(() =>
        expect(getLocation().pathname).toBe(getWikiPagePath(ROOT_ID)),
      )
      expect(deletions).toEqual([
        {
          path: `/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki2/${SUBPAGE_ID}`,
        },
      ])
      // The repository deleted the page beneath it too
      await waitFor(() =>
        expect(queryClient.getQueryData(childPageKey)).toBeUndefined(),
      )
      expect(queryClient.getQueryData(siblingPageKey)).toEqual({ id: '130' })
    })

    test('deletes nothing when the user cancels', async () => {
      const deletions = recordDeletions()
      const { user } = renderActionBar({ wikiPage: subpage })

      await clickAction(user, 'DELETE_WIKI_PAGE')
      const dialog = await screen.findByRole('dialog', {
        name: CONFIRM_DELETE_PAGES_TITLE,
      })
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

      await waitFor(() => expect(dialog).not.toBeInTheDocument())
      expect(deletions).toHaveLength(0)
      expect(getLocation().pathname).toBe(START_PATH)
    })

    test('says why the page could not be deleted, and stays on it', async () => {
      server.use(
        http.delete(`${ENTITY_WIKI_PATH}/wiki2/:wikiId`, () =>
          HttpResponse.json(
            { reason: 'The wiki page could not be deleted.' },
            { status: 400 },
          ),
        ),
      )
      const { user } = renderActionBar({ wikiPage: subpage })

      await clickAction(user, 'DELETE_WIKI_PAGE')
      const dialog = await screen.findByRole('dialog', {
        name: CONFIRM_DELETE_PAGES_TITLE,
      })
      await confirmDeletion(user, dialog)

      expect(
        await within(dialog).findByText('The wiki page could not be deleted.'),
      ).toBeVisible()
      expect(getLocation().pathname).toBe(START_PATH)
    })

    test('says why the pages to delete could not be read, and deletes nothing', async () => {
      server.use(
        http.get(`${ENTITY_WIKI_PATH}/wikiheadertree2`, () =>
          HttpResponse.json(
            { reason: 'The wiki could not be read.' },
            { status: 404 },
          ),
        ),
      )
      const deletions = recordDeletions()
      const { user } = renderActionBar({ wikiPage: subpage })

      await clickAction(user, 'DELETE_WIKI_PAGE')

      const dialog = await screen.findByRole('dialog', {
        name: CONFIRM_DELETE_PAGE_TITLE,
      })
      expect(
        await within(dialog).findByText('The wiki could not be read.'),
      ).toBeVisible()
      expect(
        within(dialog).getByRole('button', { name: 'Delete' }),
      ).toBeDisabled()
      expect(deletions).toHaveLength(0)
    })
  })
})
