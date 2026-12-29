import type { WikiWidgetRegistration } from '../WikiWidgetDialogProps'
import { lazy } from 'react'

export const JOIN_TEAM_WIDGET_LABEL = 'Join Team Button'
export const EVALUATION_SUBMISSION_WIDGET_LABEL = 'Submit to Evaluation'
export const TEAM_BADGE_WIDGET_LABEL = 'Team Badge'
export const TEAM_MEMBER_COUNT_WIDGET_LABEL = 'Team Member Count'
export const TEAM_MEMBERS_WIDGET_LABEL = 'Team Members List'

const TeamMembersWidgetDialog = lazy(
  () => import('../dialogs/TeamMembersWidgetDialog'),
)

/** Team join buttons, badges and member lists, and the evaluation submission button. */
export const TEAMS_WIDGETS: Record<string, WikiWidgetRegistration> = {
  jointeam: {
    label: JOIN_TEAM_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 10,
    Dialog: lazy(() => import('../dialogs/JoinTeamWidgetDialog')),
  },
  evalsubmit: {
    label: EVALUATION_SUBMISSION_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 16,
    Dialog: lazy(() => import('../dialogs/EvaluationSubmissionWidgetDialog')),
    alsoEdits: ['joinevaluation'],
  },
  badge: {
    label: TEAM_BADGE_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 21,
    Dialog: lazy(() => import('../dialogs/TeamBadgeWidgetDialog')),
  },
  teammembercount: {
    label: TEAM_MEMBER_COUNT_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 22,
    Dialog: TeamMembersWidgetDialog,
  },
  members: {
    label: TEAM_MEMBERS_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 23,
    Dialog: TeamMembersWidgetDialog,
  },
}
