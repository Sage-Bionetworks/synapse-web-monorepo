import { getNoChallengeHandler } from '@/mocks/msw/handlers/challengeHandlers'
import { server } from '@/mocks/msw/server'
import {
  MOCK_EVALUATION_ID,
  MOCK_EVALUATION_NAME,
  MOCK_EVALUATION_RECEIPT_MESSAGE,
  mockEvaluationQueue,
} from '@/mocks/entity/mockEvaluationQueue'
import { EntityFinderModalProps } from '@/components/EntityFinder/EntityFinderModal'
import { MOCK_TEAM_ID, mockTeamData } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { MOCK_ELIGIBILITY_STATE_HASH } from '@/mocks/msw/handlers/evaluationHandlers'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
  DockerRepository,
  Entity,
  FILE_ENTITY_CONCRETE_TYPE_VALUE,
  FileEntity,
  Reference,
} from '@sage-bionetworks/synapse-types'
import {
  getDefaultNormalizer,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import SubmitToChallengeDialog, {
  ENTITY_FINDER_PROMPT,
  FIND_ENTITY_BUTTON_TEXT,
  getChallengeLookupErrorMessage,
  getSubmitStep,
  NEXT_BUTTON_TEXT,
  OK_BUTTON_TEXT,
  NO_COMMITS_SELECTED_MESSAGE,
  NO_ELIGIBLE_CONTRIBUTORS_MESSAGE,
  NO_ENTITY_SELECTED_MESSAGE,
  NO_EVALUATION_SELECTED_MESSAGE,
  NOT_PARTICIPATING_MESSAGE,
  PLEASE_MAKE_SELECTION_MESSAGE,
  SELECT_COMMIT_PROMPT,
  SELECT_ENTITY_LABEL,
  SELECT_EVALUATIONS_LABEL,
  SINGLE_EVALUATION_LABEL,
  SUBMISSION_NAME_LABEL,
  SUBMIT_BUTTON_TEXT,
  SUBMIT_TO_CHALLENGE_TITLE,
  THANK_YOU_FOR_SUBMISSION_TITLE,
  ZERO_COMMITS_ERROR,
} from './SubmitToChallengeDialog'
import {
  getTeamNotRegisteredMessage,
  NO_REGISTERED_TEAMS_TEXT,
  REGISTER_A_TEAM_LINK_TEXT,
  SUBMIT_AS_INDIVIDUAL_LABEL,
  SUBMIT_AS_TEAM_LABEL,
} from './TeamSubmissionFields'

const FAKE_FINDER_CONFIRM = 'Confirm finder selection'
// What the fake entity finder reports as selected when confirmed
let finderSelection: Reference[] = []

vi.mock(
  import('@/components/EntityFinder/EntityFinderModal'),
  async importOriginal => ({
    ...(await importOriginal()),
    EntityFinderModal: ({
      show,
      promptCopy,
      onConfirm,
    }: EntityFinderModalProps) =>
      show ? (
        <dialog open aria-label={promptCopy}>
          <button onClick={() => onConfirm(finderSelection)}>
            {FAKE_FINDER_CONFIRM}
          </button>
        </dialog>
      ) : null,
  }),
)

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const CURRENT_ETAG = 'current-etag'

const fileEntity: FileEntity = {
  id: 'syn60',
  name: 'predictions.csv',
  parentId: 'syn59',
  concreteType: FILE_ENTITY_CONCRETE_TYPE_VALUE,
  dataFileHandleId: '100',
  versionNumber: 2,
  etag: 'viewed-etag',
}

const dockerRepository: DockerRepository = {
  id: 'syn70',
  name: 'model',
  parentId: 'syn59',
  concreteType: DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
  repositoryName: 'docker.synapse.org/syn59/model',
  isManaged: true,
}

const DOCKER_DIGEST = 'sha256:0123456789abcdef'

type CapturedSubmission = {
  body: Record<string, unknown>
  url: URL
}

/** Serves the entity at its current etag, records each submission, and returns the records */
function captureSubmissions(entity: Entity) {
  const submissions: CapturedSubmission[] = []
  server.use(
    http.get(`${REPO}/repo/v1/entity/:id`, () =>
      HttpResponse.json({ ...entity, etag: CURRENT_ETAG }),
    ),
    http.post(`${REPO}/repo/v1/evaluation/submission`, async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>
      submissions.push({ body, url: new URL(request.url) })
      return HttpResponse.json({ ...body, id: '1' })
    }),
  )
  return submissions
}

/** Next waits for the selected queue's challenge to be looked up */
async function clickNext(user: UserEvent) {
  const next = screen.getByRole('button', { name: NEXT_BUTTON_TEXT })
  await waitFor(() => expect(next).toBeEnabled())
  await user.click(next)
}

function serveRegisteredTeam() {
  server.use(
    http.get(`${REPO}/repo/v1/challenge/:challengeId/submissionTeams`, () =>
      HttpResponse.json({
        results: [String(MOCK_TEAM_ID)],
        totalNumberOfResults: 1,
      }),
    ),
  )
}

function renderDialog(entity: Entity = fileEntity) {
  const onClose = vi.fn()
  render(<SubmitToChallengeDialog open onClose={onClose} entity={entity} />, {
    wrapper: createWrapper(),
  })
  return { onClose }
}

describe('SubmitToChallengeDialog', () => {
  it('submits the viewed version directly to a queue that is not part of a challenge', async () => {
    server.use(getNoChallengeHandler(REPO))
    const submissions = captureSubmissions(fileEntity)
    const user = userEvent.setup()
    renderDialog()

    screen.getByRole('heading', { name: SUBMIT_TO_CHALLENGE_TITLE })
    await screen.findByText(SINGLE_EVALUATION_LABEL)
    screen.getByText(MOCK_EVALUATION_NAME)
    await user.type(
      screen.getByRole('textbox', { name: SUBMISSION_NAME_LABEL }),
      'Round 1',
    )
    await clickNext(user)

    await screen.findByRole('heading', { name: THANK_YOU_FOR_SUBMISSION_TITLE })
    screen.getByText(MOCK_EVALUATION_RECEIPT_MESSAGE)
    expect(submissions).toHaveLength(1)
    expect(submissions[0].body).toEqual({
      entityId: fileEntity.id,
      evaluationId: mockEvaluationQueue.id,
      userId: String(MOCK_USER_ID),
      versionNumber: fileEntity.versionNumber,
      name: 'Round 1',
    })
    expect(submissions[0].url.searchParams.get('etag')).toBe(CURRENT_ETAG)
    expect(submissions[0].url.searchParams.get('challengeEndpoint')).toBe(
      `${getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)}Synapse:`,
    )
  })

  it('submits as an individual to a challenge queue when the user has no registered team', async () => {
    const submissions = captureSubmissions(fileEntity)
    const user = userEvent.setup()
    renderDialog()

    await screen.findByText(MOCK_EVALUATION_NAME)
    await clickNext(user)

    const individual = await screen.findByRole('radio', {
      name: SUBMIT_AS_INDIVIDUAL_LABEL,
    })
    expect(individual).toBeChecked()
    await user.click(screen.getByRole('radio', { name: SUBMIT_AS_TEAM_LABEL }))
    screen.getByText(NO_REGISTERED_TEAMS_TEXT)
    screen.getByRole('button', { name: REGISTER_A_TEAM_LINK_TEXT })
    await user.click(individual)
    await user.click(screen.getByRole('button', { name: SUBMIT_BUTTON_TEXT }))

    await screen.findByRole('heading', { name: THANK_YOU_FOR_SUBMISSION_TITLE })
    expect(submissions).toHaveLength(1)
    expect(submissions[0].body.teamId).toBeUndefined()
    expect(submissions[0].body.contributors).toBeUndefined()
  })

  it("submits with the user's registered team and its eligible members", async () => {
    serveRegisteredTeam()
    const submissions = captureSubmissions(fileEntity)
    const user = userEvent.setup()
    renderDialog()

    await screen.findByText(MOCK_EVALUATION_NAME)
    await clickNext(user)

    expect(
      await screen.findByRole('radio', { name: SUBMIT_AS_TEAM_LABEL }),
    ).toBeChecked()
    expect(screen.getByRole('combobox')).toHaveTextContent(mockTeamData.name)
    expect(await screen.findByRole('checkbox')).toBeChecked()
    await user.click(screen.getByRole('button', { name: SUBMIT_BUTTON_TEXT }))

    await screen.findByRole('heading', { name: THANK_YOU_FOR_SUBMISSION_TITLE })
    expect(submissions[0].body).toMatchObject({
      teamId: mockTeamData.id,
      contributors: [{ principalId: String(MOCK_USER_ID) }],
    })
    expect(
      submissions[0].url.searchParams.get('submissionEligibilityHash'),
    ).toBe(String(MOCK_ELIGIBILITY_STATE_HASH))
  })

  it('does not submit with a team that is not registered for the challenge', async () => {
    serveRegisteredTeam()
    server.use(
      http.get(
        `${REPO}/repo/v1/evaluation/:evalId/team/:id/submissionEligibility`,
        () =>
          HttpResponse.json({
            teamEligibility: {
              isEligible: false,
              isRegistered: false,
              isQuotaFilled: false,
            },
            membersEligibility: [],
            eligibilityStateHash: 1,
          }),
      ),
    )
    const submissions = captureSubmissions(fileEntity)
    const user = userEvent.setup()
    renderDialog()

    await screen.findByText(MOCK_EVALUATION_NAME)
    await clickNext(user)
    await screen.findByText(getTeamNotRegisteredMessage(mockTeamData.name))
    await user.click(screen.getByRole('button', { name: SUBMIT_BUTTON_TEXT }))

    screen.getByText(NO_ELIGIBLE_CONTRIBUTORS_MESSAGE)
    expect(submissions).toHaveLength(0)
  })

  it('asks for a queue when the user may submit to several', async () => {
    server.use(
      http.get(`${REPO}/repo/v1/evaluation/available`, () =>
        HttpResponse.json({
          results: [
            mockEvaluationQueue,
            { ...mockEvaluationQueue, id: '2', name: 'Second queue' },
          ],
          totalNumberOfResults: 2,
        }),
      ),
    )
    const user = userEvent.setup()
    renderDialog()

    await screen.findByText(SELECT_EVALUATIONS_LABEL)
    await clickNext(user)

    expect(screen.getByText(NO_EVALUATION_SELECTED_MESSAGE)).toBeVisible()
  })

  it('says so when the user may not submit to any queue', async () => {
    server.use(
      http.get(`${REPO}/repo/v1/evaluation/available`, () =>
        HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
      ),
    )
    renderDialog()

    await screen.findByText(NOT_PARTICIPATING_MESSAGE)
    expect(
      screen.getByRole('button', { name: NEXT_BUTTON_TEXT }),
    ).toBeDisabled()
  })

  it('reports a failure to look up the queue’s challenge', async () => {
    const reason = 'Internal server error'
    server.use(
      http.get(`${REPO}/repo/v1/entity/:id/challenge`, () =>
        HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason,
          },
          // Not a status the client retries
          { status: 500 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderDialog()

    await screen.findByText(MOCK_EVALUATION_NAME)
    await clickNext(user)

    expect(
      await screen.findByText(getChallengeLookupErrorMessage(reason)),
    ).toBeVisible()
  })

  it('looks the challenge up again on Next after the lookup failed', async () => {
    server.use(
      http.get(
        `${REPO}/repo/v1/entity/:id/challenge`,
        () =>
          HttpResponse.json(
            {
              concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
              reason: 'Internal server error',
            },
            { status: 500 },
          ),
        { once: true },
      ),
    )
    const user = userEvent.setup()
    renderDialog()

    await screen.findByText(MOCK_EVALUATION_NAME)
    await clickNext(user)

    expect(
      await screen.findByRole('radio', { name: SUBMIT_AS_INDIVIDUAL_LABEL }),
    ).toBeChecked()
  })

  it('disables Next while the challenge is looked up', async () => {
    const lookup = Promise.withResolvers<void>()
    server.use(
      http.get(`${REPO}/repo/v1/entity/:id/challenge`, async () => {
        await lookup.promise
        return HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: 'No challenge is associated with this project.',
          },
          { status: 404 },
        )
      }),
    )
    captureSubmissions(fileEntity)
    const user = userEvent.setup()
    renderDialog()

    await screen.findByText(MOCK_EVALUATION_NAME)
    const next = screen.getByRole('button', { name: NEXT_BUTTON_TEXT })
    expect(next).toBeDisabled()
    lookup.resolve()
    await clickNext(user)

    await screen.findByRole('heading', { name: THANK_YOU_FOR_SUBMISSION_TITLE })
  })

  it('submits directly when the user cannot read the queue’s project', async () => {
    server.use(
      http.get(`${REPO}/repo/v1/entity/:id/challenge`, () =>
        HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: 'Forbidden',
          },
          { status: 403 },
        ),
      ),
    )
    const submissions = captureSubmissions(fileEntity)
    const user = userEvent.setup()
    renderDialog()

    await screen.findByText(MOCK_EVALUATION_NAME)
    await clickNext(user)

    await screen.findByRole('heading', { name: THANK_YOU_FOR_SUBMISSION_TITLE })
    expect(submissions).toHaveLength(1)
  })

  it('shows the error and stays open when the submission is rejected', async () => {
    const reason = 'The queue is closed'
    captureSubmissions(fileEntity)
    server.use(
      getNoChallengeHandler(REPO),
      http.post(`${REPO}/repo/v1/evaluation/submission`, () =>
        HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason,
          },
          { status: 403 },
        ),
      ),
    )
    const user = userEvent.setup()
    const { onClose } = renderDialog()

    await screen.findByText(MOCK_EVALUATION_NAME)
    await clickNext(user)

    await screen.findByText(reason)
    screen.getByRole('heading', { name: SUBMIT_TO_CHALLENGE_TITLE })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes with OK after the thank-you', async () => {
    server.use(getNoChallengeHandler(REPO))
    captureSubmissions(fileEntity)
    const user = userEvent.setup()
    const { onClose } = renderDialog()

    await screen.findByText(MOCK_EVALUATION_NAME)
    await clickNext(user)
    await screen.findByRole('heading', { name: THANK_YOU_FOR_SUBMISSION_TITLE })
    await user.click(screen.getByRole('button', { name: OK_BUTTON_TEXT }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('cannot be closed while the submission is being sent', async () => {
    captureSubmissions(fileEntity)
    // Held until released, so the submission is still being sent when Escape is pressed
    let releaseSubmission: () => void = () => {}
    const submissionHeld = new Promise<void>(resolve => {
      releaseSubmission = resolve
    })
    server.use(
      getNoChallengeHandler(REPO),
      http.post(`${REPO}/repo/v1/evaluation/submission`, async () => {
        await submissionHeld
        return HttpResponse.json({ id: '1' })
      }),
    )
    const user = userEvent.setup()
    const { onClose } = renderDialog()

    await screen.findByText(MOCK_EVALUATION_NAME)
    await clickNext(user)
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled(),
    )
    await user.keyboard('{Escape}')
    releaseSubmission()

    await screen.findByRole('heading', { name: THANK_YOU_FOR_SUBMISSION_TITLE })
    expect(onClose).not.toHaveBeenCalled()
  })

  describe('Docker repository', () => {
    it('cannot be submitted without a commit', async () => {
      server.use(
        http.get(`${REPO}/repo/v1/entity/:id/dockerTag`, () =>
          HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
        ),
      )
      renderDialog(dockerRepository)

      // The copy has two spaces after its first sentence
      await screen.findByText(ZERO_COMMITS_ERROR, {
        normalizer: getDefaultNormalizer({ collapseWhitespace: false }),
      })
      expect(
        screen.getByRole('button', { name: NEXT_BUTTON_TEXT }),
      ).toBeDisabled()
    })

    it('submits the selected commit', async () => {
      server.use(
        http.get(`${REPO}/repo/v1/entity/:id/dockerTag`, () =>
          HttpResponse.json({
            results: [
              {
                tag: 'latest',
                digest: DOCKER_DIGEST,
                createdOn: '2026-01-01T00:00:00.000Z',
              },
            ],
            totalNumberOfResults: 1,
          }),
        ),
      )
      server.use(getNoChallengeHandler(REPO))
      const submissions = captureSubmissions(dockerRepository)
      const user = userEvent.setup()
      renderDialog(dockerRepository)

      const commitRadio = await screen.findByRole('radio')
      await clickNext(user)
      screen.getByText(NO_COMMITS_SELECTED_MESSAGE)

      await user.click(commitRadio)
      await clickNext(user)
      await screen.findByText(MOCK_EVALUATION_NAME)
      await clickNext(user)

      await screen.findByRole('heading', {
        name: THANK_YOU_FOR_SUBMISSION_TITLE,
      })
      expect(submissions[0].body).toMatchObject({
        entityId: dockerRepository.id,
        dockerDigest: DOCKER_DIGEST,
        // The repository takes version 1 for an unversioned entity
        versionNumber: 1,
      })
    })
  })

  it('waits for the evaluation queues before allowing Next', async () => {
    renderDialog()
    expect(
      screen.getByRole('button', { name: NEXT_BUTTON_TEXT }),
    ).toBeDisabled()
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: NEXT_BUTTON_TEXT }),
      ).toBeEnabled(),
    )
  })

  describe('without an entity', () => {
    function renderWithoutEntity() {
      render(
        <SubmitToChallengeDialog
          open
          onClose={vi.fn()}
          evaluationIds={[MOCK_EVALUATION_ID]}
        />,
        { wrapper: createWrapper() },
      )
    }

    async function findEntity(user: UserEvent, selection: Reference[]) {
      finderSelection = selection
      await user.click(
        screen.getByRole('button', { name: FIND_ENTITY_BUTTON_TEXT }),
      )
      const finder = screen.getByRole('dialog', { name: ENTITY_FINDER_PROMPT })
      await user.click(
        within(finder).getByRole('button', { name: FAKE_FINDER_CONFIRM }),
      )
    }

    it('submits the entity the user finds to the given queue', async () => {
      server.use(getNoChallengeHandler(REPO))
      const requestedEvaluationIds: (string | null)[] = []
      server.use(
        http.get(`${REPO}/repo/v1/evaluation/available`, ({ request }) => {
          requestedEvaluationIds.push(
            new URL(request.url).searchParams.get('evaluationIds'),
          )
          return HttpResponse.json({
            results: [mockEvaluationQueue],
            totalNumberOfResults: 1,
          })
        }),
      )
      const submissions = captureSubmissions(fileEntity)
      server.use(
        http.get(`${REPO}/repo/v1/entity/:id/version/1`, () =>
          HttpResponse.json({ ...fileEntity, versionNumber: 1 }),
        ),
      )
      const user = userEvent.setup()
      renderWithoutEntity()

      screen.getByText(SELECT_ENTITY_LABEL)
      await user.click(screen.getByRole('button', { name: NEXT_BUTTON_TEXT }))
      screen.getByText(NO_ENTITY_SELECTED_MESSAGE)

      await findEntity(user, [])
      screen.getByText(PLEASE_MAKE_SELECTION_MESSAGE)

      // Not the current version, which captureSubmissions serves
      await findEntity(user, [
        { targetId: fileEntity.id!, targetVersionNumber: 1 },
      ])
      screen.getByText(`${fileEntity.id}/version/1`)
      await clickNext(user)
      await screen.findByText(MOCK_EVALUATION_NAME)
      await clickNext(user)

      await screen.findByRole('heading', {
        name: THANK_YOU_FOR_SUBMISSION_TITLE,
      })
      expect(requestedEvaluationIds).toEqual([MOCK_EVALUATION_ID])
      expect(submissions[0].body).toMatchObject({
        entityId: fileEntity.id,
        evaluationId: mockEvaluationQueue.id,
        versionNumber: 1,
      })
    })

    it('asks for a commit of a Docker repository the user finds', async () => {
      server.use(
        http.get(`${REPO}/repo/v1/entity/:id/dockerTag`, () =>
          HttpResponse.json({
            results: [
              {
                tag: 'latest',
                digest: DOCKER_DIGEST,
                createdOn: '2026-01-01T00:00:00.000Z',
              },
            ],
            totalNumberOfResults: 1,
          }),
        ),
      )
      captureSubmissions(dockerRepository)
      const user = userEvent.setup()
      renderWithoutEntity()

      await findEntity(user, [{ targetId: dockerRepository.id! }])
      await clickNext(user)

      await screen.findByText(SELECT_COMMIT_PROMPT)
      expect(await screen.findByRole('radio')).toBeInTheDocument()
    })

    it('shows why the entity the user found could not be loaded', async () => {
      const reason = 'The resource you are attempting to access cannot be found'
      server.use(
        http.get(`${REPO}/repo/v1/entity/:id`, () =>
          HttpResponse.json(
            {
              concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
              reason,
            },
            // Not a status the client retries, and its reason is shown in full
            { status: 404 },
          ),
        ),
      )
      const user = userEvent.setup()
      renderWithoutEntity()

      await findEntity(user, [{ targetId: fileEntity.id! }])

      expect(await screen.findByText(reason)).toBeVisible()
    })

    it('forgets the entity the user found when it is closed', async () => {
      captureSubmissions(fileEntity)
      const user = userEvent.setup()
      const onClose = vi.fn()
      const { rerender } = render(
        <SubmitToChallengeDialog open onClose={onClose} />,
        { wrapper: createWrapper() },
      )

      await findEntity(user, [{ targetId: fileEntity.id! }])
      screen.getByText(fileEntity.id!)
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(onClose).toHaveBeenCalledTimes(1)
      rerender(<SubmitToChallengeDialog open={false} onClose={onClose} />)
      rerender(<SubmitToChallengeDialog open onClose={onClose} />)

      await screen.findByText(SELECT_ENTITY_LABEL)
      expect(screen.queryByText(fileEntity.id!)).not.toBeInTheDocument()
    })
  })

  describe('getSubmitStep', () => {
    it.each([
      { given: 'no entity', entity: undefined, step: 'pick' },
      {
        given: 'a Docker repository',
        entity: dockerRepository,
        step: 'commit',
      },
      { given: 'a file', entity: fileEntity, step: 'evaluation' },
    ])('starts with $step for $given', ({ entity, step }) => {
      expect(getSubmitStep(entity)).toEqual({ id: step })
    })
  })
})
