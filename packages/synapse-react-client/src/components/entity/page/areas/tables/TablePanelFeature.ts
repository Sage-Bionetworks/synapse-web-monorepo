import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import { ReactNode } from 'react'

/** A part of a table's tab: the host-owned actions it handles and what it shows */
export type TablePanelFeature = {
  /** Only the host-owned actions this feature handles */
  hostActions: EntityActionConfigurationMap
  /** Shown at the top of the tab, above the wiki, so that a long wiki can't push it out of view */
  alert?: ReactNode
  /** Shown above the query results, in the order the tab composes its features */
  panel?: ReactNode
  /** True while the feature shows something in place of the query results, such as an open items editor */
  replacesQuery?: boolean
  /** Modals, always mounted after the rest of the tab */
  dialogs?: ReactNode
}
