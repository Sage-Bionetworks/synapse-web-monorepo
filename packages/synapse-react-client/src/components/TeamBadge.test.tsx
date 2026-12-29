import '@/mocks/msw/server'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { PRODUCTION_ENDPOINT_CONFIG } from '@/utils/functions/getEndpoint'
import { render, screen } from '@testing-library/react'
import TeamBadge from './TeamBadge'

describe('TeamBadge', () => {
  // Portals and other apps render team badges too, so the link names synapse.org itself
  it("links the team's name to its team page on synapse.org", () => {
    render(
      <TeamBadge teamId={mockTeamData.id} teamName={mockTeamData.name} />,
      {
        wrapper: createWrapper(),
      },
    )

    expect(
      screen.getByRole('link', { name: mockTeamData.name }),
    ).toHaveAttribute(
      'href',
      `${PRODUCTION_ENDPOINT_CONFIG.PORTAL}Team:${mockTeamData.id}`,
    )
  })

  it('shows the name without a link when the link is disabled', () => {
    render(
      <TeamBadge
        teamId={mockTeamData.id}
        teamName={mockTeamData.name}
        disableHref
      />,
      { wrapper: createWrapper() },
    )

    expect(screen.getByText(mockTeamData.name)).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
