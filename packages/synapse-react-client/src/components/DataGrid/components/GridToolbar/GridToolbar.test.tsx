import UndoIcon from '@mui/icons-material/Undo'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  EXPORT_CSV_LABEL,
  OPEN_CURIE_LABEL,
  UNDO_LABEL,
} from '@/components/DataGrid/components/SynapseGridToolbar'
import { REORDER_COLUMNS_LABEL } from '@/components/DataGrid/hooks/useReorderColumnsAction'
import { SYNC_CHANGES_LABEL } from '@/components/DataGrid/SyncGridWithSourceButton'
import { GRID_HELP_LABEL, GRID_HELP_URL, GridToolbar } from './GridToolbar'
import { GridToolbarAction } from './GridToolbarAction'
import { GRID_TOOLBAR_OVERFLOW_MENU_LABEL } from './GridToolbarOverflowMenu'
import {
  reportResizedNow,
  stubResizeObserver,
} from '@/testutils/FakeResizeObserver'
import { useCollapseToFit } from '@/utils/hooks/useCollapseToFit'

// jsdom has no layout to measure, so each test chooses whether the toolbar is collapsed
vi.mock(import('@/utils/hooks/useCollapseToFit'), () => ({
  useCollapseToFit: vi.fn(),
}))

const START_CONTENT_TEXT = '3 Errors'

function createAction(
  overrides: Partial<GridToolbarAction> = {},
): GridToolbarAction {
  const label = overrides.label ?? REORDER_COLUMNS_LABEL
  return {
    id: label,
    label,
    icon: <UndoIcon />,
    onClick: vi.fn(),
    ...overrides,
  }
}

function renderToolbar(secondaryActions: GridToolbarAction[]) {
  const user = userEvent.setup()
  render(
    <GridToolbar
      isSyncing={false}
      startContent={<span>{START_CONTENT_TEXT}</span>}
      secondaryActions={secondaryActions}
      primaryActions={<button>{SYNC_CHANGES_LABEL}</button>}
    />,
  )
  return { user }
}

function getHelpLink() {
  return screen.getByRole('link', { name: GRID_HELP_LABEL })
}

function queryOverflowMenuButton() {
  return screen.queryByRole('button', {
    name: GRID_TOOLBAR_OVERFLOW_MENU_LABEL,
  })
}

async function openOverflowMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole('button', { name: GRID_TOOLBAR_OVERFLOW_MENU_LABEL }),
  )
  return screen.getByRole('menu', { name: GRID_TOOLBAR_OVERFLOW_MENU_LABEL })
}

describe('GridToolbar', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('shows the syncing indicator only while syncing', () => {
    const { rerender } = render(
      <GridToolbar isSyncing={false} secondaryActions={[]} />,
    )
    expect(screen.queryByText('Syncing…')).not.toBeInTheDocument()

    rerender(<GridToolbar isSyncing secondaryActions={[]} />)

    expect(screen.getByText('Syncing…')).toBeInTheDocument()
  })

  // The indicator comes and goes while the user edits, so nothing should follow it in the toolbar's
  // start, where it would shift
  it('shows the syncing indicator after the help link and the start content', () => {
    render(
      <GridToolbar
        isSyncing
        startContent={<span>{START_CONTENT_TEXT}</span>}
        secondaryActions={[]}
      />,
    )

    const indicator = screen.getByText('Syncing…')
    for (const element of [
      getHelpLink(),
      screen.getByText(START_CONTENT_TEXT),
    ]) {
      expect(
        element.compareDocumentPosition(indicator) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    }
  })

  describe('expanded', () => {
    beforeEach(() => {
      vi.mocked(useCollapseToFit).mockReturnValue(false)
    })

    it('shows the help link with its label, the start content, and every action as a button', () => {
      const action = createAction()
      renderToolbar([action])

      expect(getHelpLink()).toHaveTextContent(GRID_HELP_LABEL)
      expect(getHelpLink()).toHaveAttribute('href', GRID_HELP_URL)
      expect(getHelpLink()).toHaveAttribute('target', '_blank')
      expect(screen.getByText(START_CONTENT_TEXT)).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: action.label }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: SYNC_CHANGES_LABEL }),
      ).toBeInTheDocument()
      expect(queryOverflowMenuButton()).not.toBeInTheDocument()
    })

    it('runs an action when its button is clicked', async () => {
      const action = createAction()
      const { user } = renderToolbar([action])

      await user.click(screen.getByRole('button', { name: action.label }))

      expect(action.onClick).toHaveBeenCalledTimes(1)
    })

    it('disables the button of a disabled action', () => {
      const action = createAction({ disabled: true })
      renderToolbar([action])

      expect(screen.getByRole('button', { name: action.label })).toBeDisabled()
    })

    it('disables the button of an action in progress, and shows its progress', () => {
      const action = createAction({ loading: true })
      renderToolbar([action])

      expect(screen.getByRole('button', { name: action.label })).toBeDisabled()
      expect(screen.getByRole('progressbar')).toBeInTheDocument()
    })
  })

  describe('collapsed', () => {
    beforeEach(() => {
      vi.mocked(useCollapseToFit).mockReturnValue(true)
    })

    it('shows the help link as an icon, named by an aria-label and a tooltip', async () => {
      const { user } = renderToolbar([createAction()])

      expect(getHelpLink()).toHaveAttribute('aria-label', GRID_HELP_LABEL)
      expect(getHelpLink()).toHaveAttribute('href', GRID_HELP_URL)
      expect(getHelpLink()).toHaveTextContent('')

      await user.hover(getHelpLink())

      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        GRID_HELP_LABEL,
      )
    })

    it('moves the secondary actions into the overflow menu, and keeps the start content and primary actions', async () => {
      const actions = [
        createAction({ label: UNDO_LABEL }),
        createAction({ label: EXPORT_CSV_LABEL }),
      ]
      const { user } = renderToolbar(actions)

      for (const action of actions) {
        expect(
          screen.queryByRole('button', { name: action.label }),
        ).not.toBeInTheDocument()
      }
      expect(screen.getByText(START_CONTENT_TEXT)).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: SYNC_CHANGES_LABEL }),
      ).toBeInTheDocument()

      const menu = await openOverflowMenu(user)

      expect(
        within(menu)
          .getAllByRole('menuitem')
          .map(item => item.textContent),
      ).toEqual(actions.map(action => action.label))
    })

    it('runs an action and closes the menu when its menu item is clicked', async () => {
      const action = createAction()
      const { user } = renderToolbar([action])

      const menu = await openOverflowMenu(user)
      await user.click(
        within(menu).getByRole('menuitem', { name: action.label }),
      )

      expect(action.onClick).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    })

    it('focuses the first enabled menu item when the menu opens, and moves focus past disabled items', async () => {
      const actions = [
        createAction({ label: UNDO_LABEL, disabled: true }),
        createAction({ label: REORDER_COLUMNS_LABEL }),
        createAction({ label: OPEN_CURIE_LABEL, disabled: true }),
        createAction({ label: EXPORT_CSV_LABEL }),
      ]
      const { user } = renderToolbar(actions)

      const menu = await openOverflowMenu(user)

      expect(
        within(menu).getByRole('menuitem', { name: REORDER_COLUMNS_LABEL }),
      ).toHaveFocus()

      await user.keyboard('{ArrowDown}')

      expect(
        within(menu).getByRole('menuitem', { name: EXPORT_CSV_LABEL }),
      ).toHaveFocus()
    })

    it('disables the menu item of a disabled action', async () => {
      const action = createAction({ disabled: true })
      const { user } = renderToolbar([action])

      const menu = await openOverflowMenu(user)

      expect(
        within(menu).getByRole('menuitem', { name: action.label }),
      ).toHaveAttribute('aria-disabled', 'true')
    })

    it('disables the menu item of an action in progress, and shows its progress', async () => {
      const action = createAction({ loading: true })
      const { user } = renderToolbar([action])

      const menu = await openOverflowMenu(user)

      expect(
        within(menu).getByRole('menuitem', { name: action.label }),
      ).toHaveAttribute('aria-disabled', 'true')
      expect(
        within(menu).getByRole('progressbar', { name: action.label }),
      ).toBeInTheDocument()
    })

    it('closes the menu on Escape and returns focus to its button', async () => {
      const { user } = renderToolbar([createAction()])

      await openOverflowMenu(user)
      await user.keyboard('{Escape}')

      await waitFor(() => {
        expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      })
      expect(
        screen.getByRole('button', { name: GRID_TOOLBAR_OVERFLOW_MENU_LABEL }),
      ).toHaveFocus()
    })

    it('has no overflow menu without secondary actions', () => {
      renderToolbar([])

      expect(queryOverflowMenuButton()).not.toBeInTheDocument()
    })
  })

  // The other tests choose whether the toolbar is collapsed. These measure, to check which of its
  // elements the toolbar measures.
  describe('measuring', () => {
    const CONTENT_WIDTH = 1000
    let toolbarWidth: number

    /**
     * Renders the toolbar with `toolbarWidth` available and content that needs `CONTENT_WIDTH`.
     * Returns the toolbar's outer element, whose width is the width available to its row.
     */
    function renderMeasuredToolbar() {
      const root = document.body.appendChild(document.createElement('div'))
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        function (this: Element) {
          const toolbar = root.firstElementChild
          const row = toolbar?.firstElementChild
          if (this === toolbar) {
            return new DOMRect(0, 0, toolbarWidth, 36)
          }
          if (this === row) {
            return new DOMRect(0, 0, Math.max(CONTENT_WIDTH, toolbarWidth), 36)
          }
          return new DOMRect()
        },
      )
      render(
        <GridToolbar isSyncing={false} secondaryActions={[createAction()]} />,
        { container: root },
      )
      return root.firstElementChild!
    }

    beforeAll(() => {
      stubResizeObserver()
    })

    afterAll(() => {
      vi.unstubAllGlobals()
    })

    beforeEach(async () => {
      const actual = await vi.importActual<
        typeof import('@/utils/hooks/useCollapseToFit')
      >('@/utils/hooks/useCollapseToFit')
      vi.mocked(useCollapseToFit).mockImplementation(actual.useCollapseToFit)
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
      vi.restoreAllMocks()
    })

    it('collapses when the toolbar is narrower than its content, and expands once it is as wide', () => {
      toolbarWidth = CONTENT_WIDTH - 200
      const toolbar = renderMeasuredToolbar()

      expect(queryOverflowMenuButton()).toBeInTheDocument()

      toolbarWidth = CONTENT_WIDTH
      reportResizedNow(toolbar)

      expect(queryOverflowMenuButton()).not.toBeInTheDocument()
    })
  })
})
