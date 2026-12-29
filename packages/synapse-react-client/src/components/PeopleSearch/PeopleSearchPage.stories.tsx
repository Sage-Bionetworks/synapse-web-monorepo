import { getUserProfileHandlers } from '@/mocks/msw/handlers/userProfileHandlers'
import { USER_GROUP_HEADERS } from '@/utils/APIConstants'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import PeopleSearchPage from './PeopleSearchPage'

const meta = {
  title: 'Synapse/PeopleSearch/PeopleSearchPage',
  component: PeopleSearchPage,
  parameters: {
    stack: 'mock',
    withRouter: true,
  },
  args: { place: { searchTerm: '', start: 0 } },
} satisfies Meta<typeof PeopleSearchPage>
export default meta
type Story = StoryObj<typeof meta>

export const Results: Story = {}

export const NoPeopleFound: Story = {
  args: { place: { searchTerm: 'no such person', start: 0 } },
  parameters: {
    msw: {
      handlers: {
        userProfile: [
          http.get(`${MOCK_REPO_ORIGIN}${USER_GROUP_HEADERS}`, () =>
            HttpResponse.json({ children: [] }),
          ),
          ...getUserProfileHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

export const SearchError: Story = {
  parameters: {
    msw: {
      handlers: {
        userProfile: [
          http.get(`${MOCK_REPO_ORIGIN}${USER_GROUP_HEADERS}`, () =>
            HttpResponse.json(
              { reason: 'The search could not be completed.' },
              { status: 500 },
            ),
          ),
          ...getUserProfileHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}
