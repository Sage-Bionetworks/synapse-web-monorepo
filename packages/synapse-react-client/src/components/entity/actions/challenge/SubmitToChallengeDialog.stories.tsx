import mockFileEntityData from '@/mocks/entity/mockFileEntity'
import { MOCK_EVALUATION_ID } from '@/mocks/entity/mockEvaluationQueue'
import getAllChallengeHandlers from '@/mocks/msw/handlers/challengeHandlers'
import { getEntityHandlers } from '@/mocks/msw/handlers/entityHandlers'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import {
  DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
  DockerRepository,
} from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import SubmitToChallengeDialog from './SubmitToChallengeDialog'

const mockDockerRepository: DockerRepository = {
  id: 'syn70',
  name: 'model',
  parentId: 'syn59',
  concreteType: DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
  repositoryName: 'docker.synapse.org/syn59/model',
  isManaged: true,
  etag: 'etag',
}

const meta = {
  title: 'Synapse/Entity/Actions/Challenge/SubmitToChallengeDialog',
  component: SubmitToChallengeDialog,
  args: {
    open: true,
    onClose: fn(),
    entity: mockFileEntityData.entity,
  },
} satisfies Meta<typeof SubmitToChallengeDialog>
export default meta
type Story = StoryObj<typeof meta>

/** The queue belongs to a challenge, but the user has no registered team */
export const IndividualSubmission: Story = {}

export const TeamSubmission: Story = {
  parameters: {
    msw: {
      handlers: {
        challenge: [
          http.get(
            `${MOCK_REPO_ORIGIN}/repo/v1/challenge/:challengeId/submissionTeams`,
            () =>
              HttpResponse.json({
                results: [String(MOCK_TEAM_ID)],
                totalNumberOfResults: 1,
              }),
          ),
          ...getAllChallengeHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

/** Submitted straight away after Next: the queue's project has no challenge */
export const QueueWithoutChallenge: Story = {
  parameters: {
    msw: {
      handlers: {
        challenge: [
          http.get(`${MOCK_REPO_ORIGIN}/repo/v1/entity/:id/challenge`, () =>
            HttpResponse.json(
              {
                concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
                reason: 'Not found',
              },
              { status: 404 },
            ),
          ),
          ...getAllChallengeHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

export const DockerRepositorySubmission: Story = {
  args: { entity: mockDockerRepository },
  parameters: {
    msw: {
      handlers: {
        entity: [
          http.get(`${MOCK_REPO_ORIGIN}/repo/v1/entity/:id/dockerTag`, () =>
            HttpResponse.json({
              results: [
                {
                  tag: 'latest',
                  digest: 'sha256:0123456789abcdef',
                  createdOn: '2026-01-01T00:00:00.000Z',
                },
              ],
              totalNumberOfResults: 1,
            }),
          ),
          http.get(
            `${MOCK_REPO_ORIGIN}/repo/v1/entity/${mockDockerRepository.id}`,
            () => HttpResponse.json(mockDockerRepository),
          ),
          ...getEntityHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

export const NoAvailableQueues: Story = {
  parameters: {
    msw: {
      handlers: {
        evaluation: [
          http.get(`${MOCK_REPO_ORIGIN}/repo/v1/evaluation/available`, () =>
            HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
          ),
        ],
      },
    },
  },
}

/** Opened from an evaluation queue's card: the user first finds the entity to submit */
export const FromEvaluationQueue: Story = {
  args: {
    entity: undefined,
    evaluationIds: [MOCK_EVALUATION_ID],
  },
}
