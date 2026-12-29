import { getMockEntityActionBundle } from '@/mocks/entity/mockEntityActionBundles'
import { getEntityVersionsHandler } from '@/mocks/msw/handlers/entityHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityBundle, VersionInfo } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { HttpHandler } from 'msw'
import { fn } from 'storybook/test'
import DatasetVersionAlert from './DatasetVersionAlert'

const LATEST_STABLE_VERSION = 2
// Synapse lists versions newest first
const stableVersions = [2, 1].map(
  versionNumber => ({ versionNumber }) as VersionInfo,
)

function getHandlers(versions: VersionInfo[]): Record<string, HttpHandler[]> {
  return {
    entityVersions: [getEntityVersionsHandler(MOCK_REPO_ORIGIN, versions)],
  }
}

function getDatasetBundle(
  isLatestVersion: boolean,
  canCertifiedUserEdit = true,
): EntityBundle {
  const bundle = getMockEntityActionBundle(EntityType.dataset)
  return {
    ...bundle,
    entity: { ...bundle.entity, isLatestVersion } as EntityBundle['entity'],
    permissions: { ...bundle.permissions, canCertifiedUserEdit },
  }
}

const meta = {
  title: 'Synapse/Entity/Tables/DatasetVersionAlert',
  component: DatasetVersionAlert,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: { handlers: getHandlers(stableVersions) },
  },
  args: {
    bundle: getDatasetBundle(true),
    isVersionHistoryShown: false,
    onToggleVersionHistory: fn(),
  },
} satisfies Meta<typeof DatasetVersionAlert>
export default meta
type Story = StoryObj<typeof meta>

export const Draft: Story = {}

export const DraftWithoutStableVersions: Story = {
  parameters: { msw: { handlers: getHandlers([]) } },
}

export const OlderStableVersion: Story = {
  args: { bundle: getDatasetBundle(false), versionNumber: 1 },
}

export const LatestStableVersionForEditor: Story = {
  args: {
    bundle: getDatasetBundle(false),
    versionNumber: LATEST_STABLE_VERSION,
  },
}
