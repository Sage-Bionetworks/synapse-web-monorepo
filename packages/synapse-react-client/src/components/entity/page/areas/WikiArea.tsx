import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import { useEntityPageActionHost } from '@/components/entity/page/header/useEntityPageActionHost'
import type { WikiPageOrRootReference } from '@/synapse-queries/wiki/WikiPageReference'
import WikiPage from '@/components/Wiki/WikiPage/WikiPage'
import { Box } from '@mui/material'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { useMemo, useState } from 'react'
import { EntityAreaProps } from './EntityAreaProps'
import styles from './EntityAreas.module.scss'
import ProjectAreaMenu from './ProjectAreaMenu'

/**
 * The Wiki tab: the project's wiki page the URL names (its root page when it names none or one that doesn't exist),
 * editable by those who may edit the project, with the tab's menu, whose Edit Wiki Page Order reorders the page tree
 */
export default function WikiArea({ target }: EntityAreaProps) {
  const { project, areaToken } = target
  const projectId = project.id
  const host = useEntityPageActionHost(projectId)
  const [isReorderingPages, setIsReorderingPages] = useState(false)

  const hostActions = useMemo<EntityActionConfigurationMap>(
    () => ({
      REORDER_WIKI_SUBPAGES: { onClick: () => setIsReorderingPages(true) },
    }),
    [],
  )
  const wikiPage = useMemo<WikiPageOrRootReference>(
    () => ({
      ownerObjectType: ObjectType.ENTITY,
      ownerObjectId: projectId,
      wikiPageId: areaToken,
    }),
    [projectId, areaToken],
  )

  return (
    <Box className={styles.area}>
      <ProjectAreaMenu
        projectId={projectId}
        area="wiki"
        wikiPageId={areaToken}
        hostActions={hostActions}
      />
      <WikiPage
        wikiPage={wikiPage}
        getWikiPagePath={host.getWikiPagePath}
        fallsBackToRootPage
        canEdit={project.bundle?.permissions.canCertifiedUserEdit ?? false}
        isReorderingPages={isReorderingPages}
        onReorderDone={() => setIsReorderingPages(false)}
      />
    </Box>
  )
}
