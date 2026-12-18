import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import EntityPageEntityHeader from '@/components/entity/page/header/EntityPageEntityHeader'
import { EntityArea } from '@/utils/places/SynapsePlaceToken'
import { Box } from '@mui/material'
import { ReactNode } from 'react'
import { EntityAreaProps } from './EntityAreaProps'
import styles from './EntityAreas.module.scss'

export type EntityAreaLayoutProps = EntityAreaProps & {
  area: EntityArea
  /** Host-owned actions of the entity's menu */
  hostActions?: EntityActionConfigurationMap
  /** What the tab shows of the entity below its header */
  children: ReactNode
}

/** A tab showing an entity of the project: the entity's header, then what the tab shows of it */
export default function EntityAreaLayout({
  target,
  area,
  hostActions,
  children,
}: EntityAreaLayoutProps) {
  const { bundle, versionNumber, isCurrentVersion, project } = target
  return (
    <Box className={styles.area}>
      <EntityPageEntityHeader
        bundle={bundle}
        projectId={project.id}
        versionNumber={versionNumber}
        isCurrentVersion={isCurrentVersion}
        area={area}
        hostActions={hostActions}
      />
      {children}
    </Box>
  )
}
