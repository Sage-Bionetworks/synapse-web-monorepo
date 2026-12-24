import { getMockEntityActionBundle } from '@/mocks/entity/mockEntityActionBundles'
import { getAddToDownloadListStatsHandlers } from '@/mocks/msw/handlers/addToDownloadListStatsHandlers'
import { getEntityBundleHandler } from '@/mocks/msw/handlers/entityHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { HttpHandler } from 'msw'
import { fn } from 'storybook/test'
import EntityPageActionMenu from './EntityPageActionMenu'

function getHandlers(bundle: EntityBundle): Record<string, HttpHandler[]> {
  return {
    entityBundle: [getEntityBundleHandler(MOCK_REPO_ORIGIN, bundle)],
    downloadListStats: getAddToDownloadListStatsHandlers(MOCK_REPO_ORIGIN, 3),
  }
}

const fileBundle = getMockEntityActionBundle(EntityType.file)
const folderBundle = getMockEntityActionBundle(EntityType.folder, {
  hasChildren: true,
})
const projectBundle = getMockEntityActionBundle(EntityType.project, {
  hasChildren: true,
})
const tableBundle = getMockEntityActionBundle(EntityType.table)

const meta = {
  title: 'Synapse/Entity/EntityPageActionMenu',
  component: EntityPageActionMenu,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: { handlers: getHandlers(fileBundle) },
  },
  args: {
    entityId: fileBundle.entity.id!,
    host: {
      onEntityUpdated: fn(),
      getWikiPagePath: (wikiPageId?: string) => `/wiki/${wikiPageId ?? ''}`,
    },
  },
} satisfies Meta<typeof EntityPageActionMenu>
export default meta
type Story = StoryObj<typeof meta>

export const File: Story = {}

export const Folder: Story = {
  args: { entityId: folderBundle.entity.id! },
  parameters: { msw: { handlers: getHandlers(folderBundle) } },
}

export const ProjectTools: Story = {
  args: { entityId: projectBundle.entity.id! },
  parameters: { msw: { handlers: getHandlers(projectBundle) } },
}

export const ProjectFilesArea: Story = {
  args: { entityId: projectBundle.entity.id!, area: 'files' },
  parameters: { msw: { handlers: getHandlers(projectBundle) } },
}

export const Table: Story = {
  args: { entityId: tableBundle.entity.id! },
  parameters: { msw: { handlers: getHandlers(tableBundle) } },
}
