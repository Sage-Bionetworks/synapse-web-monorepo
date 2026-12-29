import EntityPageActionMenu from '@/components/entity/actions/EntityPageActionMenu'
import EntityCitation from '@/components/EntityCitation/EntityCitation'
import ProjectInfo from '@/components/ProjectInfo/ProjectInfo'
import SupportIcon from '@mui/icons-material/Support'
import { Box, Button } from '@mui/material'
import styles from './EntityPageHeader.module.scss'
import ProjectTitleBar from './ProjectTitleBar'
import { useEntityPageActionHost } from './useEntityPageActionHost'

export const SYNAPSE_SUPPORT_URL =
  'https://sagebionetworks.jira.com/servicedesk/customer/portal/9'

export type EntityPageProjectHeaderProps = {
  projectId: string
  /** The entity the citation is for; the project when undefined */
  entityId?: string
  versionNumber?: number
  /** The wiki page shown, for the project menu's wiki actions; undefined for the root page */
  wikiPageId?: string
}

/** The header above the tabs of every page of an entity in a project: the project's title, tools and menu */
export default function EntityPageProjectHeader(
  props: EntityPageProjectHeaderProps,
) {
  const { projectId, entityId, versionNumber, wikiPageId } = props
  const host = useEntityPageActionHost(projectId)

  return (
    <Box className={styles.projectHeader}>
      <ProjectTitleBar
        projectId={projectId}
        actionMenu={
          <EntityPageActionMenu
            entityId={projectId}
            wikiPageId={wikiPageId}
            host={host}
          />
        }
      />
      <Box className={styles.projectTools}>
        <Button
          variant="outlined"
          href={SYNAPSE_SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          startIcon={<SupportIcon />}
        >
          Support
        </Button>
        <ProjectInfo projectId={projectId} />
        <EntityCitation
          projectId={projectId}
          entityId={entityId ?? projectId}
          versionNumber={versionNumber}
        />
      </Box>
    </Box>
  )
}
