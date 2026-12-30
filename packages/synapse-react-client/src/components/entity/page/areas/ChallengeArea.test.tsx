import * as SubmitToChallengeDialogModule from '@/components/entity/actions/challenge/SubmitToChallengeDialog'
import * as EntityPageActionMenuModule from '@/components/entity/actions/EntityPageActionMenu'
import { getEvaluationSharingTitle } from '@/components/Evaluation/EvaluationAclEditorDialog'
import * as UserOrTeamBadgeModule from '@/components/UserOrTeamBadge/UserOrTeamBadge'
import { getMockEntityActionBundle } from '@/mocks/entity/mockEntityActionBundles'
import { mockEvaluationQueue } from '@/mocks/entity/mockEvaluationQueue'
import { getNoChallengeHandler } from '@/mocks/msw/handlers/challengeHandlers'
import {
  getEntityEvaluationsHandler,
  getEvaluationByIdHandler,
} from '@/mocks/msw/handlers/evaluationHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  createIsEditingStore,
  IsEditingStore,
} from '@/utils/context/GlobalIsEditingContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getChallengeAreaPath } from '@/utils/places/ChallengePlaceToken'
import { parsePlaceUrl } from '@/utils/places/PlaceUrl'
import { parseSynapsePlaceToken } from '@/utils/places/SynapsePlaceToken'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Evaluation } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  createMemoryRouter,
  DataRouter,
  RouterProvider,
  useLocation,
} from 'react-router'
import ChallengeArea, { BACK_TO_CHALLENGE_TEXT } from './ChallengeArea'
import { ReadyEntityPageTarget } from './EntityAreaProps'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PROJECT_ID = 'syn8194'
const PROJECT_NAME = 'Challenge project'
const ADD_EVALUATION_QUEUE_TEXT = 'Add Evaluation Queue'

const projectBundle = getMockEntityActionBundle(EntityType.project)
const sharedQueue: Evaluation = {
  ...mockEvaluationQueue,
  id: '81941',
  name: 'Shared queue',
  contentSource: PROJECT_ID,
}
const otherQueue: Evaluation = {
  ...mockEvaluationQueue,
  id: '81942',
  name: 'Queue the user cannot share',
  contentSource: PROJECT_ID,
}

// Renders the host actions the tab supplies, so tests can run them
vi.spyOn(EntityPageActionMenuModule, 'default').mockImplementation(props => (
  <div>
    {Object.entries(props.hostActions ?? {}).map(([name, action]) => (
      <button key={name} onClick={() => action.onClick?.()}>
        {name === 'ADD_EVALUATION_QUEUE' ? ADD_EVALUATION_QUEUE_TEXT : name}
      </button>
    ))}
  </div>
))
vi.spyOn(UserOrTeamBadgeModule, 'default').mockImplementation(() => <span />)
vi.spyOn(SubmitToChallengeDialogModule, 'default').mockImplementation(props => (
  <p>
    {`Submit to ${props.evaluationIds?.join(',')} with ${props.entity?.id ?? 'no entity'}`}
  </p>
))

function ChallengeAreaRoute() {
  const { pathname } = useLocation()
  const place = parseSynapsePlaceToken(parsePlaceUrl(pathname)!.token)
  const target: ReadyEntityPageTarget = {
    status: 'ready',
    bundle: projectBundle,
    isCurrentVersion: true,
    project: { id: PROJECT_ID, name: PROJECT_NAME, bundle: projectBundle },
    area: 'challenge',
    areaToken: place.areaToken,
  }
  return <ChallengeArea target={target} />
}

/**
 * Serves the project's queues, without rounds: `shareable`, whose permissions the user may change, and one they may
 * not
 */
function mockQueues(shareable: Evaluation[] = [sharedQueue]) {
  const evaluations = [...shareable, otherQueue]
  server.use(
    getNoChallengeHandler(REPO_ORIGIN),
    getEntityEvaluationsHandler(
      REPO_ORIGIN,
      evaluations,
      shareable.map(({ id }) => id!),
    ),
    getEvaluationByIdHandler(REPO_ORIGIN, evaluations),
    http.post(`${REPO_ORIGIN}/repo/v1/evaluation/:evalId/round/list`, () =>
      HttpResponse.json({ page: [] }),
    ),
  )
}

function renderArea(
  path = getChallengeAreaPath(PROJECT_ID),
  isEditingStore?: IsEditingStore,
) {
  const router = createMemoryRouter(
    [{ path: '*', element: <ChallengeAreaRoute /> }],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />, {
    wrapper: createWrapper(undefined, isEditingStore),
  })
  return router
}

async function waitForPath(router: DataRouter, path: string) {
  await waitFor(() => expect(router.state.location.pathname).toBe(path))
}

async function openCardMenu(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: 'Options' }))
}

async function confirmDeletion(user: UserEvent) {
  const dialog = await screen.findByRole('dialog', {
    name: 'Delete Evaluation Queue?',
  })
  await user.click(within(dialog).getByRole('checkbox'))
  await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
}

describe('ChallengeArea', () => {
  it('shows a card for each queue whose permissions the user may change', async () => {
    mockQueues()
    renderArea()

    expect(
      await screen.findByText(`${sharedQueue.name} (${sharedQueue.id})`),
    ).toBeVisible()
    expect(
      screen.queryByText(new RegExp(otherQueue.name!)),
    ).not.toBeInTheDocument()
  })

  it('opens the editor of a new queue from Add Evaluation Queue, with the way back to the tab', async () => {
    mockQueues()
    const user = userEvent.setup()
    const router = renderArea()

    await user.click(
      await screen.findByRole('button', { name: ADD_EVALUATION_QUEUE_TEXT }),
    )

    await waitForPath(
      router,
      getChallengeAreaPath(PROJECT_ID, { view: 'createEvaluation' }),
    )
    expect(await screen.findByText('Create Evaluation Queue')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: ADD_EVALUATION_QUEUE_TEXT }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: BACK_TO_CHALLENGE_TEXT }))
    await waitForPath(router, getChallengeAreaPath(PROJECT_ID))
    expect(
      await screen.findByText(`${sharedQueue.name} (${sharedQueue.id})`),
    ).toBeVisible()
  })

  it('names a new queue in the URL once it is saved, keeping its editor and without asking about unsaved changes', async () => {
    const createdQueue: Evaluation = {
      ...sharedQueue,
      id: '81943',
      name: 'New queue',
      description: 'Described on the server',
    }
    let createdQueueRequests = 0
    mockQueues([sharedQueue, createdQueue])
    server.use(
      http.post(`${REPO_ORIGIN}/repo/v1/evaluation`, async ({ request }) => {
        const body = (await request.json()) as Evaluation
        return HttpResponse.json({ ...body, id: createdQueue.id })
      }),
      http.get(`${REPO_ORIGIN}/repo/v1/evaluation/${createdQueue.id}`, () => {
        createdQueueRequests++
        return HttpResponse.json(createdQueue)
      }),
    )
    const isEditingStore = createIsEditingStore()
    const user = userEvent.setup()
    const router = renderArea(
      getChallengeAreaPath(PROJECT_ID, { view: 'createEvaluation' }),
      isEditingStore,
    )
    // Whether the host would ask about unsaved changes when each navigation happens
    const isEditingAtNavigations: boolean[] = []
    router.subscribe(() =>
      isEditingAtNavigations.push(isEditingStore.getSnapshot()),
    )

    await user.type(
      await screen.findByRole('textbox', { name: 'Name' }),
      createdQueue.name!,
    )
    expect(isEditingStore.getSnapshot()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitForPath(
      router,
      getChallengeAreaPath(PROJECT_ID, {
        view: 'editEvaluation',
        evaluationId: createdQueue.id!,
      }),
    )
    expect(router.state.historyAction).toBe('REPLACE')
    expect(isEditingAtNavigations).toEqual([false])
    expect(await screen.findByText('Successfully saved.')).toBeVisible()
    // The saved queue is loaded once, by the editor that saved it
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue(
        createdQueue.description,
      ),
    )
    expect(createdQueueRequests).toBe(1)
  })

  it('shows the queues as they are now on returning from the editor', async () => {
    mockQueues()
    const user = userEvent.setup()
    renderArea()
    // The list is loaded before the editor opens, as when the user opens it from the tab
    await openCardMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    await screen.findByText('Edit Evaluation Queue')

    // The queue as the editor left it
    mockQueues([{ ...sharedQueue, name: 'Renamed' }])
    await user.click(screen.getByRole('link', { name: BACK_TO_CHALLENGE_TEXT }))

    expect(await screen.findByText(`Renamed (${sharedQueue.id})`)).toBeVisible()
  })

  it("opens a queue's editor from its card's Edit", async () => {
    mockQueues()
    const user = userEvent.setup()
    const router = renderArea()

    await openCardMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))

    await waitForPath(
      router,
      getChallengeAreaPath(PROJECT_ID, {
        view: 'editEvaluation',
        evaluationId: sharedQueue.id!,
      }),
    )
    expect(await screen.findByText('Edit Evaluation Queue')).toBeVisible()
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue(
        sharedQueue.name,
      ),
    )
  })

  it('returns to the tab once the queue in the editor is deleted', async () => {
    mockQueues()
    const user = userEvent.setup()
    const router = renderArea(
      getChallengeAreaPath(PROJECT_ID, {
        view: 'editEvaluation',
        evaluationId: sharedQueue.id!,
      }),
    )

    await screen.findByText('Edit Evaluation Queue')
    await user.click(await screen.findByRole('button', { name: 'Options' }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }))
    await confirmDeletion(user)

    await waitForPath(router, getChallengeAreaPath(PROJECT_ID))
    expect(
      await screen.findByRole('button', { name: ADD_EVALUATION_QUEUE_TEXT }),
    ).toBeVisible()
  })

  it('removes a queue deleted from its card', async () => {
    mockQueues()
    const user = userEvent.setup()
    renderArea()

    await openCardMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }))
    // The project's queues once the shared one is gone
    mockQueues([])
    await confirmDeletion(user)

    await waitFor(() =>
      expect(
        screen.queryByText(`${sharedQueue.name} (${sharedQueue.id})`),
      ).not.toBeInTheDocument(),
    )
  })

  it("opens a queue's sharing settings from its card's Modify Access", async () => {
    mockQueues()
    const user = userEvent.setup()
    renderArea()

    await openCardMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Modify Access' }))

    expect(
      await screen.findByRole('dialog', {
        name: getEvaluationSharingTitle(sharedQueue.name!, sharedQueue.id!),
      }),
    ).toBeVisible()
  })

  it("opens the submitter for the card's queue, without an entity", async () => {
    mockQueues()
    const user = userEvent.setup()
    renderArea()

    await user.click(await screen.findByRole('button', { name: 'Submit' }))

    expect(
      screen.getByText(`Submit to ${sharedQueue.id} with no entity`),
    ).toBeVisible()
  })

  it('shows why the queues could not be loaded', async () => {
    const reason = 'The server is down'
    server.use(
      getNoChallengeHandler(REPO_ORIGIN),
      http.get(`${REPO_ORIGIN}/repo/v1/entity/:id/evaluation`, () =>
        HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason,
          },
          { status: 500 },
        ),
      ),
    )
    renderArea()

    expect(await screen.findByText(reason)).toBeVisible()
  })
})
