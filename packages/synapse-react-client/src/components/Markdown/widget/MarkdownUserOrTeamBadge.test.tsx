import '@/mocks/msw/server'
import { mockTeamData } from '@/mocks/team/mockTeam'
import {
  MOCK_USER_NAME,
  MOCK_USER_NAME_2,
} from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen } from '@testing-library/react'
import MarkdownUserOrTeamBadge, {
  MarkdownUserOrTeamBadgeProps,
} from './MarkdownUserOrTeamBadge'

function renderBadge(props: MarkdownUserOrTeamBadgeProps) {
  render(<MarkdownUserOrTeamBadge {...props} />, { wrapper: createWrapper() })
}

describe('MarkdownUserOrTeamBadge', () => {
  it('shows a badge for the user or team the alias names', async () => {
    renderBadge({ alias: mockTeamData.name })
    expect(
      await screen.findByRole('link', { name: mockTeamData.name }),
    ).toBeVisible()
  })

  it('shows a badge for the user the older username parameter names', async () => {
    renderBadge({ username: MOCK_USER_NAME })
    expect(
      await screen.findByRole('link', { name: `@${MOCK_USER_NAME}` }),
    ).toBeVisible()
  })

  it('prefers the alias to the username', async () => {
    renderBadge({ alias: MOCK_USER_NAME_2, username: MOCK_USER_NAME })
    expect(
      await screen.findByRole('link', { name: `@${MOCK_USER_NAME_2}` }),
    ).toBeVisible()
    expect(
      screen.queryByRole('link', { name: `@${MOCK_USER_NAME}` }),
    ).not.toBeInTheDocument()
  })

  it('shows a badge for the principal ID when no name is given', async () => {
    renderBadge({ id: mockTeamData.id })
    expect(
      await screen.findByRole('link', { name: mockTeamData.name }),
    ).toBeVisible()
  })
})
