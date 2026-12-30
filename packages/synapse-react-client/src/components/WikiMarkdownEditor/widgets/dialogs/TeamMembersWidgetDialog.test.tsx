import '@/mocks/msw/server'
import { MOCK_TEAM_ID, mockTeamData } from '@/mocks/team/mockTeam'
import { screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { TEAM_MEMBER_COUNT_WIDGET_LABEL } from '../registry/teams'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import TeamMembersWidgetDialog, {
  TEAM_NOT_SELECTED,
} from './TeamMembersWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const SEARCH_TIMEOUT = { timeout: 15000 }

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(TeamMembersWidgetDialog, props)

async function pickTeam(user: UserEvent) {
  await user.type(screen.getByLabelText('Team Name'), mockTeamData.name)
  await user.click(
    await screen.findByRole(
      'option',
      { name: new RegExp(`${mockTeamData.name}$`) },
      SEARCH_TIMEOUT,
    ),
  )
}

describe('TeamMembersWidgetDialog', () => {
  it('writes a members widget for the picked team', async () => {
    const { onApply, user } = renderDialog()
    expect(screen.getByRole('dialog', { name: 'Team Members' })).toBeVisible()
    await pickTeam(user)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(`\${members?teamId=${MOCK_TEAM_ID}}`)
  }, 30000)

  it('writes the type it was opened with', async () => {
    const { onApply, user } = renderDialog({ widgetType: 'teammembercount' })
    expect(
      screen.getByRole('dialog', { name: TEAM_MEMBER_COUNT_WIDGET_LABEL }),
    ).toBeVisible()
    await pickTeam(user)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${teammembercount?teamId=${MOCK_TEAM_ID}}`,
    )
  }, 30000)

  it('edits a widget, showing its team and keeping unknown params', async () => {
    const { onApply, user } = renderDialog({
      widgetType: 'teammembercount',
      initialParams: { legacy: 'x', teamId: String(MOCK_TEAM_ID) },
    })
    expect(await screen.findByText(mockTeamData.name)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${teammembercount?legacy=x&teamId=${MOCK_TEAM_ID}}`,
    )
  })

  it('requires a team', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(TEAM_NOT_SELECTED)
    expect(onApply).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeVisible()
  })

  it('cancels', async () => {
    const { onApply, onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(onCancel).toHaveBeenCalled())
    expect(onApply).not.toHaveBeenCalled()
  })
})
