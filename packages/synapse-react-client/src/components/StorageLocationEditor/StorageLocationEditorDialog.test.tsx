import {
  mockExternalGoogleCloudUploadDestination,
  mockExternalObjectStoreUploadDestination,
  mockExternalS3UploadDestination,
} from '@/mocks/mock_upload_destination'
import { getStorageLocationSettingHandlers } from '@/mocks/msw/handlers/projectStorageHandlers'
import { server } from '@/mocks/msw/server'
import {
  MOCK_CREATED_STORAGE_LOCATION_ID,
  MOCK_OTHER_STORAGE_LOCATION_BANNER,
  MOCK_STORAGE_LOCATION_BANNER,
} from '@/mocks/projectStorage/mockStorageLocationSettings'
import { SYNAPSE_STORAGE_LOCATION_ID } from '@/synapse-client/SynapseClient'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  StorageLocationSetting,
  UploadDestination,
  UploadDestinationListSetting,
} from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { BUCKET_REQUIRED_ERROR } from './storageLocationForm'
import StorageLocationEditorDialog, {
  BANNER_LABEL,
  BASE_KEY_LABEL,
  BUCKET_LABEL,
  ENDPOINT_URL_LABEL,
  SAVE_BUTTON_TEXT,
  STORAGE_LOCATION_DIALOG_TITLE,
  STORAGE_LOCATION_TYPE_LABELS,
  STS_ENABLED_LABEL,
} from './StorageLocationEditorDialog'

const ENTITY_ID = 'syn123'
const ENTITY_WITH_UPLOAD_SETTING_ID = 'syn456'
const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

const onClose = vi.fn()
const onEntityUpdated = vi.fn()
const onCreateStorageLocation = vi.fn<(body: StorageLocationSetting) => void>()
const onCreateProjectSetting =
  vi.fn<(body: UploadDestinationListSetting) => void>()
const onUpdateProjectSetting =
  vi.fn<(body: UploadDestinationListSetting) => void>()

const UPLOAD_DESTINATION_URL = `${REPO_ORIGIN}/file/v1/entity/:id/uploadDestination`

function serveUploadDestination(uploadDestination: UploadDestination) {
  server.use(
    http.get(UPLOAD_DESTINATION_URL, () =>
      HttpResponse.json(uploadDestination),
    ),
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  server.use(
    // Records request bodies, then falls through to the default handlers
    http.post<never, StorageLocationSetting>(
      `${REPO_ORIGIN}/repo/v1/storageLocation`,
      async ({ request }) => {
        onCreateStorageLocation(await request.clone().json())
      },
    ),
    http.post<never, UploadDestinationListSetting>(
      `${REPO_ORIGIN}/repo/v1/projectSettings`,
      async ({ request }) => {
        onCreateProjectSetting(await request.clone().json())
      },
    ),
    http.put<never, UploadDestinationListSetting>(
      `${REPO_ORIGIN}/repo/v1/projectSettings`,
      async ({ request }) => {
        onUpdateProjectSetting(await request.clone().json())
      },
    ),
    ...getStorageLocationSettingHandlers(REPO_ORIGIN, [
      ENTITY_WITH_UPLOAD_SETTING_ID,
    ]),
  )
})

async function renderDialog(entityId = ENTITY_ID) {
  const user = userEvent.setup()
  render(
    <StorageLocationEditorDialog
      open={true}
      onClose={onClose}
      entityId={entityId}
      onEntityUpdated={onEntityUpdated}
    />,
    { wrapper: createWrapper() },
  )
  await screen.findByRole('radiogroup', { name: STORAGE_LOCATION_DIALOG_TITLE })
  return { user }
}

function getRadio(label: string) {
  return screen.getByRole('radio', { name: label })
}

describe('StorageLocationEditorDialog', () => {
  it('shows Synapse storage when that is the current destination', async () => {
    await renderDialog()
    expect(screen.getByRole('dialog')).toHaveTextContent(
      STORAGE_LOCATION_DIALOG_TITLE,
    )
    expect(getRadio(STORAGE_LOCATION_TYPE_LABELS.SYNAPSE)).toBeChecked()
    expect(screen.queryByLabelText(BUCKET_LABEL)).not.toBeInTheDocument()
  })

  it('shows the current external S3 destination', async () => {
    serveUploadDestination(mockExternalS3UploadDestination)
    await renderDialog()
    expect(getRadio(STORAGE_LOCATION_TYPE_LABELS.EXTERNAL_S3)).toBeChecked()
    expect(screen.getByLabelText(BUCKET_LABEL)).toHaveValue(
      mockExternalS3UploadDestination.bucket,
    )
    expect(screen.getByLabelText(new RegExp(BASE_KEY_LABEL))).toHaveValue(
      mockExternalS3UploadDestination.baseKey,
    )
    expect(
      screen.getByRole('checkbox', { name: STS_ENABLED_LABEL }),
    ).toBeChecked()
  })

  it('shows the current Google Cloud destination', async () => {
    serveUploadDestination(mockExternalGoogleCloudUploadDestination)
    await renderDialog()
    expect(
      getRadio(STORAGE_LOCATION_TYPE_LABELS.EXTERNAL_GOOGLE_CLOUD),
    ).toBeChecked()
    expect(screen.getByLabelText(BUCKET_LABEL)).toHaveValue(
      mockExternalGoogleCloudUploadDestination.bucket,
    )
  })

  it('shows the current external object store destination', async () => {
    serveUploadDestination(mockExternalObjectStoreUploadDestination)
    await renderDialog()
    expect(
      getRadio(STORAGE_LOCATION_TYPE_LABELS.EXTERNAL_OBJECT_STORE),
    ).toBeChecked()
    expect(screen.getByLabelText(ENDPOINT_URL_LABEL)).toHaveValue(
      mockExternalObjectStoreUploadDestination.endpointUrl,
    )
  })

  it('offers the banners of the user’s storage locations', async () => {
    const { user } = await renderDialog()
    await user.click(getRadio(STORAGE_LOCATION_TYPE_LABELS.EXTERNAL_S3))
    await user.click(screen.getByLabelText(new RegExp(BANNER_LABEL)))
    const options = await screen.findAllByRole('option')
    expect(options.map(option => option.textContent)).toEqual([
      MOCK_STORAGE_LOCATION_BANNER,
      MOCK_OTHER_STORAGE_LOCATION_BANNER,
    ])
  })

  it('requires a bucket before saving', async () => {
    const { user } = await renderDialog()
    await user.click(getRadio(STORAGE_LOCATION_TYPE_LABELS.EXTERNAL_S3))
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))
    expect(await screen.findByText(BUCKET_REQUIRED_ERROR)).toBeInTheDocument()
    expect(onCreateStorageLocation).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('creates an external S3 location and the upload setting of a container without one', async () => {
    const { user } = await renderDialog()
    await user.click(getRadio(STORAGE_LOCATION_TYPE_LABELS.EXTERNAL_S3))
    await user.type(screen.getByLabelText(BUCKET_LABEL), ' my-bucket ')
    await user.type(
      screen.getByLabelText(new RegExp(BANNER_LABEL)),
      'Lab bucket',
    )
    await user.click(screen.getByRole('checkbox', { name: STS_ENABLED_LABEL }))
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

    await waitFor(() => expect(onEntityUpdated).toHaveBeenCalledWith(ENTITY_ID))
    expect(onClose).toHaveBeenCalled()
    expect(onCreateStorageLocation).toHaveBeenCalledWith({
      concreteType:
        'org.sagebionetworks.repo.model.project.ExternalS3StorageLocationSetting',
      uploadType: 'S3',
      bucket: 'my-bucket',
      banner: 'Lab bucket',
      stsEnabled: true,
    })
    expect(onCreateProjectSetting).toHaveBeenCalledWith({
      concreteType:
        'org.sagebionetworks.repo.model.project.UploadDestinationListSetting',
      projectId: ENTITY_ID,
      settingsType: 'upload',
      locations: [MOCK_CREATED_STORAGE_LOCATION_ID],
    })
    expect(onUpdateProjectSetting).not.toHaveBeenCalled()
  })

  it('points an existing upload setting back to Synapse storage', async () => {
    serveUploadDestination(mockExternalS3UploadDestination)
    const { user } = await renderDialog(ENTITY_WITH_UPLOAD_SETTING_ID)
    await user.click(getRadio(STORAGE_LOCATION_TYPE_LABELS.SYNAPSE))
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

    await waitFor(() =>
      expect(onEntityUpdated).toHaveBeenCalledWith(
        ENTITY_WITH_UPLOAD_SETTING_ID,
      ),
    )
    expect(onCreateStorageLocation).not.toHaveBeenCalled()
    expect(onCreateProjectSetting).not.toHaveBeenCalled()
    expect(onUpdateProjectSetting).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '987',
        etag: 'mock-etag',
        projectId: ENTITY_WITH_UPLOAD_SETTING_ID,
        locations: [SYNAPSE_STORAGE_LOCATION_ID],
      }),
    )
  })

  it('shows a failed save and stays open', async () => {
    const reason = 'The bucket does not grant Synapse access.'
    server.use(
      http.post(`${REPO_ORIGIN}/repo/v1/storageLocation`, () =>
        HttpResponse.json({ reason }, { status: 403 }),
      ),
    )
    const { user } = await renderDialog()
    await user.click(getRadio(STORAGE_LOCATION_TYPE_LABELS.EXTERNAL_S3))
    await user.type(screen.getByLabelText(BUCKET_LABEL), 'my-bucket')
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(onEntityUpdated).not.toHaveBeenCalled()
  })

  it('lets the user choose a location when the current destination cannot be read', async () => {
    const reason = 'Uploads to this proxy location are not supported.'
    server.use(
      http.get(UPLOAD_DESTINATION_URL, () =>
        HttpResponse.json({ reason }, { status: 400 }),
      ),
    )
    const { user } = await renderDialog()
    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(getRadio(STORAGE_LOCATION_TYPE_LABELS.SYNAPSE)).toBeChecked()

    // STS is offered only once the current destination is known
    await user.click(getRadio(STORAGE_LOCATION_TYPE_LABELS.EXTERNAL_S3))
    expect(
      screen.queryByRole('checkbox', { name: STS_ENABLED_LABEL }),
    ).not.toBeInTheDocument()
  })

  it('closes without saving when cancelled', async () => {
    const { user } = await renderDialog()
    await user.click(getRadio(STORAGE_LOCATION_TYPE_LABELS.EXTERNAL_S3))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
    expect(onCreateStorageLocation).not.toHaveBeenCalled()
  })

  it('starts from the current destination when reopened after cancelling', async () => {
    const user = userEvent.setup()
    const dialog = (open: boolean) => (
      <StorageLocationEditorDialog
        open={open}
        onClose={onClose}
        entityId={ENTITY_ID}
        onEntityUpdated={onEntityUpdated}
      />
    )
    const { rerender } = render(dialog(true), { wrapper: createWrapper() })
    await screen.findByRole('radiogroup', {
      name: STORAGE_LOCATION_DIALOG_TITLE,
    })
    await user.click(getRadio(STORAGE_LOCATION_TYPE_LABELS.EXTERNAL_S3))
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))
    expect(await screen.findByText(BUCKET_REQUIRED_ERROR)).toBeInTheDocument()
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Cancel',
      }),
    )
    expect(onClose).toHaveBeenCalled()

    rerender(dialog(false))
    rerender(dialog(true))
    await screen.findByRole('radiogroup', {
      name: STORAGE_LOCATION_DIALOG_TITLE,
    })
    expect(getRadio(STORAGE_LOCATION_TYPE_LABELS.SYNAPSE)).toBeChecked()
    expect(screen.queryByText(BUCKET_REQUIRED_ERROR)).not.toBeInTheDocument()
  })
})
