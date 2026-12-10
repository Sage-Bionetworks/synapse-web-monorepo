import { Box, Typography } from '@mui/material'
import { createStaticMeta } from '@sage-bionetworks/synapse-portal-framework/utils/detailPageRouteUtils'
import { MarkdownSynapse } from 'synapse-react-client/components/Markdown/MarkdownSynapse'
import { portalMetadata } from '@/config/portalMetadata'
import { SUBMIT_MODEL_WIKI } from '@/config/resources'
import styles from './SubmitModel.module.scss'

const TITLE = 'Submit a Model'

export const meta = createStaticMeta({ title: TITLE }, portalMetadata)

export default function SubmitModel() {
  return (
    <>
      <Box component="header" className={styles.header}>
        <Typography variant="h1" className={styles.title}>
          {TITLE}
        </Typography>
      </Box>
      <Box component="section" className={styles.steps}>
        <MarkdownSynapse
          ownerId={SUBMIT_MODEL_WIKI.ownerId}
          wikiId={SUBMIT_MODEL_WIKI.wikiId}
          loadingSkeletonRowCount={15}
        />
      </Box>
    </>
  )
}
