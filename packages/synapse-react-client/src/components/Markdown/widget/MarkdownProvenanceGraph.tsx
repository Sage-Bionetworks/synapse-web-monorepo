import { Reference } from '@sage-bionetworks/synapse-types'
import ProvenanceGraph from '../../ProvenanceGraph/ProvenanceGraph'

export type MarkdownProvenanceGraphProps = {
  entityList?: string // comma delimited entity references of the form <synapse_ID>/version/<version_number>.  The /version/<version_number> is optional
  /** The widget's original parameter: one entity reference of the same form */
  entityId?: string
  displayHeightPx: string
  // depth: string, // traverse the given depth, not currently supported in ProvenanceGraph
  // showExpand: string // option to make graph not expandable, not currently supported in ProvenanceGraph
}

/**
 * The entities whose provenance the widget shows: those in `entityList`, then `entityId`, as SynapseWebClient's
 * ProvenanceWidget reads them.
 */
export function getProvenanceWidgetRefs({
  entityList,
  entityId,
}: Pick<MarkdownProvenanceGraphProps, 'entityList' | 'entityId'>): Reference[] {
  const entityReferences = [
    ...(entityList?.split(',') ?? []),
    ...(entityId ? [entityId] : []),
  ]
  return entityReferences
    .filter(reference => reference !== '')
    .map(reference => {
      const entityAndVersion = reference.split('/version/')
      return {
        targetId: entityAndVersion[0],
        targetVersionNumber:
          entityAndVersion.length > 1
            ? Number.parseInt(entityAndVersion[1])
            : undefined,
      }
    })
}

export default function MarkdownProvenanceGraph(
  props: MarkdownProvenanceGraphProps,
) {
  const { displayHeightPx } = props
  const containerHeight = displayHeightPx ? `${displayHeightPx}px` : undefined
  return (
    <ProvenanceGraph
      entityRefs={getProvenanceWidgetRefs(props)}
      containerHeight={containerHeight}
    />
  )
}
