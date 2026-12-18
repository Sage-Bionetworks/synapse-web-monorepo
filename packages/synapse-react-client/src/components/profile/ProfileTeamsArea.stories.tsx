import { MOCK_USER_ID, MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import ProfileTeamsArea, { ProfileTeamsAreaProps } from './ProfileTeamsArea'

/** The area with its search text held the way ProfilePage holds it */
function ControlledProfileTeamsArea({
  userId,
}: Pick<ProfileTeamsAreaProps, 'userId'>) {
  const [searchText, setSearchText] = useState('')
  return (
    <ProfileTeamsArea
      userId={userId}
      searchText={searchText}
      onSearchTextChange={setSearchText}
    />
  )
}

const meta = {
  title: 'Synapse/Profile/ProfileTeamsArea',
  component: ControlledProfileTeamsArea,
  parameters: {
    stack: 'mock',
    requireLogin: true,
    withRouter: true,
  },
  args: { userId: String(MOCK_USER_ID) },
} satisfies Meta<typeof ControlledProfileTeamsArea>
export default meta
type Story = StoryObj<typeof meta>

export const Teams: Story = {}

export const NoTeams: Story = {
  args: { userId: String(MOCK_USER_ID_2) },
  parameters: {
    msw: {
      handlers: {
        userTeams: [
          http.get(`${MOCK_REPO_ORIGIN}/repo/v1/user/:userId/team/id`, () =>
            HttpResponse.json({ teamIds: [] }),
          ),
        ],
      },
    },
  },
}
