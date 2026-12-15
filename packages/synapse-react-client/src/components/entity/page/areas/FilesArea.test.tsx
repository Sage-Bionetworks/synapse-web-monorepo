import * as EntityPageActionMenuModule from '@/components/entity/actions/EntityPageActionMenu'
import * as EntityPageEntityHeaderModule from '@/components/entity/page/header/EntityPageEntityHeader'
import * as EntityTreeTableModule from '@/components/EntityTreeTable/EntityTreeTable'
import * as ProvenanceEditorDialogModule from '@/components/ProvenanceEditor/ProvenanceEditorDialog'
import * as ProvenanceGraphModule from '@/components/ProvenanceGraph/ProvenanceGraph'
import { EDIT_PROVENANCE_TEXT } from '@/components/ProvenanceGraph/ProvenanceGraph'
import {
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_ENTITY_ID,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import '@/mocks/msw/server'
import * as QueryFilterUtilsModule from '@/synapse-queries/QueryFilterUtils'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Entity, EntityBundle } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createContext, use, useMemo } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { ReadyEntityPageTarget } from './EntityAreaProps'
import {
  CLOSE_EXPANDED_SECTION_TEXT,
  getExpandSectionLabel,
} from './ExpandableSection'
import FilesArea, {
  EXPANDED_FILE_PROVENANCE_HEIGHT,
  FILE_PROVENANCE_HEIGHT,
  FILE_PROVENANCE_TITLE,
  PREVIEW_TITLE,
} from './FilesArea'

const FILE_ID = MOCK_ENTITY_ACTIONS_ENTITY_ID
const PROJECT_ID = MOCK_ENTITY_ACTIONS_PROJECT_ID
const FILE_NAME = 'data.csv'
const FAILING_PREVIEW_ERROR = 'The preview could not be downloaded'
const SAVE_PROVENANCE_TEXT = 'Save provenance'

// An HTML file's preview fails as one whose download fails does
vi.mock('@/components/FilePreview/FileEntityPreview', () => ({
  default: ({ bundle }: { bundle: EntityBundle }) => {
    if (bundle.entity.name.endsWith('.html')) {
      throw new Error(FAILING_PREVIEW_ERROR)
    }
    return <p>{`Preview of ${bundle.entity.id}`}</p>
  },
}))

vi.spyOn(EntityPageEntityHeaderModule, 'default').mockImplementation(() => (
  <div />
))
vi.spyOn(EntityPageActionMenuModule, 'default').mockImplementation(() => (
  <span />
))
vi.spyOn(EntityTreeTableModule, 'default').mockImplementation(props => (
  <p>{`Contents of ${props.rootId}`}</p>
))
let graphMounts = 0
const provenanceGraph = vi
  .spyOn(ProvenanceGraphModule, 'default')
  .mockImplementation(function MockProvenanceGraph(props) {
    const mount = useMemo(() => ++graphMounts, [])
    return (
      <div>
        <p>{`Provenance graph ${mount}`}</p>
        {props.onEditProvenanceClicked && (
          <button onClick={props.onEditProvenanceClicked}>
            {EDIT_PROVENANCE_TEXT}
          </button>
        )}
      </div>
    )
  })
const provenanceEditor = vi
  .spyOn(ProvenanceEditorDialogModule, 'default')
  .mockImplementation(props => (
    <button
      onClick={() => {
        props.onEntityUpdated?.(props.entityId)
        props.onClose()
      }}
    >
      {SAVE_PROVENANCE_TEXT}
    </button>
  ))
const invalidateEntity = vi.spyOn(
  QueryFilterUtilsModule,
  'invalidateAllQueriesForEntity',
)

const fileBundle = getMockEntityActionBundle(EntityType.file, {
  entity: {
    ...getMockEntityActionBundle(EntityType.file).entity,
    name: FILE_NAME,
    versionNumber: 3,
  } as Entity,
})
const projectBundle = getMockEntityActionBundle(EntityType.project)

function getTarget(
  bundle: EntityBundle,
  isCurrentVersion = true,
): ReadyEntityPageTarget {
  return {
    status: 'ready',
    bundle,
    isCurrentVersion,
    project: { id: PROJECT_ID, name: 'Project', bundle: projectBundle },
    area: 'files',
  }
}

function withEntity(bundle: EntityBundle, entity: Partial<Entity>) {
  return { ...bundle, entity: { ...bundle.entity, ...entity } as Entity }
}

const TargetContext = createContext<ReadyEntityPageTarget | undefined>(
  undefined,
)

function FilesAreaOfTarget() {
  return <FilesArea target={use(TargetContext)!} />
}

/** Renders the tab in a router */
function renderFilesArea(target: ReadyEntityPageTarget) {
  const router = createMemoryRouter(
    [{ path: '*', element: <FilesAreaOfTarget /> }],
    { initialEntries: [`/Synapse:${target.bundle.entity.id}`] },
  )
  render(
    <TargetContext value={target}>
      <RouterProvider router={router} />
    </TargetContext>,
    { wrapper: createWrapper() },
  )
  return { router }
}

describe('FilesArea', () => {
  describe('a file', () => {
    it('shows its preview beside its provenance', () => {
      renderFilesArea(getTarget(fileBundle))

      const preview = screen.getByRole('region', { name: PREVIEW_TITLE })
      expect(within(preview).getByText(`Preview of ${FILE_ID}`)).toBeVisible()
      const provenance = screen.getByRole('region', {
        name: FILE_PROVENANCE_TITLE,
      })
      expect(within(provenance).getByText(/Provenance graph/)).toBeVisible()
      expect(provenanceGraph).toHaveBeenRenderedWithProps(
        expect.objectContaining({
          entityRefs: [{ targetId: FILE_ID, targetVersionNumber: 3 }],
          containerHeight: FILE_PROVENANCE_HEIGHT,
        }),
      )
    })

    it('shows no preview when the user may not see the file', () => {
      renderFilesArea(getTarget({ ...fileBundle, fileHandles: [] }))

      expect(
        screen.queryByRole('region', { name: PREVIEW_TITLE }),
      ).not.toBeInTheDocument()
      expect(
        screen.getByRole('region', { name: FILE_PROVENANCE_TITLE }),
      ).toBeVisible()
    })

    it('shows the error of a preview that fails in its place, with the rest of the tab', () => {
      renderFilesArea(
        getTarget(withEntity(fileBundle, { name: 'report.html' })),
      )

      const preview = screen.getByRole('region', { name: PREVIEW_TITLE })
      expect(within(preview).getByText(FAILING_PREVIEW_ERROR)).toBeVisible()
      expect(
        within(
          screen.getByRole('region', { name: FILE_PROVENANCE_TITLE }),
        ).getByText(/Provenance graph/),
      ).toBeVisible()
    })

    it('expands the provenance to a taller graph full screen, until it is closed', async () => {
      renderFilesArea(getTarget(fileBundle))

      await userEvent.click(
        screen.getByRole('button', {
          name: getExpandSectionLabel(FILE_PROVENANCE_TITLE),
        }),
      )

      const dialog = screen.getByRole('dialog', { name: FILE_PROVENANCE_TITLE })
      expect(within(dialog).getByText(/Provenance graph/)).toBeVisible()
      expect(provenanceGraph).toHaveBeenLastRenderedWithProps(
        expect.objectContaining({
          containerHeight: EXPANDED_FILE_PROVENANCE_HEIGHT,
        }),
      )

      await userEvent.click(
        within(dialog).getByRole('button', {
          name: CLOSE_EXPANDED_SECTION_TEXT,
        }),
      )

      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
      expect(provenanceGraph).toHaveBeenLastRenderedWithProps(
        expect.objectContaining({ containerHeight: FILE_PROVENANCE_HEIGHT }),
      )
    })

    it('expands the preview full screen', async () => {
      renderFilesArea(getTarget(fileBundle))

      await userEvent.click(
        screen.getByRole('button', {
          name: getExpandSectionLabel(PREVIEW_TITLE),
        }),
      )

      const dialog = screen.getByRole('dialog', { name: PREVIEW_TITLE })
      expect(within(dialog).getByText(`Preview of ${FILE_ID}`)).toBeVisible()
    })

    it('edits the provenance of the current version, then shows the edited provenance', async () => {
      renderFilesArea(getTarget(fileBundle))
      const firstGraph = screen.getByText(/Provenance graph/).textContent

      await userEvent.click(
        screen.getByRole('button', { name: EDIT_PROVENANCE_TEXT }),
      )
      expect(provenanceEditor).toHaveBeenRenderedWithProps(
        expect.objectContaining({
          entityId: FILE_ID,
          versionNumber: 3,
          projectId: PROJECT_ID,
        }),
      )
      await userEvent.click(
        screen.getByRole('button', { name: SAVE_PROVENANCE_TEXT }),
      )

      expect(invalidateEntity).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        FILE_ID,
      )
      expect(screen.getByText(/Provenance graph/).textContent).not.toBe(
        firstGraph,
      )
    })

    it('does not edit the provenance of an older version', () => {
      renderFilesArea(getTarget(fileBundle, false))

      expect(
        screen.queryByRole('button', { name: EDIT_PROVENANCE_TEXT }),
      ).not.toBeInTheDocument()
    })
  })

  describe('a folder', () => {
    it('lists its contents', () => {
      const folderBundle = getMockEntityActionBundle(EntityType.folder)
      renderFilesArea(getTarget(folderBundle))

      expect(screen.getByText(`Contents of ${FILE_ID}`)).toBeVisible()
      expect(
        screen.queryByRole('region', { name: PREVIEW_TITLE }),
      ).not.toBeInTheDocument()
    })
  })

  describe('a project', () => {
    it('lists its files', () => {
      renderFilesArea(getTarget(projectBundle))

      expect(screen.getByText(`Contents of ${PROJECT_ID}`)).toBeVisible()
    })
  })
})
