import {
  ErrorBanner,
  SynapseErrorBoundary,
} from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useGetTeam } from '@/synapse-queries/team/useTeam'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import { Box, Link, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'
import Map from './GoogleMap'

export type UserMapPageProps = {
  /** The team whose members the map shows; every Synapse user when undefined */
  teamId?: string
}

export const ALL_USERS_MAP_TITLE = 'All Synapse Users'

function AllUsersTitle() {
  useDocumentMetadata({ title: ALL_USERS_MAP_TITLE })
  return (
    <Typography variant="headline3" component="h1">
      {ALL_USERS_MAP_TITLE}
    </Typography>
  )
}

function TeamTitle({ teamId }: { teamId: string }) {
  const { data: team, isLoading, error } = useGetTeam(teamId)
  useDocumentMetadata({ title: team?.name })
  if (isLoading) {
    return <SynapseSpinner />
  }
  if (error) {
    return <ErrorBanner error={error} />
  }
  return (
    <Typography variant="headline3" component="h1">
      <Link component={RouterLink} to={getPlacePath('Team', teamId)}>
        {team?.name}
      </Link>
    </Typography>
  )
}

/** A map of where Synapse users are: every user, or the members of one team */
export default function UserMapPage({ teamId }: UserMapPageProps) {
  return (
    <Stack spacing={2} sx={{ py: 2 }}>
      {teamId === undefined ? <AllUsersTitle /> : <TeamTitle teamId={teamId} />}
      {/* The map fills its container, which SynapseWebClient sized to the window less the page's header and footer */}
      <Box sx={{ height: 'calc(100vh - 300px)' }}>
        <SynapseErrorBoundary>
          <Map teamId={teamId} />
        </SynapseErrorBoundary>
      </Box>
    </Stack>
  )
}
