import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import AddDockerCommitDialog, {
  ADD_COMMIT_BUTTON_TEXT,
  DIGEST_LABEL,
  DIGEST_REQUIRED_ERROR,
  TAG_LABEL,
} from './AddDockerCommitDialog'

const REPO_ID = 'syn40'
const COMMIT_URL = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/entity/:id/dockerCommit`

function setUp() {
  const commitRequest = vi.fn()
  server.use(
    http.post(COMMIT_URL, async ({ request, params }) => {
      commitRequest(params.id, await request.json())
      return new HttpResponse(null, { status: 201 })
    }),
  )
  const onClose = vi.fn()
  const onEntityUpdated = vi.fn()
  render(
    <AddDockerCommitDialog
      open
      onClose={onClose}
      entityId={REPO_ID}
      onEntityUpdated={onEntityUpdated}
    />,
    { wrapper: createWrapper() },
  )
  return { user: userEvent.setup(), onClose, onEntityUpdated, commitRequest }
}

function getDigestField() {
  return screen.getByRole('textbox', { name: DIGEST_LABEL })
}

describe('AddDockerCommitDialog', () => {
  it('adds the commit', async () => {
    const { user, onClose, onEntityUpdated, commitRequest } = setUp()
    await user.type(getDigestField(), 'sha256:abc')
    await user.type(screen.getByRole('textbox', { name: TAG_LABEL }), 'v1')
    await user.click(
      screen.getByRole('button', { name: ADD_COMMIT_BUTTON_TEXT }),
    )

    await waitFor(() => expect(onEntityUpdated).toHaveBeenCalledWith(REPO_ID))
    expect(commitRequest).toHaveBeenCalledWith(REPO_ID, {
      digest: 'sha256:abc',
      tag: 'v1',
    })
    expect(onClose).toHaveBeenCalled()
  })

  it('leaves out a blank tag', async () => {
    const { user, onEntityUpdated, commitRequest } = setUp()
    await user.type(getDigestField(), 'sha256:abc')
    await user.type(screen.getByRole('textbox', { name: TAG_LABEL }), '  ')
    await user.click(
      screen.getByRole('button', { name: ADD_COMMIT_BUTTON_TEXT }),
    )

    await waitFor(() => expect(onEntityUpdated).toHaveBeenCalled())
    expect(commitRequest).toHaveBeenCalledWith(REPO_ID, {
      digest: 'sha256:abc',
    })
  })

  it.each(['', '   '])('requires a digest (given %j)', async digest => {
    const { user, commitRequest } = setUp()
    if (digest) {
      await user.type(getDigestField(), digest)
    }
    await user.click(
      screen.getByRole('button', { name: ADD_COMMIT_BUTTON_TEXT }),
    )
    await screen.findByText(DIGEST_REQUIRED_ERROR)
    expect(commitRequest).not.toHaveBeenCalled()
  })

  it('shows the error and stays open when the commit fails', async () => {
    const { user, onClose } = setUp()
    server.use(
      http.post(COMMIT_URL, () =>
        HttpResponse.json({ reason: 'Not allowed' }, { status: 403 }),
      ),
    )
    await user.type(getDigestField(), 'sha256:abc')
    await user.click(
      screen.getByRole('button', { name: ADD_COMMIT_BUTTON_TEXT }),
    )

    await screen.findByText('Not allowed')
    expect(onClose).not.toHaveBeenCalled()
  })
})
