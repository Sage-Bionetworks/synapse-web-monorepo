import '@/mocks/msw/server'
import { MOCK_TEAM_ID, mockTeamData } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID, MOCK_USER_NAME } from '@/mocks/user/mock_user_profile'
import { screen } from '@testing-library/react'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import TeamBadgeWidgetDialog, {
  TEAM_BADGE_NOTHING_SELECTED,
} from './TeamBadgeWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const SEARCH_TIMEOUT = { timeout: 15000 }

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(TeamBadgeWidgetDialog, props)

describe('TeamBadgeWidgetDialog', () => {
  it('writes a badge for a picked user', async () => {
    const { onApply, user } = renderDialog()
    expect(screen.getByRole('dialog', { name: 'Badge' })).toBeVisible()
    await user.type(
      screen.getByPlaceholderText('Enter name...'),
      MOCK_USER_NAME.substring(0, 3),
    )
    await user.click(
      await screen.findByRole(
        'option',
        { name: new RegExp('@' + MOCK_USER_NAME) },
        SEARCH_TIMEOUT,
      ),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${badge?isUser=true&id=${MOCK_USER_ID}}`,
    )
  }, 30000)

  it('writes a badge for a picked team', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('User or team'), mockTeamData.name)
    await user.click(
      await screen.findByRole(
        'option',
        { name: new RegExp(`${mockTeamData.name}$`) },
        SEARCH_TIMEOUT,
      ),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${badge?isUser=false&id=${MOCK_TEAM_ID}}`,
    )
  }, 30000)

  it('edits a badge, showing its principal and keeping unknown params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { id: String(MOCK_TEAM_ID), legacy: 'x' },
    })
    expect(await screen.findByText(mockTeamData.name)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${badge?id=${MOCK_TEAM_ID}&legacy=x&isUser=false}`,
    )
  })

  it('edits a badge for a user, reading isUser from the loaded principal', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { id: String(MOCK_USER_ID) },
    })
    expect(
      await screen.findByText(
        new RegExp(MOCK_USER_NAME),
        undefined,
        SEARCH_TIMEOUT,
      ),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${badge?id=${MOCK_USER_ID}&isUser=true}`,
    )
  })

  it('requires a user or team', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      TEAM_BADGE_NOTHING_SELECTED,
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('cancels', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
