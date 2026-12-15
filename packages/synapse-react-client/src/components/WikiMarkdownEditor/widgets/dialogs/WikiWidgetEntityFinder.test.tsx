import type { EntityFinderModalProps } from '@/components/EntityFinder/EntityFinderModal'
import { FinderScope } from '@/components/EntityFinder/tree/EntityTree'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityPath, ObjectType } from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  WikiWidgetEntityFinder,
  WikiWidgetEntityFinderProps,
} from './WikiWidgetEntityFinder'
import { TEST_WIKI_PAGE } from './wikiWidgetDialogTestUtils'

const MODAL_NAME = 'Entity finder modal'

const finderModal = vi.hoisted(() => ({
  props: undefined as EntityFinderModalProps | undefined,
}))

vi.mock(import('@/components/EntityFinder/EntityFinderModal'), () => ({
  EntityFinderModal: (props: EntityFinderModalProps) => {
    finderModal.props = props
    return <dialog open aria-label={MODAL_NAME} />
  },
}))

const ROOT_ID = 'syn4489'
const PROJECT_ID = 'syn100'

const ENTITY_PATH: EntityPath = {
  path: [
    {
      id: ROOT_ID,
      name: 'root',
      type: 'org.sagebionetworks.repo.model.Folder',
    },
    {
      id: PROJECT_ID,
      name: 'My project',
      type: 'org.sagebionetworks.repo.model.Project',
    },
    {
      id: TEST_WIKI_PAGE.ownerObjectId,
      name: 'Wiki owner',
      type: 'org.sagebionetworks.repo.model.Folder',
    },
  ],
}

function renderFinder(props: Partial<WikiWidgetEntityFinderProps> = {}) {
  return render(
    <WikiWidgetEntityFinder
      open
      wikiPage={TEST_WIKI_PAGE}
      selectMultiple={false}
      selectableTypes={[EntityType.file]}
      onConfirm={vi.fn()}
      onCancel={vi.fn()}
      {...props}
    />,
    { wrapper: createWrapper() },
  )
}

async function findModalConfiguration() {
  await screen.findByRole('dialog', { name: MODAL_NAME })
  return finderModal.props!.configuration
}

describe('WikiWidgetEntityFinder', () => {
  beforeEach(() => {
    finderModal.props = undefined
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${ENTITY_ID(':entityId')}/path`,
        () => HttpResponse.json(ENTITY_PATH),
      ),
    )
  })

  it("opens in the current project, the second entry of the wiki owner's path", async () => {
    renderFinder()
    expect(await findModalConfiguration()).toMatchObject({
      projectId: PROJECT_ID,
      initialScope: FinderScope.CURRENT_PROJECT,
      initialContainer: PROJECT_ID,
    })
  })

  it('opens on the projects the user created when told not to open in the project', async () => {
    renderFinder({ opensInProject: false })
    expect(await findModalConfiguration()).toMatchObject({
      projectId: PROJECT_ID,
      initialScope: FinderScope.CREATED_BY_ME,
      initialContainer: null,
    })
  })

  it('opens on the projects the user created for a wiki not owned by an entity', async () => {
    renderFinder({
      wikiPage: { ...TEST_WIKI_PAGE, ownerObjectType: ObjectType.EVALUATION },
    })
    expect(await findModalConfiguration()).toMatchObject({
      projectId: undefined,
      initialScope: FinderScope.CREATED_BY_ME,
      initialContainer: null,
    })
  })

  it('uses a given scope and container, including a null container', async () => {
    renderFinder({
      initialScope: FinderScope.ALL_PROJECTS,
      initialContainer: null,
    })
    expect(await findModalConfiguration()).toMatchObject({
      initialScope: FinderScope.ALL_PROJECTS,
      initialContainer: null,
    })
  })

  it('renders nothing while closed', () => {
    renderFinder({ open: false })
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
