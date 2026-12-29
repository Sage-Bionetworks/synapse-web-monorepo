import { getMockEntityActionBundle } from '@/mocks/entity/mockEntityActionBundles'
import { getAddToDownloadListStatsHandlers } from '@/mocks/msw/handlers/addToDownloadListStatsHandlers'
import { getEntityBundleHandler } from '@/mocks/msw/handlers/entityHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { HttpHandler } from 'msw'
import EntityPageEntityHeader from './EntityPageEntityHeader'
import EntityPageProjectHeader from './EntityPageProjectHeader'

function getHandlers(bundle: EntityBundle): Record<string, HttpHandler[]> {
  return {
    entityBundle: [getEntityBundleHandler(MOCK_REPO_ORIGIN, bundle)],
    downloadListStats: getAddToDownloadListStatsHandlers(MOCK_REPO_ORIGIN, 3),
  }
}

const projectBundle = getMockEntityActionBundle(EntityType.project, {
  hasChildren: true,
})
const fileBundle = getMockEntityActionBundle(EntityType.file)
const folderBundle = getMockEntityActionBundle(EntityType.folder, {
  hasChildren: true,
})

const meta = {
  title: 'Synapse/Entity/EntityPageHeaders',
  component: EntityPageEntityHeader,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: { handlers: getHandlers(fileBundle) },
  },
  args: {
    bundle: fileBundle,
    projectId: projectBundle.entity.id!,
    isCurrentVersion: true,
    area: 'files',
  },
} satisfies Meta<typeof EntityPageEntityHeader>
export default meta
type Story = StoryObj<typeof meta>

export const File: Story = {}

export const FileOldVersion: Story = {
  args: { versionNumber: 1, isCurrentVersion: false },
}

export const Folder: Story = {
  args: { bundle: folderBundle },
  parameters: { msw: { handlers: getHandlers(folderBundle) } },
}

export const Project: Story = {
  parameters: { msw: { handlers: getHandlers(projectBundle) } },
  render: () => (
    <EntityPageProjectHeader projectId={projectBundle.entity.id!} />
  ),
}
