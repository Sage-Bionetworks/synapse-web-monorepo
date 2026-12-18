import ProvenanceEditorDialog from '@/components/ProvenanceEditor/ProvenanceEditorDialog'
import ProvenanceGraph from '@/components/ProvenanceGraph/ProvenanceGraph'
import { useEntityPageActionHost } from '@/components/entity/page/header/useEntityPageActionHost'
import { isVersionableEntity } from '@/utils/functions/EntityTypeUtils'
import { Typography } from '@mui/material'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { useCallback, useMemo, useState } from 'react'
import styles from './EntityAreas.module.scss'

export const PROVENANCE_TITLE = 'Provenance'

export type EntityProvenanceProps = {
  bundle: EntityBundle
  projectId: string
  isCurrentVersion: boolean
  /** The graph's height, in CSS units */
  height: string
  /**
   * The heading above the graph; null for none, where the tab shows its own heading
   * @default PROVENANCE_TITLE
   */
  title?: string | null
}

/**
 * The provenance graph of the version of an entity shown in a tab. Those who may edit the entity can edit the
 * provenance of its current version from the graph, which then shows the edited provenance.
 */
export default function EntityProvenance({
  bundle,
  projectId,
  isCurrentVersion,
  height,
  title = PROVENANCE_TITLE,
}: EntityProvenanceProps) {
  const { entity, permissions } = bundle
  const entityId = entity.id!
  const versionNumber = isVersionableEntity(entity)
    ? entity.versionNumber
    : undefined
  const host = useEntityPageActionHost(projectId)
  const [isEditing, setIsEditing] = useState(false)
  // The graph loads the provenance once, when it mounts, so it is mounted again to show an edit
  const [editCount, setEditCount] = useState(0)
  const entityRefs = useMemo(
    () => [{ targetId: entityId, targetVersionNumber: versionNumber }],
    [entityId, versionNumber],
  )
  const canEditProvenance = permissions.canCertifiedUserEdit && isCurrentVersion
  const onEntityUpdated = useCallback(
    (updatedEntityId: string) => {
      setEditCount(count => count + 1)
      host.onEntityUpdated?.(updatedEntityId)
    },
    [host],
  )

  const graph = (
    <>
      <ProvenanceGraph
        // A changed etag (such as after a refresh of the page's out-of-date entity) also shows the current provenance
        key={`${entity.etag}.${editCount}`}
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
          versionNumber={versionNumber}
          projectId={projectId}
          onEntityUpdated={onEntityUpdated}
        />
      )}
    </>
  )

  if (title == null) {
    return graph
  }
  return (
    <section className={styles.section} aria-label={title}>
      <Typography component="h4" className={styles.sectionTitle}>
        {title}
      </Typography>
      {graph}
    </section>
  )
}
