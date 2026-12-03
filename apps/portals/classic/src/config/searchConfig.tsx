import { PortalSearchTabConfig } from '@sage-bionetworks/synapse-portal-framework/components/PortalSearch/PortalSearchTabs'
import { studiesSearch } from '@/config/synapseConfigs/studies'
import { publicationsSearch } from '@/config/synapseConfigs/publications'
import metadataPlotNavProps from '@/config/synapseConfigs/metadata'

export const searchPageTabs = [
  {
    title: 'Studies',
    path: 'Studies',
  },
  {
    title: 'Publications',
    path: 'Publications',
  },
  {
    title: 'Metadata',
    path: 'Metadata',
  },
] as const satisfies PortalSearchTabConfig[]

// Metadata is not a search index (its results must stay exportable), so it never wins the
// search-score tab selection even when it is the only tab with results (PORTALS-4623).
export const defaultSearchTabIndex = searchPageTabs.findIndex(
  tab => tab.path === 'Metadata',
)

export const portalSearchPageConfigs = [
  studiesSearch,
  publicationsSearch,
  {
    ...metadataPlotNavProps,
    showQueryBuilderControl: true,
    defaultShowQueryBuilder: true,
  },
]
