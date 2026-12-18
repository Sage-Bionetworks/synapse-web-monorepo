import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import EntityPageEntityHeader, {
  EntityPageEntityHeaderProps,
} from '@/components/entity/page/header/EntityPageEntityHeader'
import { EntityArea } from '@/utils/places/SynapsePlaceToken'
import { ReactNode } from 'react'
import { EntityAreaProps } from './EntityAreaProps'

/** What a tab's content may control of the entity's header: an action its menu runs, and its version history */
export type EntityAreaHeaderControls = Pick<
  EntityPageEntityHeaderProps,
  'actionRequest' | 'isVersionHistoryShown' | 'onToggleVersionHistory'
>

export type EntityAreaLayoutProps = EntityAreaProps &
  EntityAreaHeaderControls & {
    area: EntityArea
    /** Host-owned actions of the entity's menu */
    hostActions?: EntityActionConfigurationMap
    /** What the tab shows of the entity below its header */
    children: ReactNode
  }

/** A tab showing an entity of the project: the entity's header, with what the tab shows of it beside its sidebar */
export default function EntityAreaLayout({
  target,
  area,
  hostActions,
  actionRequest,
  isVersionHistoryShown,
  onToggleVersionHistory,
  children,
}: EntityAreaLayoutProps) {
  const { bundle, versionNumber, isCurrentVersion, project } = target
  return (
    <EntityPageEntityHeader
      bundle={bundle}
      projectId={project.id}
      versionNumber={versionNumber}
      isCurrentVersion={isCurrentVersion}
      area={area}
      hostActions={hostActions}
      actionRequest={actionRequest}
      isVersionHistoryShown={isVersionHistoryShown}
      onToggleVersionHistory={onToggleVersionHistory}
    >
      {children}
    </EntityPageEntityHeader>
  )
}
