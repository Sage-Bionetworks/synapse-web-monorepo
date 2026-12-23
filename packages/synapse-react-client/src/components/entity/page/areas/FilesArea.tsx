import EntityTreeTable from '@/components/EntityTreeTable/EntityTreeTable'
import { isContainerType } from '@/utils/functions/EntityTypeUtils'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { useNavigate } from 'react-router'
import { EntityAreaProps } from './EntityAreaProps'
import EntityProvenance from './EntityProvenance'
import EntityWiki from './EntityWiki'

const FILE_PROVENANCE_HEIGHT = '200px'

/** What the Files tab shows below the header of a folder (its wiki and contents) or a file (its provenance and wiki) */
export default function FilesArea({ target }: EntityAreaProps) {
  const { bundle, isCurrentVersion, project } = target
  const navigate = useNavigate()

  if (isContainerType(bundle.entityType)) {
    return (
      <>
        <EntityWiki bundle={bundle} />
        <EntityTreeTable
          rootId={bundle.entity.id!}
          showRootNode={false}
          onEntityIdClicked={childId =>
            void navigate(getSynapsePlacePath({ entityId: childId }))
          }
        />
      </>
    )
  }
  return (
    <>
      <EntityProvenance
        bundle={bundle}
        projectId={project.id}
        isCurrentVersion={isCurrentVersion}
        height={FILE_PROVENANCE_HEIGHT}
      />
      <EntityWiki bundle={bundle} />
    </>
  )
}
