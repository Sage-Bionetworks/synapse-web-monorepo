import { CANCEL_BUTTON_TEXT } from '@/components/ConfirmationDialog/ConfirmationDialog'
import {
  ACCESS_KEY_LABEL,
  AUTHORIZATION_REQUIRED_TEXT,
  SECRET_KEY_LABEL,
} from '@/components/EntityUpload/ExternalObjectStoreCredentialsForm'
import { mockExternalObjectStoreFileHandle } from '@/mocks/mock_file_handle'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { getS3PresignedDownloadUrl } from './getS3PresignedDownloadUrl'
import S3DirectDownloadDialog, {
  S3_DOWNLOAD_BUTTON_TEXT,
  S3_LOGIN_BUTTON_TEXT,
  S3_LOGIN_TITLE,
  S3_READY_TITLE,
} from './S3DirectDownloadDialog'

vi.mock(import('./getS3PresignedDownloadUrl'), async importOriginal => {
  const actual = await importOriginal()
  return {
    ...actual,
    getS3PresignedDownloadUrl: vi.fn(actual.getS3PresignedDownloadUrl),
  }
})

function renderDialog() {
  const onClose = vi.fn()
  render(
    <S3DirectDownloadDialog
      open
      onClose={onClose}
      fileHandle={mockExternalObjectStoreFileHandle}
    />,
    { wrapper: createWrapper() },
  )
  return { onClose }
}

function mockTabOpen() {
  const tab = {
    opener: window,
    location: { href: '' },
    close: vi.fn(),
  }
  const windowOpen = vi
    .spyOn(window, 'open')
    .mockReturnValue(tab as unknown as Window)
  return { tab, windowOpen }
}

async function logIn(user: UserEvent) {
  await user.type(screen.getByLabelText(ACCESS_KEY_LABEL), 'AKIDEXAMPLE')
  await user.type(screen.getByLabelText(SECRET_KEY_LABEL), 'secret')
  await user.click(screen.getByRole('button', { name: S3_LOGIN_BUTTON_TEXT }))
  await screen.findByRole('dialog', { name: S3_READY_TITLE })
}

function clickDownload(user: UserEvent) {
  return user.click(
    screen.getByRole('button', { name: S3_DOWNLOAD_BUTTON_TEXT }),
  )
}

/** The `X-Amz-Date` format: the ISO time without separators or milliseconds */
function toAmzDate(date: Date) {
  return date.toISOString().replaceAll(/[-:]|\.\d{3}/g, '')
}

describe('S3DirectDownloadDialog', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('asks for keys to the endpoint, then on Download signs a link with them and points the new tab at it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const loginTime = new Date('2026-01-01T00:00:00Z')
    const downloadTime = new Date('2026-01-01T00:05:00Z')
    vi.setSystemTime(loginTime)
    const { tab, windowOpen } = mockTabOpen()
    const user = userEvent.setup()
    const { onClose } = renderDialog()

    expect(
      screen.getByRole('dialog', { name: S3_LOGIN_TITLE }),
    ).toHaveTextContent(
      `${AUTHORIZATION_REQUIRED_TEXT} ${mockExternalObjectStoreFileHandle.endpointUrl}`,
    )
    expect(
      screen.getByRole('button', { name: S3_LOGIN_BUTTON_TEXT }),
    ).toBeDisabled()
    await logIn(user)
    expect(windowOpen).not.toHaveBeenCalled()

    vi.setSystemTime(downloadTime)
    await clickDownload(user)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(windowOpen).toHaveBeenCalledExactlyOnceWith('', '_blank')
    expect(tab.opener).toBeNull()
    const signedUrl = new URL(tab.location.href)
    expect(signedUrl.origin).toBe(mockExternalObjectStoreFileHandle.endpointUrl)
    expect(signedUrl.pathname).toBe(
      `/${mockExternalObjectStoreFileHandle.bucket}/${mockExternalObjectStoreFileHandle.fileKey}`,
    )
    expect(signedUrl.searchParams.get('X-Amz-Credential')).toMatch(
      /^AKIDEXAMPLE\//,
    )
    expect(signedUrl.searchParams.get('X-Amz-Date')).toBe(
      toAmzDate(downloadTime),
    )
  })

  it('opens the tab in the click, before the link is signed', async () => {
    const signing = Promise.withResolvers<string>()
    vi.mocked(getS3PresignedDownloadUrl).mockReturnValueOnce(signing.promise)
    const { tab, windowOpen } = mockTabOpen()
    const user = userEvent.setup()
    const { onClose } = renderDialog()
    await logIn(user)

    await clickDownload(user)

    expect(windowOpen).toHaveBeenCalledExactlyOnceWith('', '_blank')
    expect(tab.location.href).toBe('')
    expect(onClose).not.toHaveBeenCalled()

    signing.resolve('https://s3.example.org/signed')

    await waitFor(() =>
      expect(tab.location.href).toBe('https://s3.example.org/signed'),
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('closes the tab and stays open with the error when signing fails', async () => {
    vi.mocked(getS3PresignedDownloadUrl).mockRejectedValueOnce(
      new Error('Signing failed'),
    )
    const { tab } = mockTabOpen()
    const user = userEvent.setup()
    const { onClose } = renderDialog()
    await logIn(user)

    await clickDownload(user)

    expect(await screen.findByText('Signing failed')).toBeVisible()
    expect(tab.close).toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: S3_READY_TITLE })).toBeVisible()
  })

  it('closes on Cancel', async () => {
    const user = userEvent.setup()
    const { onClose } = renderDialog()
    expect(onClose).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: CANCEL_BUTTON_TEXT }))

    expect(onClose).toHaveBeenCalled()
  })
})
