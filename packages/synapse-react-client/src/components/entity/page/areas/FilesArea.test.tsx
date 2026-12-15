import * as EntityPageActionMenuModule from '@/components/entity/actions/EntityPageActionMenu'
import {
  ENTITY_REFRESH_INTERVAL_MS,
  OUT_OF_DATE_TEXT,
  REFRESH_TEXT,
} from '@/components/entity/page/EntityRefreshAlert'
import { ENTITY_AREA_TITLES } from '@/components/entity/page/entityPageAreas'
import * as EntityPageEntityHeaderModule from '@/components/entity/page/header/EntityPageEntityHeader'
import type { EntityUploadModalProps } from '@/components/EntityUpload/EntityUploadModal'
import type { EntityUploadHandle } from '@/components/EntityUpload/EntityUpload'
import * as EntityTreeTableModule from '@/components/EntityTreeTable/EntityTreeTable'
import { FILE_DROP_ZONE_LABEL } from '@/components/FileDropOverlay/FileDropOverlay'
import * as ForumTableModule from '@/components/Forum/ForumTable'
import * as ProvenanceEditorDialogModule from '@/components/ProvenanceEditor/ProvenanceEditorDialog'
import * as ProvenanceGraphModule from '@/components/ProvenanceGraph/ProvenanceGraph'
import { EDIT_PROVENANCE_TEXT } from '@/components/ProvenanceGraph/ProvenanceGraph'
import {
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_ENTITY_ID,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import { server } from '@/mocks/msw/server'
import * as QueryFilterUtilsModule from '@/synapse-queries/QueryFilterUtils'
import { createFileDragEventInit } from '@/testutils/FileDragTestUtils'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Entity, EntityBundle } from '@sage-bionetworks/synapse-types'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  createContext,
  Ref,
  use,
  useEffect,
  useImperativeHandle,
  useMemo,
} from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { getDiscussionThreadPath } from './DiscussionArea'
import { ReadyEntityPageTarget } from './EntityAreaProps'
import {
  CLOSE_EXPANDED_SECTION_TEXT,
  getExpandSectionLabel,
} from './ExpandableSection'
import FilesArea, {
  DISCUSSION_THREADS_LIMIT,
  EXPANDED_FILE_PROVENANCE_HEIGHT,
  FILE_PROVENANCE_HEIGHT,
  FILE_PROVENANCE_TITLE,
  getDiscussionAboutTitle,
  PREVIEW_TITLE,
} from './FilesArea'
import { DROP_FILES_TEXT } from './FilesAreaUploadTarget'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const FILE_ID = MOCK_ENTITY_ACTIONS_ENTITY_ID
const PROJECT_ID = MOCK_ENTITY_ACTIONS_PROJECT_ID
const FILE_NAME = 'data.csv'
const FAILING_PREVIEW_ERROR = 'The preview could not be downloaded'
const UPLOAD_NEW_VERSION_TEXT = 'Upload a new version'
const UPLOAD_FILE_TEXT = 'Upload or link to a file'
const UPLOAD_DIALOG_LABEL = 'Upload or Link to File'
const VIEW_FORUM_TEXT = 'View forum'
const SAVE_PROVENANCE_TEXT = 'Save provenance'
const DROPPED_FILE = new File(['a,b'], 'dropped.csv', { type: 'text/csv' })

const { handleUploads } = vi.hoisted(() => ({ handleUploads: vi.fn() }))

// The upload dialog uploads files from the browser; it has its own tests
vi.mock('@/components/EntityUpload/EntityUploadModal', () => {
  function EntityUploadModal({
    ref,
    entityId,
    open,
    onClose,
    onUploadReady,
  }: EntityUploadModalProps & { ref?: Ref<EntityUploadHandle> }) {
    useImperativeHandle(ref, () => ({ handleUploads }))
    useEffect(() => onUploadReady?.(), [onUploadReady])
    return open ? (
      <dialog open aria-label={UPLOAD_DIALOG_LABEL}>
        <p>{`Upload dialog for ${entityId}`}</p>
        <button onClick={onClose}>Finish</button>
      </dialog>
    ) : null
  }
  return { EntityUploadModal }
})
// An HTML file's preview fails as one whose download fails does
vi.mock('@/components/FilePreview/FileEntityPreview', () => ({
  default: ({ bundle }: { bundle: EntityBundle }) => {
    if (bundle.entity.name.endsWith('.html')) {
      throw new Error(FAILING_PREVIEW_ERROR)
    }
    return <p>{`Preview of ${bundle.entity.id}`}</p>
  },
}))

vi.spyOn(EntityPageEntityHeaderModule, 'default').mockImplementation(
  ({ hostActions }) => (
    <div>
      {hostActions?.UPLOAD_NEW_FILE?.onClick && (
        <button onClick={hostActions.UPLOAD_NEW_FILE.onClick}>
          {UPLOAD_NEW_VERSION_TEXT}
        </button>
      )}
    </div>
  ),
)
vi.spyOn(EntityPageActionMenuModule, 'default').mockImplementation(
  ({ hostActions }) => (
    <span>
      {hostActions?.UPLOAD_FILE?.onClick && (
        <button onClick={hostActions.UPLOAD_FILE.onClick}>
          {UPLOAD_FILE_TEXT}
        </button>
      )}
    </span>
  ),
)
vi.spyOn(EntityTreeTableModule, 'default').mockImplementation(props => (
  <p>{`Contents of ${props.rootId}`}</p>
))
const forumTable = vi
  .spyOn(ForumTableModule, 'default')
  .mockImplementation(props => (
    <>
      <button onClick={() => props.onClickLink('7', 'syn99')}>
        Thread in another project
      </button>
      <button onClick={() => props.onClickLink('8')}>
        Thread without a project
      </button>
      {'entityId' in props && (
        <button onClick={props.onViewForumClicked}>{VIEW_FORUM_TEXT}</button>
      )}
    </>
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

/** Renders the tab in a router; `showTarget` shows it another target, as the page does once it reloads the entity */
function renderFilesArea(target: ReadyEntityPageTarget) {
  const router = createMemoryRouter(
    [{ path: '*', element: <FilesAreaOfTarget /> }],
    { initialEntries: [`/Synapse:${target.bundle.entity.id}`] },
  )
  const { rerender } = render(
    <TargetContext value={target}>
      <RouterProvider router={router} />
    </TargetContext>,
    { wrapper: createWrapper() },
  )
  const showTarget = (nextTarget: ReadyEntityPageTarget) =>
    rerender(
      <TargetContext value={nextTarget}>
        <RouterProvider router={router} />
      </TargetContext>,
    )
  return { router, showTarget }
}

const queryDropZone = () =>
  screen.queryByRole('region', { name: FILE_DROP_ZONE_LABEL })

describe('FilesArea', () => {
  beforeEach(() => {
    handleUploads.mockClear()
  })

  describe('a file', () => {
    it('shows its preview beside its provenance, and the discussion threads about it', () => {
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
      expect(
        screen.getByRole('heading', {
          name: getDiscussionAboutTitle(FILE_NAME),
        }),
      ).toBeVisible()
      expect(forumTable).toHaveBeenRenderedWithProps(
        expect.objectContaining({
          entityId: FILE_ID,
          limit: DISCUSSION_THREADS_LIMIT,
          noBackgroundColor: true,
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
      expect(
        screen.getByRole('heading', {
          name: getDiscussionAboutTitle('report.html'),
        }),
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

    it('opens a thread about the file in the Discussion tab of the project the thread is in', async () => {
      const { router } = renderFilesArea(getTarget(fileBundle))

      await userEvent.click(
        screen.getByRole('button', { name: 'Thread in another project' }),
      )
      expect(router.state.location.pathname).toBe(
        getDiscussionThreadPath('syn99', '7'),
      )

      await userEvent.click(
        screen.getByRole('button', { name: 'Thread without a project' }),
      )
      expect(router.state.location.pathname).toBe(
        getDiscussionThreadPath(PROJECT_ID, '8'),
      )
    })

    it("opens the project's forum when there are no threads about the file", async () => {
      const { router } = renderFilesArea(getTarget(fileBundle))

      await userEvent.click(
        screen.getByRole('button', { name: VIEW_FORUM_TEXT }),
      )

      expect(router.state.location.pathname).toBe(
        getSynapsePlacePath({ entityId: PROJECT_ID, area: 'discussion' }),
      )
    })

    it('uploads files dropped on the tab, or chosen from the menu, to a new version of the file', async () => {
      renderFilesArea(getTarget(fileBundle))
      const preview = screen.getByText(`Preview of ${FILE_ID}`)

      fireEvent.dragEnter(preview, createFileDragEventInit([DROPPED_FILE]))
      expect(queryDropZone()).toHaveTextContent(DROP_FILES_TEXT)
      fireEvent.drop(preview, createFileDragEventInit([DROPPED_FILE]))

      expect(handleUploads).toHaveBeenCalledExactlyOnceWith([DROPPED_FILE])
      const dialog = screen.getByRole('dialog', { name: UPLOAD_DIALOG_LABEL })
      expect(dialog).toHaveTextContent(`for ${FILE_ID}`)
      expect(queryDropZone()).not.toBeInTheDocument()
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Finish' }),
      )
      expect(invalidateEntity).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        FILE_ID,
      )

      await userEvent.click(
        screen.getByRole('button', { name: UPLOAD_NEW_VERSION_TEXT }),
      )
      expect(
        screen.getByRole('dialog', { name: UPLOAD_DIALOG_LABEL }),
      ).toHaveTextContent(`for ${FILE_ID}`)
    })

    describe('once it has changed', () => {
      beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true })
      })
      afterEach(() => {
        vi.useRealTimers()
      })

      it('says so and reloads it, then shows its current provenance and checks it again', async () => {
        let currentEtag = 'changed'
        server.use(
          http.get(`${REPO}/entity/:id`, () =>
            HttpResponse.json({ ...fileBundle.entity, etag: currentEtag }),
          ),
        )
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
        const { showTarget } = renderFilesArea(getTarget(fileBundle))
        const shownGraph = screen.getByText(/Provenance graph/).textContent

        await act(() => vi.advanceTimersByTimeAsync(ENTITY_REFRESH_INTERVAL_MS))
        expect(await screen.findByText(OUT_OF_DATE_TEXT)).toBeVisible()
        await user.click(screen.getByRole('button', { name: REFRESH_TEXT }))

        expect(invalidateEntity).toHaveBeenCalledWith(
          expect.anything(),
          expect.anything(),
          FILE_ID,
        )
        expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument()

        showTarget(getTarget(withEntity(fileBundle, { etag: 'changed' })))

        expect(screen.getByText(/Provenance graph/).textContent).not.toBe(
          shownGraph,
        )
        currentEtag = 'changed-again'
        await act(() => vi.advanceTimersByTimeAsync(ENTITY_REFRESH_INTERVAL_MS))
        expect(await screen.findByText(OUT_OF_DATE_TEXT)).toBeVisible()
      })

      it('checks at once when the entity was loaded a check interval ago', async () => {
        server.use(
          http.get(`${REPO}/entity/:id`, () =>
            HttpResponse.json({ ...fileBundle.entity, etag: 'changed' }),
          ),
        )
        renderFilesArea({
          ...getTarget(fileBundle),
          bundleUpdatedAt: Date.now() - ENTITY_REFRESH_INTERVAL_MS,
        })

        expect(await screen.findByText(OUT_OF_DATE_TEXT)).toBeVisible()
      })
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
    it('heads its files with the tab title and the menu, whose upload uploads to the project', async () => {
      renderFilesArea(getTarget(projectBundle))

      expect(
        screen.getByRole('heading', {
          level: 3,
          name: ENTITY_AREA_TITLES.files,
        }),
      ).toBeVisible()
      expect(screen.getByText(`Contents of ${PROJECT_ID}`)).toBeVisible()
      await userEvent.click(
        screen.getByRole('button', { name: UPLOAD_FILE_TEXT }),
      )
      expect(
        screen.getByRole('dialog', { name: UPLOAD_DIALOG_LABEL }),
      ).toHaveTextContent(`for ${PROJECT_ID}`)
    })
  })
})
