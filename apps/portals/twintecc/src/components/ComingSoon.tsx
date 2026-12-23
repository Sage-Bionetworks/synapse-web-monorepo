import { Box, Typography } from '@mui/material'
import Illustrations from 'synapse-react-client/assets/illustrations/index'
import styles from './ComingSoon.module.scss'

export type ComingSoonProps = {
  /** Name of the feature that is not available yet, shown as the page heading. */
  title: string
}

/** Placeholder content for a portal feature that is still under construction. */
export default function ComingSoon({ title }: ComingSoonProps) {
  return (
    <Box component="section" className={styles.comingSoon}>
      <Illustrations.GenericUnderConstruction
        aria-hidden
        className={styles.illustration}
      />
      <Typography variant="h1" className={styles.title}>
        {title}
      </Typography>
      <Typography className={styles.message}>
        Coming soon… stay tuned!
      </Typography>
    </Box>
  )
}
