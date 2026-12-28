import { MOCK_GRID_SIZE } from '@/mocks/grid/mockGridSize'
import { useCollapseToFit } from '@/utils/hooks/useCollapseToFit'
import { GRID_TOOLBAR_OVERFLOW_MENU_LABEL } from '@/components/DataGrid/components/GridToolbar/GridToolbarOverflowMenu'
import { UPLOAD_BUTTON_LABEL } from '@/components/DataGrid/components/UploadToGridButton/UploadToGridButton'
import { REORDER_COLUMNS_LABEL } from '@/components/DataGrid/hooks/useReorderColumnsAction'
import { SYNC_CHANGES_LABEL } from '@/components/DataGrid/SyncGridWithSourceButton'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID, ENTITY_SCHEMA_BINDING } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { Entity, GridSession } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import {
  EXPORT_CSV_LABEL,
  OPEN_CURIE_LABEL,
  REDO_LABEL,
  SynapseGridToolbar,
  SynapseGridToolbarProps,
  UNDO_LABEL,
} from './SynapseGridToolbar'

// jsdom has no layout to measure, so each test chooses whether the toolbar is collapsed
vi.mock(import('@/utils/hooks/useCollapseToFit'), () => ({
  useCollapseToFit: vi.fn(),
}))

const repoOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

const mockRecordSet = {
  id: 'syn111',
  name: 'my record set',
  concreteType: 'org.sagebionetworks.repo.model.RecordSet',
  versionNumber: 1,
} as const satisfies Entity

const mockGridSession: GridSession = {
  sessionId: 'test-grid-session',
  sourceEntityId: mockRecordSet.id,
  sourceEntityVersionNumber: mockRecordSet.versionNumber,
}

function registerSourceEntityHandlers() {
  server.use(
    http.get(`${repoOrigin}${ENTITY_ID(mockRecordSet.id)}`, () =>
      HttpResponse.json(mockRecordSet),
    ),
    http.get(`${repoOrigin}${ENTITY_SCHEMA_BINDING(mockRecordSet.id)}`, () =>
      HttpResponse.json({ reason: 'Not bound' }, { status: 404 }),
    ),
  )
}

function createProps(
  props: Partial<SynapseGridToolbarProps> = {},
): SynapseGridToolbarProps {
  return {
    gridSession: mockGridSession,
    gridSize: MOCK_GRID_SIZE,
    isSyncing: false,
    canUndo: true,
    onUndo: vi.fn(),
    canRedo: false,
    onRedo: vi.fn(),
    reorderColumns: {
      columnNames: ['a', 'b'],
      columnOrder: [0, 1],
      jsonSchema: undefined,
      onReorder: vi.fn(),
    },
    canPromptSourceImport: true,
    ...props,
  }
}

async function renderToolbar(props: Partial<SynapseGridToolbarProps> = {}) {
  const user = userEvent.setup()
  const allProps = createProps(props)
  const result = render(<SynapseGridToolbar {...allProps} />, {
    wrapper: createWrapper(),
  })
  // The primary actions render once the source entity has loaded
  await screen.findByRole('button', { name: SYNC_CHANGES_LABEL })
  return {
    user,
    props: allProps,
    rerender: (newProps: Partial<SynapseGridToolbarProps> = {}) =>
      result.rerender(<SynapseGridToolbar {...allProps} {...newProps} />),
  }
}

async function openOverflowMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole('button', { name: GRID_TOOLBAR_OVERFLOW_MENU_LABEL }),
  )
  return screen.getByRole('menu', { name: GRID_TOOLBAR_OVERFLOW_MENU_LABEL })
}

function getMenuItemLabels(menu: HTMLElement) {
  return within(menu)
    .getAllByRole('menuitem')
    .map(item => item.textContent)
}

describe('SynapseGridToolbar', () => {
  beforeEach(() => {
    registerSourceEntityHandlers()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('shows every action in the toolbar while it fits', async () => {
    vi.mocked(useCollapseToFit).mockReturnValue(false)
    await renderToolbar({ onOpenCurie: vi.fn() })

    for (const name of [
      UNDO_LABEL,
      REDO_LABEL,
      REORDER_COLUMNS_LABEL,
      OPEN_CURIE_LABEL,
      EXPORT_CSV_LABEL,
      UPLOAD_BUTTON_LABEL,
      SYNC_CHANGES_LABEL,
    ]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
    expect(
      screen.queryByRole('button', { name: GRID_TOOLBAR_OVERFLOW_MENU_LABEL }),
    ).not.toBeInTheDocument()
  })

  it('undoes in one click, and disables Redo while there is nothing to redo', async () => {
    vi.mocked(useCollapseToFit).mockReturnValue(false)
    const { user, props } = await renderToolbar()

    await user.click(screen.getByRole('button', { name: UNDO_LABEL }))

    expect(props.onUndo).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: REDO_LABEL })).toBeDisabled()
  })

  it('offers Export CSV only with a session id', () => {
    vi.mocked(useCollapseToFit).mockReturnValue(false)
    render(
      <SynapseGridToolbar
        {...createProps({
          gridSession: { ...mockGridSession, sessionId: undefined },
        })}
      />,
      { wrapper: createWrapper() },
    )

    expect(screen.getByRole('button', { name: UNDO_LABEL })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: EXPORT_CSV_LABEL }),
    ).not.toBeInTheDocument()
  })

  describe('collapsed', () => {
    beforeEach(() => {
      vi.mocked(useCollapseToFit).mockReturnValue(true)
    })

    it('keeps Upload and Sync in the toolbar, and moves the other actions into the overflow menu', async () => {
      const { user } = await renderToolbar()

      expect(
        screen.getByRole('button', { name: UPLOAD_BUTTON_LABEL }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: SYNC_CHANGES_LABEL }),
      ).toBeInTheDocument()
      for (const name of [
        UNDO_LABEL,
        REDO_LABEL,
        REORDER_COLUMNS_LABEL,
        EXPORT_CSV_LABEL,
      ]) {
        expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
      }

      const menu = await openOverflowMenu(user)

      expect(getMenuItemLabels(menu)).toEqual([
        UNDO_LABEL,
        REDO_LABEL,
        REORDER_COLUMNS_LABEL,
        EXPORT_CSV_LABEL,
      ])
    })

    it('undoes from the overflow menu, and disables Redo there while there is nothing to redo', async () => {
      const { user, props } = await renderToolbar()

      const menu = await openOverflowMenu(user)

      expect(
        within(menu).getByRole('menuitem', { name: REDO_LABEL }),
      ).toHaveAttribute('aria-disabled', 'true')

      await user.click(within(menu).getByRole('menuitem', { name: UNDO_LABEL }))

      expect(props.onUndo).toHaveBeenCalledTimes(1)
    })

    it('puts Open Curie in the overflow menu, which opens the chat', async () => {
      const onOpenCurie = vi.fn()
      const { user } = await renderToolbar({ onOpenCurie })

      const menu = await openOverflowMenu(user)
      await user.click(
        within(menu).getByRole('menuitem', { name: OPEN_CURIE_LABEL }),
      )

      expect(onOpenCurie).toHaveBeenCalledTimes(1)
    })

    it('disables Reorder Columns in the overflow menu while there are fewer than two columns', async () => {
      const { user } = await renderToolbar({
        reorderColumns: {
          columnNames: ['a'],
          columnOrder: [0],
          jsonSchema: undefined,
          onReorder: vi.fn(),
        },
      })

      const menu = await openOverflowMenu(user)

      expect(
        within(menu).getByRole('menuitem', { name: REORDER_COLUMNS_LABEL }),
      ).toHaveAttribute('aria-disabled', 'true')
    })

    it('opens the Reorder Columns dialog from the overflow menu, and keeps it open when the toolbar expands', async () => {
      const { user, rerender } = await renderToolbar()

      const menu = await openOverflowMenu(user)
      await user.click(
        within(menu).getByRole('menuitem', { name: REORDER_COLUMNS_LABEL }),
      )
      expect(screen.getByRole('dialog')).toBeInTheDocument()

      vi.mocked(useCollapseToFit).mockReturnValue(false)
      rerender()

      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })

    it("exports the grid session's CSV from the overflow menu, and disables its item while the export runs", async () => {
      let exportRequest: unknown
      server.use(
        http.post(
          `${repoOrigin}/repo/v1/grid/download/csv/async/start`,
          async ({ request }) => {
            exportRequest = await request.json()
            await delay('infinite')
          },
        ),
      )
      const { user } = await renderToolbar()

      await user.click(
        within(await openOverflowMenu(user)).getByRole('menuitem', {
          name: EXPORT_CSV_LABEL,
        }),
      )
      const menu = await openOverflowMenu(user)

      expect(
        within(menu).getByRole('menuitem', { name: EXPORT_CSV_LABEL }),
      ).toHaveAttribute('aria-disabled', 'true')
      expect(
        within(menu).getByRole('progressbar', { name: EXPORT_CSV_LABEL }),
      ).toBeInTheDocument()
      await waitFor(() => {
        expect(exportRequest).toMatchObject({
          sessionId: mockGridSession.sessionId,
        })
      })
    })
  })
})
