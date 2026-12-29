import { getDockerTagsHandler } from '@/mocks/msw/handlers/dockerHandlers'
import { mockDockerCommits } from '@/mocks/docker/mockDockerCommits'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { DockerCommit, EntityType } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import SubmissionDirectoryList, {
  NO_COMMITS_MESSAGE,
} from './SubmissionDirectoryList'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PROJECT_ID = 'syn100'
const REPOSITORY = {
  id: 'syn101',
  name: 'syn101',
  repositoryName: 'docker.synapse.org/syn100/model',
  parentId: PROJECT_ID,
  concreteType: 'org.sagebionetworks.repo.model.docker.DockerRepository',
  modifiedOn: '2026-03-04T10:00:00.000Z',
}

function renderDockerDirectory(commits: DockerCommit[]) {
  server.use(
    http.post(`${REPO}/repo/v1/entity/children`, () =>
      HttpResponse.json({
        page: [
          {
            id: REPOSITORY.id,
            name: REPOSITORY.name,
            type: REPOSITORY.concreteType,
          },
        ],
        totalChildCount: 1,
      }),
    ),
    http.get(`${REPO}/repo/v1/entity/:id`, () => HttpResponse.json(REPOSITORY)),
    getDockerTagsHandler(REPO, commits),
  )
  render(
    <MemoryRouter>
      <SubmissionDirectoryList
        pageSize={10}
        challengeProjectId={PROJECT_ID}
        entityType={EntityType.dockerrepo}
        onItemSelected={vi.fn()}
      />
    </MemoryRouter>,
    { wrapper: createWrapper() },
  )
}

async function selectRepository() {
  await screen.findByText(REPOSITORY.repositoryName)
  await userEvent.click(screen.getByRole('radio'))
}

describe('SubmissionDirectoryList', () => {
  it('refuses a Docker repository with no tags', async () => {
    renderDockerDirectory([])
    await selectRepository()

    expect(await screen.findByText(NO_COMMITS_MESSAGE)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Submit Selection' }),
    ).toBeDisabled()
  })

  it('accepts a Docker repository with a tag', async () => {
    renderDockerDirectory([mockDockerCommits[0]])
    await selectRepository()

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Submit Selection' }),
      ).toBeEnabled(),
    )
    expect(screen.queryByText(NO_COMMITS_MESSAGE)).not.toBeInTheDocument()
  })
})
