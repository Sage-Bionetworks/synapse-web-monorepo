import { useCollapseToFit } from '@/components/DataGrid/components/GridToolbar/useCollapseToFit'
import { GridToolbarAction } from '@/components/DataGrid/components/GridToolbar/GridToolbarAction'
import { GRID_TOOLBAR_OVERFLOW_MENU_LABEL } from '@/components/DataGrid/components/GridToolbar/GridToolbarOverflowMenu'
import { REORDER_COLUMNS_LABEL } from '@/components/DataGrid/hooks/useReorderColumnsAction'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID, ENTITY_SCHEMA_BINDING } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { Entity, GridSession } from '@sage-bionetworks/synapse-client'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import UndoIcon from '@mui/icons-material/Undo'
import RedoIcon from '@mui/icons-material/Redo'
import { delay, http, HttpResponse } from 'msw'
import {
  EXPORT_CSV_LABEL,
  OPEN_CURIE_LABEL,
  SynapseGridToolbar,
  SynapseGridToolbarProps,
} from './SynapseGridToolbar'

// jsdom has no layout to measure, so each test chooses whether the toolbar is collapsed
vi.mock(
  import('@/components/DataGrid/components/GridToolbar/useCollapseToFit'),
  () => ({
    useCollapseToFit: vi.fn(),
  }),
)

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

const UPLOAD_LABEL = 'Upload'
const SYNC_LABEL = 'Sync changes'

const undoAction: GridToolbarAction = {
  id: 'undo',
  label: 'Undo last update action',
  icon: <UndoIcon />,
  onClick: vi.fn(),
  button: <button>Undo (1)</button>,
}

const redoAction: GridToolbarAction = {
  id: 'redo',
  label: 'Redo',
  icon: <RedoIcon />,
  onClick: vi.fn(),
  disabled: true,
  button: <button disabled>Redo</button>,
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

async function renderToolbar(props: Partial<SynapseGridToolbarProps> = {}) {
  const user = userEvent.setup()
  const allProps: SynapseGridToolbarProps = {
    gridSession: mockGridSession,
    isSyncing: false,
    undoAction,
    redoAction,
    reorderColumns: {
      columnNames: ['a', 'b'],
      columnOrder: [0, 1],
      jsonSchema: undefined,
      onReorder: vi.fn(),
    },
    ...props,
  }
  const result = render(<SynapseGridToolbar {...allProps} />, {
    wrapper: createWrapper(),
  })
  // The primary actions render once the source entity has loaded
  await screen.findByRole('button', { name: SYNC_LABEL })
  return {
    user,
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
      'Undo (1)',
      'Redo',
      REORDER_COLUMNS_LABEL,
      OPEN_CURIE_LABEL,
      EXPORT_CSV_LABEL,
      UPLOAD_LABEL,
      SYNC_LABEL,
    ]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
    expect(
      screen.queryByRole('button', { name: GRID_TOOLBAR_OVERFLOW_MENU_LABEL }),
    ).not.toBeInTheDocument()
  })

  describe('collapsed', () => {
    beforeEach(() => {
      vi.mocked(useCollapseToFit).mockReturnValue(true)
    })

    it('keeps Upload and Sync in the toolbar, and moves the other actions into the overflow menu', async () => {
      const { user } = await renderToolbar()

      expect(
        screen.getByRole('button', { name: UPLOAD_LABEL }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: SYNC_LABEL }),
      ).toBeInTheDocument()
      for (const name of [
        'Undo (1)',
        'Redo',
        REORDER_COLUMNS_LABEL,
        EXPORT_CSV_LABEL,
      ]) {
        expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
      }

      const menu = await openOverflowMenu(user)

      expect(getMenuItemLabels(menu)).toEqual([
        undoAction.label,
        redoAction.label,
        REORDER_COLUMNS_LABEL,
        EXPORT_CSV_LABEL,
      ])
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

    it('starts the CSV export from the overflow menu, and disables its item while the export runs', async () => {
      server.use(
        http.post(`${repoOrigin}/repo/v1/grid/download/csv/async/start`, () =>
          delay('infinite'),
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
    })
  })
})
