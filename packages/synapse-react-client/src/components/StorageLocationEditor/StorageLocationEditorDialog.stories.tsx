import {
  mockExternalGoogleCloudUploadDestination,
  mockExternalObjectStoreUploadDestination,
  mockExternalS3UploadDestination,
} from '@/mocks/mock_upload_destination'
import { getEntityHandlers } from '@/mocks/msw/handlers/entityHandlers'
import { getStorageLocationSettingHandlers } from '@/mocks/msw/handlers/projectStorageHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { UploadDestination } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import StorageLocationEditorDialog from './StorageLocationEditorDialog'

const PROJECT_WITH_UPLOAD_SETTING_ID = 'syn456'

/** Serves `uploadDestination` as the container's current destination, ahead of the default entity handlers */
function getEntityHandlersWithUploadDestination(
  uploadDestination: UploadDestination,
) {
  return [
    http.get(`${MOCK_REPO_ORIGIN}/file/v1/entity/:id/uploadDestination`, () =>
      HttpResponse.json(uploadDestination),
    ),
    ...getEntityHandlers(MOCK_REPO_ORIGIN),
  ]
}

const meta = {
  title: 'Synapse/Entity/Actions/StorageLocationEditorDialog',
  component: StorageLocationEditorDialog,
  parameters: {
    stack: 'mock',
    msw: {
      handlers: {
        storageLocation: getStorageLocationSettingHandlers(MOCK_REPO_ORIGIN, [
          PROJECT_WITH_UPLOAD_SETTING_ID,
        ]),
      },
    },
  },
  args: {
    open: true,
    entityId: 'syn123',
    onClose: fn(),
    onEntityUpdated: fn(),
  },
} satisfies Meta<typeof StorageLocationEditorDialog>

export default meta
type Story = StoryObj<typeof meta>

/** The container uploads to Synapse storage */
export const SynapseStorage: Story = {}

export const ExternalS3: Story = {
  args: { entityId: PROJECT_WITH_UPLOAD_SETTING_ID },
  parameters: {
    msw: {
      handlers: {
        entity: getEntityHandlersWithUploadDestination(
          mockExternalS3UploadDestination,
        ),
      },
    },
  },
}

export const GoogleCloud: Story = {
  args: { entityId: PROJECT_WITH_UPLOAD_SETTING_ID },
  parameters: {
    msw: {
      handlers: {
        entity: getEntityHandlersWithUploadDestination(
          mockExternalGoogleCloudUploadDestination,
        ),
      },
    },
  },
}

export const ExternalObjectStore: Story = {
  args: { entityId: PROJECT_WITH_UPLOAD_SETTING_ID },
  parameters: {
    msw: {
      handlers: {
        entity: getEntityHandlersWithUploadDestination(
          mockExternalObjectStoreUploadDestination,
        ),
      },
    },
  },
}

/** The current destination cannot be read (e.g. a proxy location); the user can still choose a new one */
export const DestinationUnavailable: Story = {
  parameters: {
    msw: {
      handlers: {
        entity: [
          http.get(
            `${MOCK_REPO_ORIGIN}/file/v1/entity/:id/uploadDestination`,
            () =>
              HttpResponse.json(
                { reason: 'Uploads to this proxy location are not supported.' },
                { status: 400 },
              ),
          ),
          ...getEntityHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}
