import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useGetUserChallengesInfinite } from '@/synapse-queries/user/useGetUserChallenges'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import EmojiEvents from '@mui/icons-material/EmojiEvents'
import { Box, Button, Link, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

export const SHOW_MORE_CHALLENGES_TEXT = 'Show more results...'
export const CHALLENGES_HELP_URL =
  'https://help.synapse.org/docs/Challenges.1985184148.html'
export const getNoChallengesText = (displayName: string) =>
  `This tab shows challenges that ${displayName} is registered for.`
export const CHALLENGES_DESCRIPTION_TEXT =
  ' are open science, collaborative competitions for evaluating and comparing computational algorithms or solutions to problems.'

export type ProfileChallengesAreaProps = {
  userId: string
  /** How the empty text names the user */
  displayName: string
}

/** The challenges a user is registered for, each linking to its project, with a button to load more */
export default function ProfileChallengesArea({
  userId,
  displayName,
}: ProfileChallengesAreaProps) {
  const {
    data,
    isLoading,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useGetUserChallengesInfinite(userId)

  if (isLoading) {
    return <SynapseSpinner />
  }
  if (error) {
    return <ErrorBanner error={error} />
  }

  const challenges = data?.pages.flatMap(page => page.results) ?? []

  if (challenges.length === 0 && !hasNextPage) {
    return (
      <Box>
        <Typography variant="body1">
          {getNoChallengesText(displayName)}
        </Typography>
        <Typography variant="body1">
          <Link
            href={CHALLENGES_HELP_URL}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ fontWeight: 'bold' }}
          >
            Challenges
          </Link>
          {CHALLENGES_DESCRIPTION_TEXT}
        </Typography>
      </Box>
    )
  }

  return (
    <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
      <Stack component="ul" spacing={1} sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {challenges.map(({ challenge, projectHeader }) => (
          <Stack
            component="li"
            key={challenge.id}
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center' }}
          >
            <EmojiEvents aria-hidden />
            <Link
              component={RouterLink}
              to={getSynapsePlacePath({ entityId: challenge.projectId })}
            >
              {projectHeader.name}
            </Link>
          </Stack>
        ))}
      </Stack>
      {hasNextPage && (
        <Button
          variant="outlined"
          loading={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {SHOW_MORE_CHALLENGES_TEXT}
        </Button>
      )}
    </Stack>
  )
}
