import { useGetUserGroupHeaderWithAlias } from '@/synapse-queries'
import UserOrTeamBadge from '../../UserOrTeamBadge/UserOrTeamBadge'

export type MarkdownUserOrTeamBadgeProps = {
  /** The user name or team name of the user or team */
  alias?: string
  /** The widget's older name for `alias` */
  username?: string
  /**
   * The principal ID of the user or team, used when neither name is given. SynapseWebClient's `isUser` parameter, which
   * says whether it is a user's, isn't needed: the badge looks that up.
   */
  id?: string
}

/** The `badge` widget: a badge for the user or team the widget names, as SynapseWebClient's UserTeamBadge reads it. */
export default function MarkdownUserOrTeamBadge(
  props: MarkdownUserOrTeamBadgeProps,
) {
  const { id } = props
  const alias = props.alias ?? props.username
  const { data: userGroupHeader } = useGetUserGroupHeaderWithAlias(
    [alias ?? ''],
    { enabled: alias !== undefined },
  )

  const principalId = alias === undefined ? id : userGroupHeader?.[0]?.ownerId
  return principalId ? <UserOrTeamBadge principalId={principalId} /> : null
}
