import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import ChangeOpenDataDialog, {
  ALLOW_ANONYMOUS_DOWNLOAD_CONFIRM_TITLE,
  DISALLOW_ANONYMOUS_DOWNLOAD_CONFIRM_TITLE,
  getAllowAnonymousDownloadMessage,
  getAnonymousDownloadAllowedMessage,
  getAnonymousDownloadDisallowedMessage,
  getDisallowAnonymousDownloadMessage,
} from './ChangeOpenDataDialog'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)
const mockDisplayToast = vi.mocked(displayToast)

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ENTITY_DISPLAY = 'File data.csv (syn1)'

function setUp(isEntityOpenData: boolean, status = 200) {
  const dataTypeRequest = vi.fn()
  server.use(
    http.put(`${REPO_ENDPOINT}${ENTITY_ID(':id')}/datatype`, ({ request }) => {
      dataTypeRequest(new URL(request.url).searchParams.get('type'))
      return HttpResponse.json(
        status < 400 ? {} : { reason: 'Only the ACT may do this' },
        { status },
      )
    }),
  )
  const onClose = vi.fn()
  const onEntityUpdated = vi.fn()
  render(
    <ChangeOpenDataDialog
      open
      onClose={onClose}
      entityId="syn1"
      entityName="data.csv"
      entityTypeName="File"
      isEntityOpenData={isEntityOpenData}
      onEntityUpdated={onEntityUpdated}
    />,
    { wrapper: createWrapper() },
  )
  return { dataTypeRequest, onClose, onEntityUpdated }
}

describe('ChangeOpenDataDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('makes sensitive data Open Data once confirmed', async () => {
    const { dataTypeRequest, onClose, onEntityUpdated } = setUp(false)
    const dialog = await screen.findByRole('dialog', {
      name: ALLOW_ANONYMOUS_DOWNLOAD_CONFIRM_TITLE,
    })
    expect(dialog).toHaveTextContent(
      getAllowAnonymousDownloadMessage(ENTITY_DISPLAY),
    )

    await userEvent.click(screen.getByRole('button', { name: 'OK' }))

    await waitFor(() => expect(onEntityUpdated).toHaveBeenCalledWith('syn1'))
    expect(dataTypeRequest).toHaveBeenCalledWith('OPEN_DATA')
    expect(onClose).toHaveBeenCalled()
    expect(mockDisplayToast).toHaveBeenCalledWith(
      getAnonymousDownloadAllowedMessage(ENTITY_DISPLAY),
      'success',
    )
  })

  it('makes Open Data sensitive again once confirmed', async () => {
    const { dataTypeRequest } = setUp(true)
    const dialog = await screen.findByRole('dialog', {
      name: DISALLOW_ANONYMOUS_DOWNLOAD_CONFIRM_TITLE,
    })
    expect(dialog).toHaveTextContent(
      getDisallowAnonymousDownloadMessage(ENTITY_DISPLAY),
    )

    await userEvent.click(screen.getByRole('button', { name: 'OK' }))

    await waitFor(() =>
      expect(mockDisplayToast).toHaveBeenCalledWith(
        getAnonymousDownloadDisallowedMessage(ENTITY_DISPLAY),
        'success',
      ),
    )
    expect(dataTypeRequest).toHaveBeenCalledWith('SENSITIVE_DATA')
  })

  it('reports a failure', async () => {
    const { onEntityUpdated } = setUp(false, 403)
    await userEvent.click(await screen.findByRole('button', { name: 'OK' }))
    await waitFor(() =>
      expect(mockDisplayToast).toHaveBeenCalledWith(
        'Only the ACT may do this',
        'danger',
      ),
    )
    expect(onEntityUpdated).not.toHaveBeenCalled()
  })
})
