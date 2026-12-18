import { server } from '@/mocks/msw/server'
import { MOCK_ACCESS_TOKEN } from '@/mocks/MockSynapseContext'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { NRGR_SYNAPSE_GLUE_ENDPOINT } from '@/utils/SynapseConstants'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import DataAccessApprovalTokenPage, {
  DATA_ACCESS_TOKEN_SUBTEXT,
  EMPTY_TOKEN_ERROR_MESSAGE,
  SUBMIT_TEXT,
  SUBMITTING_TEXT,
} from './DataAccessApprovalTokenPage'

const TOKEN = '=== BOUNDARY ===|AbcdEfgh|12345|6789|ZYX=|=== BOUNDARY ==='
const REPLY = 'Access granted to phs000001'

function renderPage(initialToken: string) {
  render(<DataAccessApprovalTokenPage initialToken={initialToken} />, {
    wrapper: createWrapper(),
  })
  return {
    field: screen.getByRole('textbox', { name: DATA_ACCESS_TOKEN_SUBTEXT }),
    submit: screen.getByRole('button', { name: SUBMIT_TEXT }),
  }
}

describe('DataAccessApprovalTokenPage', () => {
  it('prefills the field with the token', () => {
    const { field } = renderPage(TOKEN)
    expect(field).toHaveValue(TOKEN)
  })

  it('posts the token as text with the access token and shows the reply verbatim', async () => {
    const requests: Request[] = []
    server.use(
      http.post(NRGR_SYNAPSE_GLUE_ENDPOINT, ({ request }) => {
        requests.push(request.clone())
        return HttpResponse.text(REPLY, { status: 201 })
      }),
    )
    const { field, submit } = renderPage(TOKEN)
    await userEvent.click(submit)

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent(REPLY)
    expect(requests).toHaveLength(1)
    const [request] = requests
    expect(await request.text()).toBe(TOKEN)
    expect(request.headers.get('Content-Type')).toBe('text/plain')
    expect(request.headers.get('Accept')).toBe('text/plain')
    expect(request.headers.get('Authorization')).toBe(
      `Bearer ${MOCK_ACCESS_TOKEN}`,
    )
    // The reply may be a failure message, so the token stays for another try
    expect(field).toHaveValue(TOKEN)
  })

  it('asks for a token instead of submitting a blank one', async () => {
    const onRequest = vi.fn()
    server.use(
      http.post(NRGR_SYNAPSE_GLUE_ENDPOINT, () => {
        onRequest()
        return HttpResponse.text(REPLY)
      }),
    )
    const { field, submit } = renderPage('')
    await userEvent.type(field, '   ')
    await userEvent.click(submit)

    expect(
      await screen.findByText(EMPTY_TOKEN_ERROR_MESSAGE),
    ).toBeInTheDocument()
    expect(onRequest).not.toHaveBeenCalled()
  })

  it('disables the field and shows the pending state while submitting', async () => {
    const { promise: released, resolve: release } =
      Promise.withResolvers<void>()
    server.use(
      http.post(NRGR_SYNAPSE_GLUE_ENDPOINT, async () => {
        await released
        return HttpResponse.text(REPLY)
      }),
    )
    const { field, submit } = renderPage(TOKEN)
    await userEvent.click(submit)

    expect(
      await screen.findByRole('button', { name: SUBMITTING_TEXT }),
    ).toBeDisabled()
    expect(field).toBeDisabled()

    release()
    expect(await screen.findByRole('dialog')).toHaveTextContent(REPLY)
    expect(field).toBeEnabled()
  })

  it('shows the error when the request fails', async () => {
    server.use(
      http.post(NRGR_SYNAPSE_GLUE_ENDPOINT, () =>
        HttpResponse.text('Token expired', { status: 400 }),
      ),
    )
    const { submit } = renderPage(TOKEN)
    await userEvent.click(submit)

    expect(await screen.findByText('Token expired')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
