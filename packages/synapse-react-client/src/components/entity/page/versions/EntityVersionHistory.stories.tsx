import { ALL_ENTITY_ACTION_PERMISSIONS } from '@/mocks/entity/mockEntityActionBundles'
import mockDatasetData from '@/mocks/entity/mockDataset'
import mockFileEntityData from '@/mocks/entity/mockFileEntity'
import { getDoiAssociationHandler } from '@/mocks/msw/handlers/doiHandlers'
import {
  getDeleteEntityVersionHandler,
  getEntityVersionsHandler,
} from '@/mocks/msw/handlers/entityHandlers'
import { getUpdateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { VersionInfo } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { HttpHandler } from 'msw'
import { fn } from 'storybook/test'
import EntityVersionHistory from './EntityVersionHistory'

// Synapse lists versions newest first
const fileVersions = [...mockFileEntityData.versionInfo].reverse()
const datasetVersions = [...mockDatasetData.versionInfo].reverse()

function getHandlers(
  versions: VersionInfo[],
  pageSize?: number,
): Record<string, HttpHandler[]> {
  return {
    entityVersions: [
      getEntityVersionsHandler(MOCK_REPO_ORIGIN, versions, pageSize),
    ],
    deleteEntityVersion: [getDeleteEntityVersionHandler(MOCK_REPO_ORIGIN)],
    updateEntity: [getUpdateEntityHandler(MOCK_REPO_ORIGIN)],
    doiAssociation: [
      getDoiAssociationHandler(MOCK_REPO_ORIGIN, [
        {
          objectId: mockFileEntityData.id,
          objectVersion: 1,
          doiUri: `10.7303/${mockFileEntityData.id}.1`,
        },
      ]),
    ],
  }
}

const meta = {
  title: 'Synapse/Entity/EntityVersionHistory',
  component: EntityVersionHistory,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: { handlers: getHandlers(fileVersions) },
  },
  args: {
    entity: mockFileEntityData.entity,
    entityType: EntityType.file,
    isCurrentVersion: true,
    permissions: ALL_ENTITY_ACTION_PERMISSIONS,
    onClose: fn(),
  },
} satisfies Meta<typeof EntityVersionHistory>
export default meta
type Story = StoryObj<typeof meta>

export const CurrentFileVersion: Story = {}

export const OlderFileVersion: Story = {
  args: {
    entity: mockFileEntityData.versions[1],
    versionNumber: 1,
    isCurrentVersion: false,
  },
}

export const ReadOnly: Story = {
  args: {
    permissions: {
      ...ALL_ENTITY_ACTION_PERMISSIONS,
      canCertifiedUserEdit: false,
    },
  },
}

export const OlderDatasetVersion: Story = {
  args: {
    entity: mockDatasetData.versions[1],
    entityType: EntityType.dataset,
    versionNumber: 1,
    isCurrentVersion: false,
  },
  parameters: { msw: { handlers: getHandlers(datasetVersions) } },
}

export const MoreVersions: Story = {
  parameters: { msw: { handlers: getHandlers(fileVersions, 1) } },
}

export const NoVersions: Story = {
  parameters: { msw: { handlers: getHandlers([]) } },
}
