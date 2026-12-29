import { UserBadge } from '@/components/UserCard/UserBadge'

export type MarkdownUserBadgeProps = {
  /** The user's principal ID */
  id: string
}

/** The legacy `userbadge` widget: a badge for the user with a principal ID. */
export default function MarkdownUserBadge({ id }: MarkdownUserBadgeProps) {
  return <UserBadge userId={id} />
}
