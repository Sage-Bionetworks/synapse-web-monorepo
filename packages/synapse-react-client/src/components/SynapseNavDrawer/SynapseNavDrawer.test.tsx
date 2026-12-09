import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { createMockTaskBundle } from '@/mocks/curation/mockCurationTask'
import { mockSubmittedSubmission } from '@/mocks/dataaccess/MockSubmission'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  mockUserBundle,
} from '@/mocks/user/mock_user_profile'
import { useGetCurationTasksInfinite } from '@/synapse-queries/curation/task/useCurationTask'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { MemoryRouter } from 'react-router'
import { SynapseContextType } from '@/utils/context/SynapseContext'
import {
  SubmissionSearchResult,
  SubmissionState,
} from '@sage-bionetworks/synapse-types'
import { render, screen, within } from '@testing-library/react'
import { SynapseClient } from '../../index'
import { SynapseNavDrawer, SynapseNavDrawerProps } from './SynapseNavDrawer'

vi.mock('@/synapse-queries/curation/task/useCurationTask')

const defaultProps: SynapseNavDrawerProps = {
  initIsOpen: false,
}

const mockUseGetCurationTasksInfinite = vi.mocked(useGetCurationTasksInfinite)

// Helper to mock curation tasks response
const createMockCurationTasksResponse = (taskCount: number = 0) => ({
  pages:
    taskCount > 0
      ? [
          {
            bundlePage: Array.from({ length: taskCount }, (_, i) =>
              createMockTaskBundle({
                taskId: i,
                assigneePrincipalId: MOCK_USER_ID.toString(),
              }),
            ),
          },
        ]
      : [{ bundlePage: [] }],
})

function renderComponent(wrapperProps?: Partial<SynapseContextType>) {
  render(
    <MemoryRouter>
      <SynapseNavDrawer {...defaultProps} />
    </MemoryRouter>,
    { wrapper: createWrapper(wrapperProps) },
  )
}

const numFilesInDownloadList = 10

// Helper to set up default curation tasks mock
const setupDefaultCurationTasksMock = (taskCount: number = 0) => {
  mockUseGetCurationTasksInfinite.mockReturnValue({
    data: createMockCurationTasksResponse(taskCount),
    hasNextPage: false,
    fetchNextPage: vi.fn(),
    isFetchingNextPage: false,
    isLoading: false,
  } as any)
}

vi.spyOn(SynapseClient, 'getDownloadListStatistics').mockResolvedValue({
  concreteType:
    'org.sagebionetworks.repo.model.download.FilesStatisticsResponse',
  totalNumberOfFiles: numFilesInDownloadList,
  numberOfFilesAvailableForDownload: 5,
  numberOfFilesAvailableForDownloadAndEligibleForPackaging: 4,
  numberOfFilesRequiringAction: 5,
  sumOfFileSizesAvailableForDownload: 1561981,
})

const openSubmissions: SubmissionSearchResult[] = [
  {
    id: mockSubmittedSubmission.id,
    createdOn: mockSubmittedSubmission.submittedOn,
    modifiedOn: mockSubmittedSubmission.submittedOn,
    accessRequirementId: `${mockManagedACTAccessRequirement.id}`,
    accessRequirementVersion: `${mockManagedACTAccessRequirement.versionNumber}`,
    accessRequirementName: mockManagedACTAccessRequirement.name,
    accessRequirementReviewerIds: [MOCK_USER_ID.toString()],
    submitterId: MOCK_USER_ID_2.toString(),
    accessorChanges: [],
    state: SubmissionState.SUBMITTED,
  },
]

vi.spyOn(SynapseClient, 'searchAccessSubmission').mockResolvedValue({
  results: openSubmissions,
})

const mockGetUserBundle = vi.spyOn(SynapseClient, 'getMyUserBundle')

describe('SynapseNavDrawer tests', () => {
  beforeEach(() => {
    // Default mock: no curation tasks assigned
    setupDefaultCurationTasksMock(0)
  })

  it('Shows logged-out user items', async () => {
    renderComponent({
      isAuthenticated: false,
    })

    const buttonGroups = await screen.findAllByRole('list')
    expect(buttonGroups).toHaveLength(2)

    const topButtonGroup = buttonGroups[0]
    const bottomButtonGroup = buttonGroups[1]

    await within(topButtonGroup).findByLabelText('Search')
    expect(screen.queryByLabelText('Projects')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Favorites')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Teams')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Challenges')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Download List')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Trash Can')).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText('Data Access Management'),
    ).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Curator Dashboard')).not.toBeInTheDocument()

    await within(bottomButtonGroup).findByLabelText('Sign in')
    await within(bottomButtonGroup).findByLabelText('Help')
    expect(screen.queryByLabelText('Your Account')).not.toBeInTheDocument()
  })

  it('Shows Synapse Nav Drawer with logged in user items', async () => {
    mockGetUserBundle.mockResolvedValue({
      ...mockUserBundle,
      isARReviewer: false,
    })

    renderComponent()

    const buttonGroups = await screen.findAllByRole('list')
    expect(buttonGroups).toHaveLength(2)

    const topButtonGroup = buttonGroups[0]
    const bottomButtonGroup = buttonGroups[1]

    await within(topButtonGroup).findByLabelText('Projects')
    await within(topButtonGroup).findByLabelText('Favorites')
    await within(topButtonGroup).findByLabelText('Teams')
    await within(topButtonGroup).findByLabelText('Challenges')
    const downloadCartButton =
      await within(topButtonGroup).findByLabelText('Download List')
    await within(downloadCartButton).findByText(`${numFilesInDownloadList}`)
    await within(topButtonGroup).findByLabelText('Trash Can')
    await within(topButtonGroup).findByLabelText('Search')
    expect(
      screen.queryByLabelText('Data Access Management'),
    ).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Curator Dashboard')).not.toBeInTheDocument()

    await within(bottomButtonGroup).findByLabelText('Your Account')
    await within(bottomButtonGroup).findByLabelText('Help')
    expect(screen.queryByLabelText('Sign in')).not.toBeInTheDocument()
  })

  it('links to the pages of the host app', async () => {
    renderComponent()

    expect(screen.getByRole('link', { name: 'Synapse Home' })).toHaveAttribute(
      'href',
      '/Home:x',
    )
    const trash = await screen.findByLabelText('Trash Can')
    expect(trash.closest('a')).toHaveAttribute('href', '/Trash:0')
    const search = await screen.findByLabelText('Search')
    expect(search.closest('a')).toHaveAttribute('href', '/SearchV2:default')
  })

  it('Shows the data access button for AR reviewers', async () => {
    mockGetUserBundle.mockResolvedValue({
      ...mockUserBundle,
      isARReviewer: true,
    })

    renderComponent()

    const buttonGroups = await screen.findAllByRole('list')
    expect(buttonGroups).toHaveLength(2)

    const topButtonGroup = buttonGroups[0]
    const bottomButtonGroup = buttonGroups[1]

    await within(topButtonGroup).findByLabelText('Projects')
    await within(topButtonGroup).findByLabelText('Favorites')
    await within(topButtonGroup).findByLabelText('Teams')
    await within(topButtonGroup).findByLabelText('Challenges')
    const downloadCartButton =
      await within(topButtonGroup).findByLabelText('Download List')
    await within(downloadCartButton).findByText(`${numFilesInDownloadList}`)
    await within(topButtonGroup).findByLabelText('Trash Can')
    await within(topButtonGroup).findByLabelText('Search')

    // Data access management button should appear with a count of the number of open submissions
    const dataAccessButton = await within(topButtonGroup).findByLabelText(
      'Data Access Management',
    )
    within(dataAccessButton).findByText(openSubmissions.length.toString())
    expect(screen.queryByLabelText('Curator Dashboard')).not.toBeInTheDocument()

    await within(bottomButtonGroup).findByLabelText('Your Account')
    await within(bottomButtonGroup).findByLabelText('Help')
    expect(screen.queryByLabelText('Sign in')).not.toBeInTheDocument()
  })

  it('Shows Curator Dashboard button when user has curation tasks assigned', async () => {
    mockGetUserBundle.mockResolvedValue({
      ...mockUserBundle,
      isARReviewer: false,
    })

    // Mock curation tasks assigned to the user
    setupDefaultCurationTasksMock(2)

    renderComponent()

    const buttonGroups = await screen.findAllByRole('list')
    expect(buttonGroups).toHaveLength(2)

    const topButtonGroup = buttonGroups[0]

    await within(topButtonGroup).findByLabelText('Projects')
    await within(topButtonGroup).findByLabelText('Curator Dashboard')
    await within(topButtonGroup).findByLabelText('Favorites')
    await within(topButtonGroup).findByLabelText('Teams')
    await within(topButtonGroup).findByLabelText('Challenges')
    await within(topButtonGroup).findByLabelText('Download List')
    await within(topButtonGroup).findByLabelText('Trash Can')
    await within(topButtonGroup).findByLabelText('Search')
    expect(
      screen.queryByLabelText('Data Access Management'),
    ).not.toBeInTheDocument()
  })
})
