import { mockDockerCommits } from '@/mocks/docker/mockDockerCommits'
import { getDockerTagsHandler } from '@/mocks/msw/handlers/dockerHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { DockerCommit } from '@sage-bionetworks/synapse-types'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EntityItem } from './ChallengeSubmission'
import SubmissionCommitList, {
  CREATED_ON_HEADER,
  DIGEST_HEADER,
  LAST_UPDATED_HEADER,
  TAG_HEADER,
} from './SubmissionCommitList'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const REPOSITORY = {
  id: 'syn123',
  name: 'syn123',
  repositoryName: 'docker.synapse.org/syn1/repo',
} as EntityItem

async function findRows() {
  await screen.findByText('latest')
  // The first row is the header
  return screen.getAllByRole('row').slice(1)
}

function getColumnHeaders() {
  return screen.getAllByRole('columnheader').map(header => header.textContent)
}

describe('SubmissionCommitList', () => {
  beforeEach(() => {
    server.use(getDockerTagsHandler(REPO_ORIGIN))
  })

  it('lists every tag, newest first, read-only without a radio column or title, in GWT column order', async () => {
    render(<SubmissionCommitList repository={REPOSITORY} title={null} />, {
      wrapper: createWrapper(),
    })

    const rows = await findRows()
    // Tags sharing a digest are each listed
    expect(
      rows.map(row => within(row).getAllByRole('gridcell')[0].textContent),
    ).toEqual(mockDockerCommits.map(commit => commit.tag))
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(getColumnHeaders()).toEqual([
      TAG_HEADER,
      DIGEST_HEADER,
      LAST_UPDATED_HEADER,
    ])
    expect(screen.queryByText(/Available commits for/)).not.toBeInTheDocument()
  })

  it('chooses the commit of the clicked tag, even where tags share a digest', async () => {
    const onCommitChanged = vi.fn<(value: DockerCommit) => void>()
    const selected = mockDockerCommits[0] as DockerCommit
    render(
      <SubmissionCommitList
        repository={REPOSITORY}
        selectedCommit={selected}
        onCommitChanged={onCommitChanged}
      />,
      { wrapper: createWrapper() },
    )

    const rows = await findRows()
    expect(
      screen.getByText(`Available commits for ${REPOSITORY.repositoryName}`),
    ).toBeVisible()
    expect(within(rows[0]).getByRole('radio')).toBeChecked()
    expect(within(rows[1]).getByRole('radio')).not.toBeChecked()
    expect(getColumnHeaders()).toEqual([
      '',
      TAG_HEADER,
      CREATED_ON_HEADER,
      DIGEST_HEADER,
    ])

    await userEvent.click(within(rows[1]).getByRole('radio'))

    expect(onCommitChanged).toHaveBeenCalledWith(mockDockerCommits[1])
  })
})
