import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_NAME_2,
} from '@/mocks/user/mock_user_profile'
import { parsePlaceUrl } from '@/utils/places/PlaceUrl'
import { parseProfilePlaceToken } from '@/utils/places/ProfilePlaceToken'
import { Meta, StoryObj } from '@storybook/react-vite'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import ProfilePage from './ProfilePage'

// Shows the place the story's router is at, so the page's navigations change what it shows
function ProfileRoute() {
  const { pathname } = useLocation()
  const place = parseProfilePlaceToken(parsePlaceUrl(pathname)?.token ?? '')
  return <ProfilePage place={place} />
}

type ProfilePageStoryArgs = {
  /** The `Profile:` place the page opens at */
  path: string
}

const meta = {
  title: 'Synapse/Profile/ProfilePage',
  parameters: { stack: 'mock' },
  render: ({ path }) => (
    <MemoryRouter key={path} initialEntries={[path]}>
      <Routes>
        <Route path="*" element={<ProfileRoute />} />
      </Routes>
    </MemoryRouter>
  ),
} satisfies Meta<ProfilePageStoryArgs>
export default meta
type Story = StoryObj<typeof meta>

export const OwnProfile: Story = {
  args: { path: '/Profile:v/profile' },
}

export const OwnProjects: Story = {
  args: { path: `/Profile:${MOCK_USER_ID}/projects/all` },
}

export const OwnTeams: Story = {
  args: { path: `/Profile:${MOCK_USER_ID}/teams` },
}

export const OwnChallenges: Story = {
  args: { path: `/Profile:${MOCK_USER_ID}/challenges` },
}

export const OwnFavorites: Story = {
  args: { path: `/Profile:${MOCK_USER_ID}/favorites` },
}

export const AnotherUsersProfile: Story = {
  args: { path: `/Profile:${MOCK_USER_ID_2}/projects` },
}

export const ByUsername: Story = {
  args: { path: `/Profile:${MOCK_USER_NAME_2}` },
}
