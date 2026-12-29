import { ErrorBanner } from '@/components/error/ErrorBanner'
import IconSvg from '@/components/IconSvg/IconSvg'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import {
  useGetSubscriptionById,
  useSubscription,
} from '@/synapse-queries/subscription/useSubscription'
import {
  getSubscriptionPath,
  ParsedSubscriptionPlace,
  ParsedSubscriptionTopic,
  parseSubscriptionTopic,
} from '@/utils/places/SubscriptionPlaceToken'
import {
  FormControlLabel,
  FormHelperText,
  Link,
  Radio,
  RadioGroup,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import { Topic } from '@sage-bionetworks/synapse-types'
import { Fragment, useId } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'
import { useSubscriptionTopic } from './useSubscriptionTopic'

export const NOTIFICATION_SETTINGS_TITLE = 'Notification Settings'
export const FOLLOWING_LABEL = 'Following'
export const FOLLOWING_HELP_TEXT =
  'You will receive notifications on this topic'
export const NOT_FOLLOWING_LABEL = 'Not following'
export const NOT_FOLLOWING_HELP_TEXT =
  'You will not receive notifications on this topic'
export const FOLLOWED_TOAST_TEXT = 'You are now following this topic.'
export const UNFOLLOWED_TOAST_TEXT = 'You are no longer following this topic.'
export const MISSING_PARAMETERS_TEXT =
  'Missing subscription and topic information.'
export const getUnknownTopicTypeText = (objectType: string) =>
  `Unknown topic type: ${objectType}`

const FOLLOWING_VALUE = 'following'
const NOT_FOLLOWING_VALUE = 'notFollowing'

const FOLLOWING_CHOICES = [
  {
    value: FOLLOWING_VALUE,
    label: FOLLOWING_LABEL,
    helpText: FOLLOWING_HELP_TEXT,
  },
  {
    value: NOT_FOLLOWING_VALUE,
    label: NOT_FOLLOWING_LABEL,
    helpText: NOT_FOLLOWING_HELP_TEXT,
  },
]

export type SubscriptionSettingsPageProps = {
  /** What the `Subscription:` place names, or null when its token names neither a subscription nor a topic */
  place: ParsedSubscriptionPlace | null
}

/**
 * Where the links in Synapse notification emails go: whether the user follows a topic, which they may change. After a
 * change, the place is replaced with the one naming the new state, as the next email's link would.
 */
export default function SubscriptionSettingsPage({
  place,
}: SubscriptionSettingsPageProps) {
  const titleId = useId()
  return (
    <PlacePageLayout>
      <Typography
        variant="headline1"
        component="h2"
        id={titleId}
        sx={{ mb: 2 }}
      >
        {NOTIFICATION_SETTINGS_TITLE}
      </Typography>
      <PlaceSettings place={place} titleId={titleId} />
    </PlacePageLayout>
  )
}

type PlaceSettingsProps = SubscriptionSettingsPageProps & {
  /** Labels the choice of following */
  titleId: string
}

function PlaceSettings({ place, titleId }: PlaceSettingsProps) {
  if (place && 'subscriptionId' in place) {
    return (
      <SubscriptionSettings
        subscriptionId={place.subscriptionId}
        titleId={titleId}
      />
    )
  }
  return <ParsedTopicSettings parsed={place} titleId={titleId} />
}

function SubscriptionSettings({
  subscriptionId,
  titleId,
}: {
  subscriptionId: string
  titleId: string
}) {
  // A subscription that was deleted, or that belongs to another user, can't be read and offers no choice
  const { data: subscription, error } = useGetSubscriptionById(subscriptionId)
  if (error) {
    return <ErrorBanner error={error} />
  }
  if (!subscription) {
    return <SynapseSpinner />
  }
  return (
    <ParsedTopicSettings
      parsed={parseSubscriptionTopic(
        subscription.objectId,
        subscription.objectType,
      )}
      titleId={titleId}
    />
  )
}

function ParsedTopicSettings({
  parsed,
  titleId,
}: {
  parsed: ParsedSubscriptionTopic | null
  titleId: string
}) {
  if (!parsed) {
    return <ErrorBanner error={MISSING_PARAMETERS_TEXT} />
  }
  if ('unknownObjectType' in parsed) {
    return (
      <ErrorBanner error={getUnknownTopicTypeText(parsed.unknownObjectType)} />
    )
  }
  return <TopicSettings topic={parsed.topic} titleId={titleId} />
}

function TopicSettings({ topic, titleId }: { topic: Topic; titleId: string }) {
  const navigate = useNavigate()
  const helpIdPrefix = useId()
  const {
    icon,
    name,
    href,
    error: topicError,
  } = useSubscriptionTopic(topic.objectId, topic.objectType)
  const { subscription, isLoading, toggleSubscribed, error } = useSubscription(
    topic.objectId,
    topic.objectType,
    {
      onSubscribed: newSubscription => {
        displayToast(FOLLOWED_TOAST_TEXT, 'info')
        void navigate(
          getSubscriptionPath({
            subscriptionId: newSubscription.subscriptionId,
          }),
          { replace: true },
        )
      },
      onUnsubscribed: () => {
        displayToast(UNFOLLOWED_TOAST_TEXT, 'info')
        void navigate(getSubscriptionPath({ topic }), { replace: true })
      },
    },
  )

  // Neither choice is selected, nor may be chosen, until the user's subscription to the topic has loaded
  const isSubscriptionKnown = subscription !== undefined
  let selectedValue = ''
  if (isSubscriptionKnown) {
    selectedValue = subscription ? FOLLOWING_VALUE : NOT_FOLLOWING_VALUE
  }

  return (
    <>
      <ErrorBanner error={topicError ?? error} />
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, my: 2 }}>
        <IconSvg icon={icon} sx={{ color: 'primary.main' }} />
        <Typography variant="headline3">
          <TopicName name={name} href={href} />
        </Typography>
      </Stack>
      <RadioGroup
        aria-labelledby={titleId}
        value={selectedValue}
        onChange={(_, value) => {
          if (isSubscriptionKnown && value !== selectedValue) {
            toggleSubscribed()
          }
        }}
      >
        {FOLLOWING_CHOICES.map(({ value, label, helpText }) => {
          const helpId = `${helpIdPrefix}-${value}`
          return (
            <Fragment key={value}>
              <FormControlLabel
                value={value}
                label={label}
                disabled={isLoading || !isSubscriptionKnown}
                control={
                  <Radio
                    slotProps={{ input: { 'aria-describedby': helpId } }}
                  />
                }
              />
              <FormHelperText id={helpId} sx={{ mt: 0, mb: 1, ml: 4 }}>
                {helpText}
              </FormHelperText>
            </Fragment>
          )
        })}
      </RadioGroup>
    </>
  )
}

function TopicName({ name, href }: { name?: string; href?: string }) {
  if (name === undefined) {
    return <Skeleton width={300} />
  }
  if (href === undefined) {
    return name
  }
  return (
    <Link component={RouterLink} to={href} underline="hover">
      {name}
    </Link>
  )
}
