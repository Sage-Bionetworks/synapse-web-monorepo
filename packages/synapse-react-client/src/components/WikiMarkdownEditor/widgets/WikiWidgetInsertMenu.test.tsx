import { mockEntityWikiPage } from '@/mocks/mockWiki'
import { mockEntityWikiPageKey } from '@/mocks/mockWikiPageKey'
import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { server } from '@/mocks/msw/server'
import { mockUserBundle } from '@/mocks/user/mock_user_profile'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import { USER_BUNDLE, WIKI_PAGE_ID } from '@/utils/APIConstants'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { ObjectType, WikiPage } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { lazy, Suspense } from 'react'
import { EDIT_WIKI_TITLE, WikiMarkdownEditor } from '../WikiMarkdownEditor'
import type {
  WikiWidgetDialogProps,
  WikiWidgetRegistration,
} from './WikiWidgetDialogProps'
import {
  AT_INSERT_MENU_LABEL,
  AT_INSERT_MENU_TOOLTIP,
  EDIT_WIDGET_LABEL,
  INSERT_MENU_LABEL,
  USER_MENU_ITEM,
  WIKI_DIRECT_INSERTS,
  WIKI_WIDGET_SHORTCUTS,
  WikiWidgetInsertMenu,
} from './WikiWidgetInsertMenu'
import {
  findEditableWidget,
  findWidgetRegistration,
  WIKI_WIDGET_REGISTRY,
} from './wikiWidgetRegistry'
import { PREVIEW_WIDGET_TITLE } from './dialogs/PreviewWidgetDialog'
import { QUERY_TABLE_WIDGET_TITLE } from './dialogs/QueryTableWidgetDialog'
import { SUPER_TABLE_WIDGET_TITLE } from './dialogs/SuperTableWidgetDialog'
import { SYNAPSE_TABLE_WIDGET_TITLE } from './dialogs/SynapseTableWidgetDialog'
import { TEAM_BADGE_TITLE } from './dialogs/TeamBadgeWidgetDialog'

const wikiPage: WikiPageReference = {
  ownerObjectType: ObjectType.ENTITY,
  ownerObjectId: mockEntityWikiPageKey.ownerObjectId,
  wikiPageId: mockEntityWikiPage.id,
}

/** The dialogs titled differently from their registration's menu label, as SynapseWebClient titled them */
const DIALOG_TITLE_BY_WIDGET_TYPE: Record<string, string> = {
  evalsubmit: 'Submit to Evaluation Queue',
  badge: TEAM_BADGE_TITLE,
  members: 'Team Members',
  preview: PREVIEW_WIDGET_TITLE,
  synapsetable: SYNAPSE_TABLE_WIDGET_TITLE,
  querytable: QUERY_TABLE_WIDGET_TITLE,
  supertable: SUPER_TABLE_WIDGET_TITLE,
}

const SAVED_ATTACHMENT_IDS = ['222', '333']
const FAKE_ATTACHMENTS = { added: ['111'], removed: ['222'] }

// Shows what the menu opened it with, and applies fixed markup with attachment changes
function FakeImageDialog(props: WikiWidgetDialogProps) {
  const { widgetType, initialParams, onApply, onCancel } = props
  return (
    <dialog open aria-label="Fake image">
      <p>widgetType: {widgetType}</p>
      <p>params: {JSON.stringify(initialParams ?? null)}</p>
      <button
        onClick={() => onApply('${image?fileName=a%2Epng}', FAKE_ATTACHMENTS)}
      >
        Apply
      </button>
      <button onClick={onCancel}>Cancel</button>
    </dialog>
  )
}

const FAKE_IMAGE_REGISTRATION: WikiWidgetRegistration = {
  label: 'Image',
  menu: 'insert',
  menuOrder: 8,
  Dialog: lazy(() => Promise.resolve({ default: FakeImageDialog })),
  alsoEdits: ['youtube'],
}

const FAKE_REGISTRY: Record<string, WikiWidgetRegistration> = {
  image: FAKE_IMAGE_REGISTRATION,
}

type RenderMenuProps = {
  initialText: string
  registry?: Record<string, WikiWidgetRegistration>
}

function renderMenu({ initialText, registry }: RenderMenuProps) {
  const user = userEvent.setup()
  const onCancel = vi.fn()
  const wrapper = createWrapperAndQueryClient()
  const page: WikiPage = {
    ...mockEntityWikiPage,
    markdown: initialText,
    attachmentFileHandleIds: SAVED_ATTACHMENT_IDS,
  }
  render(
    <WikiMarkdownEditor
      open
      ownerObjectType={ObjectType.ENTITY}
      ownerObjectId={wikiPage.ownerObjectId}
      wikiPage={page}
      onCancel={onCancel}
      insertMenu={<WikiWidgetInsertMenu registry={registry} />}
    />,
    { wrapper: wrapper.wrapperFn },
  )
  const textarea = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: 'markdown',
  })
  return { user, textarea, onCancel, queryClient: wrapper.queryClient }
}

async function openMenu(user: UserEvent, name: string) {
  await user.click(await screen.findByRole('button', { name }))
  return screen.findByRole('menu')
}

function menuLabels(menu: HTMLElement) {
  return within(menu)
    .getAllByRole('menuitem')
    .map(item => item.textContent)
}

/** Waits until every widget dialog has closed, leaving only the editor */
async function waitForOnlyTheEditor() {
  await waitFor(() =>
    expect(screen.getByRole('dialog')).toHaveAccessibleName(EDIT_WIKI_TITLE),
  )
}

function enableUnreleasedWidgets() {
  server.use(
    getFeatureFlagsOverride({
      portalOrigin: getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT),
      overrides: { [FeatureFlagEnum.ADD_WIKI_WIDGETS]: true },
    }),
  )
}

function signInAsACTMember() {
  server.use(
    http.get(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${USER_BUNDLE}`,
      () => HttpResponse.json({ ...mockUserBundle, isACTMember: true }),
    ),
  )
}

/** Records the pages the editor saves and lets the default handler answer */
function recordSavedPages() {
  const saved: WikiPage[] = []
  server.use(
    http.put(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${WIKI_PAGE_ID(
        ObjectType.ENTITY,
        ':ownerObjectId',
        ':wikiPageId',
      )}`,
      async ({ request }) => {
        saved.push((await request.clone().json()) as WikiPage)
      },
    ),
  )
  return saved
}

const INSERT_MENU_FOR_EVERYONE = [
  'Attachment',
  'Button Link',
  'Collapsible Section (Details/Summary)',
  'Entity List',
  'File Preview',
  'Genome Browser',
  'Image',
  'Join Team Button',
  'Leaderboard',
  'Link',
  'Provenance Graph',
  'Reference',
  'Simple Plot',
  'Submit to Evaluation',
  'Table: Paste tabular data',
  'Table: Query on a Synapse Table/View',
  'Table of Contents',
  'Team Badge',
  'Team Member Count',
  'Team Members List',
  'User',
  'Video',
]

describe('WikiWidgetInsertMenu', () => {
  describe('menus', () => {
    test('lists the Insert menu in SynapseWebClient order, without hidden or ACT-only items', async () => {
      const { user, queryClient } = renderMenu({ initialText: '' })

      const menu = await openMenu(user, INSERT_MENU_LABEL)
      // Once the ACT membership has loaded, its items are not merely not shown yet
      await waitFor(() => expect(queryClient.isFetching()).toBe(0))

      expect(menuLabels(menu)).toEqual(INSERT_MENU_FOR_EVERYONE)
    })

    test('lists the Intended Data Use Report after Image for ACT members', async () => {
      signInAsACTMember()
      const { user } = renderMenu({ initialText: '' })

      const menu = await openMenu(user, INSERT_MENU_LABEL)

      await within(menu).findByRole('menuitem', {
        name: 'Intended Data Use Report',
      })
      const expected = [...INSERT_MENU_FOR_EVERYONE]
      expected.splice(
        expected.indexOf('Image') + 1,
        0,
        'Intended Data Use Report',
      )
      expect(menuLabels(menu)).toEqual(expected)
    })

    test('hides the "@ Insert" menu while ADD_WIKI_WIDGETS is off', async () => {
      const { queryClient } = renderMenu({ initialText: '' })

      // Once the feature flags have loaded, the menu is not merely not shown yet
      await waitFor(() =>
        expect(
          queryClient.getQueryState(
            MOCK_CONTEXT_VALUE.keyFactory.getFeatureFlagQueryKey(),
          )?.status,
        ).toBe('success'),
      )
      expect(
        screen.getByRole('button', { name: INSERT_MENU_LABEL }),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: AT_INSERT_MENU_LABEL }),
      ).not.toBeInTheDocument()
    })

    test('lists the "@ Insert" menu in SynapseWebClient order while ADD_WIKI_WIDGETS is on', async () => {
      enableUnreleasedWidgets()
      const { user } = renderMenu({ initialText: '' })
      expect(
        await screen.findByRole('button', { name: AT_INSERT_MENU_LABEL }),
      ).toHaveAccessibleDescription(AT_INSERT_MENU_TOOLTIP)

      const menu = await openMenu(user, AT_INSERT_MENU_LABEL)

      expect(menuLabels(menu)).toEqual([
        'Challenge Participants List',
        'Challenge Teams List',
        'Cytoscape JS Graph',
        'External Website',
        'Register Challenge Team Button',
        'Synapse API SuperTable',
        'Synapse Form',
        'Tutorial Wizard',
        'Wiki Files Preview',
      ])
    })
  })

  describe('direct inserts', () => {
    test.each([
      ['Table of Contents', '${toc}'],
      [
        'Challenge Participants List',
        '${challengeParticipants?challengeId=123&isInTeam=false}',
      ],
      ['Challenge Teams List', '${challengeTeams?challengeId=123}'],
      [
        'Register Challenge Team Button',
        '${registerChallengeTeam?challengeId=123&buttonText=Register team}',
      ],
      ['Tutorial Wizard', '${tutorial?entityId=syn123&text=Tutorial}'],
      ['Wiki Files Preview', '${wikifilepreview}'],
    ])('%s writes %s at the cursor', async (label, markup) => {
      enableUnreleasedWidgets()
      const { user, textarea } = renderMenu({ initialText: 'abcd' })
      textarea.setSelectionRange(2, 2)
      const menuName =
        WIKI_DIRECT_INSERTS.find(insert => insert.label === label)?.menu ===
        'insert'
          ? INSERT_MENU_LABEL
          : AT_INSERT_MENU_LABEL

      const menu = await openMenu(user, menuName)
      await user.click(within(menu).getByRole('menuitem', { name: label }))

      expect(textarea).toHaveValue(`ab${markup}cd`)
      await waitFor(() => expect(textarea).toHaveFocus())
      expect(textarea.selectionStart).toBe(2 + markup.length)
    })

    test('Intended Data Use Report writes its template for ACT members', async () => {
      signInAsACTMember()
      const { user, textarea } = renderMenu({ initialText: '' })

      const menu = await openMenu(user, INSERT_MENU_LABEL)
      await user.click(
        await within(menu).findByRole('menuitem', {
          name: 'Intended Data Use Report',
        }),
      )

      expect(textarea).toHaveValue('${iduReport?accessRestrictionId=12345}')
    })

    test('User opens the user and team picker', async () => {
      const { user } = renderMenu({ initialText: '' })

      const menu = await openMenu(user, INSERT_MENU_LABEL)
      await user.click(
        within(menu).getByRole('menuitem', { name: USER_MENU_ITEM.label }),
      )

      expect(
        await screen.findByRole('dialog', { name: 'Find User or Team' }),
      ).toBeInTheDocument()
    })
  })

  describe('widget dialogs', () => {
    test("inserts a registered dialog's markup at the cursor", async () => {
      const { user, textarea } = renderMenu({ initialText: 'See .' })
      textarea.setSelectionRange(4, 4)

      const menu = await openMenu(user, INSERT_MENU_LABEL)
      await user.click(
        within(menu).getByRole('menuitem', { name: 'Reference' }),
      )
      await user.type(
        await screen.findByRole('textbox', { name: 'Reference' }),
        'Smith et al. 2019',
      )
      await user.click(screen.getByRole('button', { name: 'Save' }))

      const markup = '${reference?inlineWidget=true&text=Smith et al%2E 2019}'
      expect(textarea).toHaveValue(`See ${markup}.`)
      await waitForOnlyTheEditor()
      await waitFor(() => expect(textarea).toHaveFocus())
      expect(textarea.selectionStart).toBe(4 + markup.length)
    })

    test('saves the attachments a dialog added and removed with the page', async () => {
      const saved = recordSavedPages()
      const { user, textarea } = renderMenu({
        initialText: 'ab',
        registry: FAKE_REGISTRY,
      })
      textarea.setSelectionRange(1, 1)

      const menu = await openMenu(user, INSERT_MENU_LABEL)
      await user.click(within(menu).getByRole('menuitem', { name: 'Image' }))
      const dialog = await screen.findByRole('dialog', { name: 'Fake image' })
      expect(dialog).toHaveTextContent('widgetType: image')
      expect(dialog).toHaveTextContent('params: null')
      await user.click(within(dialog).getByRole('button', { name: 'Apply' }))

      expect(textarea).toHaveValue('a${image?fileName=a%2Epng}b')
      await waitForOnlyTheEditor()
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => expect(saved).toHaveLength(1))
      expect(saved[0]).toMatchObject({
        markdown: 'a${image?fileName=a%2Epng}b',
        attachmentFileHandleIds: ['333', '111'],
      })
    })

    test('leaves the text and attachments alone when the dialog is cancelled', async () => {
      const { user, textarea, onCancel } = renderMenu({
        initialText: 'ab',
        registry: FAKE_REGISTRY,
      })

      const menu = await openMenu(user, INSERT_MENU_LABEL)
      await user.click(within(menu).getByRole('menuitem', { name: 'Image' }))
      await user.click(
        within(
          await screen.findByRole('dialog', { name: 'Fake image' }),
        ).getByRole('button', { name: 'Cancel' }),
      )

      await waitForOnlyTheEditor()
      expect(textarea).toHaveValue('ab')
      // With nothing changed, the editor closes without asking
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(onCancel).toHaveBeenCalledTimes(1)
    })

    test.each(Object.entries(WIKI_WIDGET_REGISTRY))(
      'the %s registration opens its own dialog',
      async (widgetType, registration) => {
        const { Dialog } = registration
        render(
          <Suspense fallback={null}>
            <Dialog
              open
              widgetType={widgetType}
              wikiPage={wikiPage}
              onApply={vi.fn()}
              onCancel={vi.fn()}
            />
          </Suspense>,
          { wrapper: createWrapper() },
        )

        expect(
          await screen.findByRole(
            'dialog',
            {
              name:
                DIALOG_TITLE_BY_WIDGET_TYPE[widgetType] ?? registration.label,
            },
            { timeout: 10_000 },
          ),
        ).toBeInTheDocument()
      },
      15_000,
    )
  })

  describe('toolbar shortcuts', () => {
    const shortcutRegistry: Record<string, WikiWidgetRegistration> =
      Object.fromEntries(
        WIKI_WIDGET_SHORTCUTS.map(({ widgetType }) => [
          widgetType,
          FAKE_IMAGE_REGISTRATION,
        ]),
      )

    test.each(
      WIKI_WIDGET_SHORTCUTS.map(({ widgetType, label }) => [label, widgetType]),
    )(
      '%s opens the %s dialog to insert a widget',
      async (label, widgetType) => {
        const { user } = renderMenu({
          initialText: '',
          registry: shortcutRegistry,
        })

        await user.click(screen.getByRole('button', { name: label }))

        const dialog = await screen.findByRole('dialog', { name: 'Fake image' })
        expect(dialog).toHaveTextContent(`widgetType: ${widgetType}`)
        expect(dialog).toHaveTextContent('params: null')
      },
    )

    test('are offered only for registered widgets', () => {
      renderMenu({ initialText: '', registry: FAKE_REGISTRY })

      expect(
        screen.getByRole('button', { name: 'Insert Image' }),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Insert Video' }),
      ).not.toBeInTheDocument()
    })

    test.each(WIKI_WIDGET_SHORTCUTS.map(({ widgetType }) => widgetType))(
      'open a widget type the editor registers: %s',
      widgetType => {
        expect(Object.hasOwn(WIKI_WIDGET_REGISTRY, widgetType)).toBe(true)
      },
    )
  })

  describe('Edit Synapse Widget', () => {
    const before = 'see '
    const widget = '${reference?inlineWidget=true&text=old}'
    const text = `${before}${widget} here`

    test('replaces the widget under the cursor with the edited widget', async () => {
      const { user, textarea } = renderMenu({ initialText: text })
      const editButton = screen.getByRole('button', { name: EDIT_WIDGET_LABEL })
      expect(editButton).toBeDisabled()

      await user.pointer({
        target: textarea,
        offset: before.length + 5,
        keys: '[MouseLeft]',
      })
      expect(editButton).toBeEnabled()
      await user.click(editButton)
      const field = await screen.findByRole('textbox', { name: 'Reference' })
      expect(field).toHaveValue('old')
      await user.clear(field)
      await user.type(field, 'new text')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      const edited = '${reference?inlineWidget=true&text=new text}'
      expect(textarea).toHaveValue(`${before}${edited} here`)
      await waitFor(() => expect(textarea).toHaveFocus())
      expect(textarea.selectionStart).toBe(before.length + edited.length)
    })

    test('is disabled off a widget and on a widget no dialog edits', async () => {
      const { user, textarea } = renderMenu({
        initialText: `${text} \${toc}`,
      })
      const editButton = screen.getByRole('button', { name: EDIT_WIDGET_LABEL })

      await user.pointer({
        target: textarea,
        offset: before.length + 5,
        keys: '[MouseLeft]',
      })
      expect(editButton).toBeEnabled()

      await user.pointer({
        target: textarea,
        offset: text.length - 2,
        keys: '[MouseLeft]',
      })
      expect(editButton).toBeDisabled()

      await user.pointer({
        target: textarea,
        offset: text.length + 3,
        keys: '[MouseLeft]',
      })
      expect(editButton).toBeDisabled()
    })

    test('follows the cursor as the user moves it with the keyboard', async () => {
      const { user, textarea } = renderMenu({ initialText: text })
      const editButton = screen.getByRole('button', { name: EDIT_WIDGET_LABEL })
      await user.pointer({
        target: textarea,
        offset: before.length + 5,
        keys: '[MouseLeft]',
      })
      expect(editButton).toBeEnabled()

      await user.keyboard('{Home}')

      expect(editButton).toBeDisabled()
    })

    test('opens the dialog that also edits the widget type, with its type and params', async () => {
      const { user, textarea } = renderMenu({
        initialText: '${youtube?videoId=abc}',
        registry: FAKE_REGISTRY,
      })

      await user.pointer({ target: textarea, offset: 3, keys: '[MouseLeft]' })
      await user.click(screen.getByRole('button', { name: EDIT_WIDGET_LABEL }))

      const dialog = await screen.findByRole('dialog', { name: 'Fake image' })
      expect(dialog).toHaveTextContent('widgetType: youtube')
      expect(dialog).toHaveTextContent('params: {"videoId":"abc"}')
      await user.click(within(dialog).getByRole('button', { name: 'Apply' }))

      expect(textarea).toHaveValue('${image?fileName=a%2Epng}')
    })
  })
})

describe('findWidgetRegistration', () => {
  test("finds a widget type's own registration", () => {
    expect(findWidgetRegistration('reference')).toBe(
      WIKI_WIDGET_REGISTRY.reference,
    )
  })

  test.each(
    Object.values(WIKI_WIDGET_REGISTRY).flatMap(registration =>
      (registration.alsoEdits ?? []).map(widgetType => [
        widgetType,
        registration.label,
      ]),
    ),
  )('finds the dialog that also edits %s (%s)', (widgetType, label) => {
    expect(findWidgetRegistration(widgetType)?.label).toBe(label)
  })

  test('finds nothing for a widget no dialog edits', () => {
    expect(findWidgetRegistration('toc')).toBeUndefined()
    expect(findWidgetRegistration('constructor')).toBeUndefined()
  })
})

describe('findEditableWidget', () => {
  const markdown = 'a ${youtube?videoId=abc} b ${toc}'

  test('finds the widget under the cursor and the registration that edits it', () => {
    expect(findEditableWidget(markdown, 4, FAKE_REGISTRY)).toEqual({
      location: {
        start: 2,
        end: 24,
        descriptor: { widgetType: 'youtube', params: { videoId: 'abc' } },
      },
      registration: FAKE_IMAGE_REGISTRATION,
    })
  })

  test('finds nothing off a widget or on a widget no dialog edits', () => {
    expect(findEditableWidget(markdown, 0, FAKE_REGISTRY)).toBeNull()
    expect(findEditableWidget(markdown, 29, FAKE_REGISTRY)).toBeNull()
  })
})
