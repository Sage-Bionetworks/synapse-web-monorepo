import '@/mocks/msw/server'
import { MOCK_TEAM_ID, mockTeamData } from '@/mocks/team/mockTeam'
import { screen } from '@testing-library/react'
import { JOIN_TEAM_WIDGET_LABEL } from '../registry/teams'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import JoinTeamWidgetDialog, { JOIN_TEAM_NO_TEAM } from './JoinTeamWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(JoinTeamWidgetDialog, props)

describe('JoinTeamWidgetDialog', () => {
  it('writes a join button for the picked team with the default texts', async () => {
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: JOIN_TEAM_WIDGET_LABEL }),
    ).toBeVisible()
    expect(screen.getByLabelText('Wiki text for non-members')).toHaveValue(
      'Join',
    )
    expect(
      screen.getByRole('checkbox', { name: 'Is this a challenge sign-up?' }),
    ).not.toBeChecked()
    expect(
      screen.getByRole('checkbox', {
        name: 'Allow joining user to provide a message?',
      }),
    ).toBeChecked()
    await user.type(screen.getByLabelText('Team'), mockTeamData.name)
    await user.click(
      await screen.findByRole(
        'option',
        { name: new RegExp(`${mockTeamData.name}$`) },
        { timeout: 15000 },
      ),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${jointeam?teamId=${MOCK_TEAM_ID}&isChallenge=false&isSimpleRequestButton=false&isMemberMessage=Already a member&successMessage=Successfully joined&text=Join&requestOpenText=Your request to join this team has been sent%2E}`,
    )
  }, 30000)

  it('edits a join button, pre-filling the fields and keeping unknown params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        teamId: String(MOCK_TEAM_ID),
        showProfileForm: 'true',
        isSimpleRequestButton: 'true',
        text: 'Sign up',
        isMemberMessage: '',
        legacy: 'x',
      },
    })
    expect(await screen.findByText(mockTeamData.name)).toBeVisible()
    expect(screen.getByLabelText('Wiki text for non-members')).toHaveValue(
      'Sign up',
    )
    expect(screen.getByLabelText('Wiki text for members')).toHaveValue('')
    expect(
      screen.getByRole('checkbox', { name: 'Is this a challenge sign-up?' }),
    ).toBeChecked()
    const allowMessage = screen.getByRole('checkbox', {
      name: 'Allow joining user to provide a message?',
    })
    expect(allowMessage).not.toBeChecked()
    await user.click(allowMessage)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${jointeam?teamId=${MOCK_TEAM_ID}&showProfileForm=true&isSimpleRequestButton=false&text=Sign up&isMemberMessage=&legacy=x&isChallenge=true&successMessage=Successfully joined&requestOpenText=Your request to join this team has been sent%2E}`,
    )
  })

  it("keeps an edited widget's team when the search box is cleared", async () => {
    const { onApply, user } = renderDialog({
      initialParams: { teamId: String(MOCK_TEAM_ID) },
    })
    expect(await screen.findByText(mockTeamData.name)).toBeVisible()
    await user.click(screen.getByTitle('Clear'))
    expect(screen.queryByText(mockTeamData.name)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      expect.stringMatching(
        new RegExp(`^\\$\\{jointeam\\?teamId=${MOCK_TEAM_ID}&`),
      ),
    )
  })

  it('reads isChallenge ahead of the legacy showProfileForm', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        teamId: String(MOCK_TEAM_ID),
        isChallenge: 'false',
        showProfileForm: 'true',
      },
    })
    expect(
      screen.getByRole('checkbox', { name: 'Is this a challenge sign-up?' }),
    ).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      expect.stringContaining('isChallenge=false'),
    )
  })

  it('requires a team', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(JOIN_TEAM_NO_TEAM)
    expect(onApply).not.toHaveBeenCalled()
  })

  it('cancels', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
