import ProvenanceEditorDialog from '@/components/ProvenanceEditor/ProvenanceEditorDialog'
import ProvenanceGraph from '@/components/ProvenanceGraph/ProvenanceGraph'
import { useEntityPageActionHost } from '@/components/entity/page/header/useEntityPageActionHost'
import { isVersionableEntity } from '@/utils/functions/EntityTypeUtils'
import { Typography } from '@mui/material'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { useMemo, useState } from 'react'
import styles from './EntityAreas.module.scss'

export const PROVENANCE_TITLE = 'Provenance'

export type EntityProvenanceProps = {
  bundle: EntityBundle
  projectId: string
  isCurrentVersion: boolean
  /** The graph's height, in CSS units */
  height: string
}

/**
 * The provenance graph of the version of an entity shown in a tab. Those who may edit the entity can edit the
 * provenance of its current version from the graph.
 */
export default function EntityProvenance({
  bundle,
  projectId,
  isCurrentVersion,
  height,
}: EntityProvenanceProps) {
  const { entity, permissions } = bundle
  const entityId = entity.id!
  const host = useEntityPageActionHost(projectId)
  const [isEditing, setIsEditing] = useState(false)
  const entityRefs = useMemo(
    () => [
      {
        targetId: entityId,
        targetVersionNumber: isVersionableEntity(entity)
          ? entity.versionNumber
          : undefined,
      },
    ],
    [entity, entityId],
  )
  const canEditProvenance = permissions.canCertifiedUserEdit && isCurrentVersion

  return (
    <section className={styles.section} aria-label={PROVENANCE_TITLE}>
      <Typography variant="headline3" component="h4">
        {PROVENANCE_TITLE}
      </Typography>
      <ProvenanceGraph
        entityRefs={entityRefs}
        containerHeight={height}
        onEditProvenanceClicked={
          canEditProvenance ? () => setIsEditing(true) : undefined
        }
      />
      {isEditing && (
        <ProvenanceEditorDialog
          open
          onClose={() => setIsEditing(false)}
          entityId={entityId}
          projectId={projectId}
          onEntityUpdated={host.onEntityUpdated}
        />
      )}
    </section>
  )
}
