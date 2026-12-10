import ScienceOutlined from '@mui/icons-material/ScienceOutlined'
import { Box, Button, Link, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'
import { storeRedirectURLForOneSageLoginAndGotoURL } from 'synapse-react-client/utils/AppUtils/index'
import { useSynapseContext } from 'synapse-react-client/utils/context/index'
import { useOneSageURL } from 'synapse-react-client/utils/hooks/useOneSageURL'
import {
  MODELS_EXPLORE_PATH,
  SUBMIT_MODEL_PATH,
  TWINTECC_HELP_EMAIL,
} from '@/config/resources'
import styles from './HomeHero.module.scss'

function PerformerTeamAction() {
  const { isAuthenticated } = useSynapseContext()
  const oneSageUrl = useOneSageURL()

  if (isAuthenticated) {
    return (
      <Box className={styles.actions}>
        <Button
          component={RouterLink}
          to={SUBMIT_MODEL_PATH}
          variant="contained"
          color="secondary"
          className={styles.action}
        >
          Submit a Model
        </Button>
        <Button
          component={RouterLink}
          to={MODELS_EXPLORE_PATH}
          variant="contained"
          color="secondary"
          className={styles.action}
        >
          Work on a Model
        </Button>
      </Box>
    )
  }
  return (
    <Button
      variant="contained"
      color="secondary"
      className={styles.action}
      onClick={() =>
        storeRedirectURLForOneSageLoginAndGotoURL(oneSageUrl.toString())
      }
    >
      Sign In to Your Account
    </Button>
  )
}

export default function HomeHero() {
  return (
    <Box component="section" className={styles.hero}>
      <Box className={styles.content}>
        <Typography className={styles.betaBadge}>
          <ScienceOutlined fontSize="inherit" />
          <span>
            <strong>Beta!</strong> Some features are still in progress
          </span>
        </Typography>
        <Typography variant="h1" className={styles.title}>
          Let&apos;s reimagine critical care in America.
        </Typography>
        <Typography className={styles.summary}>
          Welcome to Twin-TECC! Evaluate digital twin models for critical care
          .. Discover existing digital twin models .. Launch in-silico clinical
          trials to test the potential of a control point in critical care ..
          ARPA-h CIRCLE program members are building digital twin models for
          patients' trajectory during critical illness to help clinicians
          intervene before organ damage takes hold and reduce ICU stay.
        </Typography>
        <Typography className={styles.performerTeams}>
          For Performer Teams
        </Typography>
        <PerformerTeamAction />
        <Typography className={styles.help}>
          For help accessing your project, contact{' '}
          <Link href={`mailto:${TWINTECC_HELP_EMAIL}`} className={styles.email}>
            {TWINTECC_HELP_EMAIL}
          </Link>
        </Typography>
      </Box>
    </Box>
  )
}
