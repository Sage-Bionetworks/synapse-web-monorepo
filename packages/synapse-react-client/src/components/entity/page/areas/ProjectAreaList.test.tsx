import * as EntityTreeTableModule from '@/components/EntityTreeTable/EntityTreeTable'
import { DATASETS_HELP_URL } from '@/components/entity/actions/dialogs/CreateDatasetDialog'
import {
  ENTITY_AREA_TITLES,
  getProjectListTypes,
  ProjectListArea,
} from '@/components/entity/page/entityPageAreas'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import ProjectAreaList, {
  DATASETS_DESCRIPTION,
  LEARN_MORE_TEXT,
  PROJECT_LIST_DISPLAY,
} from './ProjectAreaList'
import * as ProjectAreaMenuModule from './ProjectAreaMenu'

const PROJECT_ID = 'syn100'
const CHILD_ID = 'syn200'

vi.spyOn(ProjectAreaMenuModule, 'default').mockImplementation(({ area }) => (
  <span>{`Menu of ${area}`}</span>
))
const entityTreeTable = vi
  .spyOn(EntityTreeTableModule, 'default')
  .mockImplementation(({ rootId, emptyContent, onEntityIdClicked }) => (
    <div>
      <button onClick={() => onEntityIdClicked?.(CHILD_ID)}>
        {`Open a child of ${rootId}`}
      </button>
      {emptyContent}
    </div>
  ))

function renderList(area: ProjectListArea) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: <ProjectAreaList projectId={PROJECT_ID} area={area} />,
      },
    ],
    { initialEntries: [`/Synapse:${PROJECT_ID}/${area}/`] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('ProjectAreaList', () => {
  it.each(['tables', 'datasets'] as const)(
    "heads the %s list with the tab's title and lists the newest first with their columns",
    area => {
      renderList(area)

      expect(
        screen.getByRole('heading', { name: ENTITY_AREA_TITLES[area] }),
      ).toBeVisible()
      expect(screen.getByText(`Menu of ${area}`)).toBeVisible()
      expect(entityTreeTable).toHaveBeenRenderedWithProps(
        expect.objectContaining({
          rootId: PROJECT_ID,
          showRootNode: false,
          includeTypes: getProjectListTypes(area),
          columnSet: area,
        }),
      )
      expect(
        screen.getByText(PROJECT_LIST_DISPLAY[area].emptyText!),
      ).toBeVisible()
    },
  )

  it('describes datasets, with a link to their documentation', () => {
    renderList('datasets')

    expect(
      screen.getByText(DATASETS_DESCRIPTION, { exact: false }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: LEARN_MORE_TEXT })).toHaveAttribute(
      'href',
      DATASETS_HELP_URL,
    )
  })

  it('does not describe tables', () => {
    renderList('tables')

    expect(
      screen.queryByText(DATASETS_DESCRIPTION, { exact: false }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: LEARN_MORE_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('says what the Tables and Datasets lists hold when empty', () => {
    expect(PROJECT_LIST_DISPLAY.tables.emptyText).toBe(
      '— There are no Tables associated with this project. Any Tables you create in this project will appear here.',
    )
    expect(PROJECT_LIST_DISPLAY.datasets.emptyText).toBe(
      '— There are no Datasets associated with this project. Any Datasets you create in this project will appear here.',
    )
  })

  it.each(['files', 'docker'] as const)(
    'keeps the file columns, order and empty message in the %s list',
    area => {
      renderList(area)

      expect(entityTreeTable).toHaveBeenRenderedWithProps(
        expect.objectContaining({
          columnSet: 'files',
          emptyContent: undefined,
        }),
      )
      expect(
        screen.queryByText(DATASETS_DESCRIPTION, { exact: false }),
      ).not.toBeInTheDocument()
    },
  )

  it('heads the Files list with its title', () => {
    renderList('files')
    expect(screen.getByRole('heading', { name: 'Files' })).toBeVisible()
  })

  it('does not head the Docker list', () => {
    renderList('docker')
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })

  it('opens a child in the tab', async () => {
    const router = renderList('datasets')

    await userEvent.click(
      screen.getByRole('button', { name: `Open a child of ${PROJECT_ID}` }),
    )

    expect(router.state.location.pathname).toBe(
      `/Synapse:${CHILD_ID}/datasets/`,
    )
  })
})
