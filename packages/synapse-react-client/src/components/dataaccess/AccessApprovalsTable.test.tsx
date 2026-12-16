import {
  mockAccessApprovalSearchResult2,
  mockApprovalSearchResponse,
} from '@/mocks/MockAccessApprovals'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
  STACK_MAP,
} from '@/utils/functions/getEndpoint'
import {
  AccessApprovalSearchRequest,
  AccessApprovalSearchResponse,
  AccessApprovalSearchResult,
} from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  AccessApprovalsTable,
  AccessApprovalsTableProps,
} from './AccessApprovalsTable'

const page2: AccessApprovalSearchResult[] = [mockAccessApprovalSearchResult2]

function renderComponent(props: AccessApprovalsTableProps) {
  render(<AccessApprovalsTable {...props} />, {
    wrapper: createWrapper(),
  })
}

describe('AccessApprovalsTable tests', () => {
  beforeEach(() => {
    // Another stack's portal, so that a link to production's portal fails; the repo stays the mocked one
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = {
      ...STACK_MAP.production,
      PORTAL: STACK_MAP.staging.PORTAL,
    }
    server.use(
      http.post<never, AccessApprovalSearchRequest>(
        `${getEndpoint(
          BackendDestinationEnum.REPO_ENDPOINT,
        )}/repo/v1/accessApproval/search`,
        async ({ request }) => {
          const requestBody = await request.json()
          let responseBody: AccessApprovalSearchResponse = {
            results: mockApprovalSearchResponse.results,
            nextPageToken: mockApprovalSearchResponse.nextPageToken,
          }

          if (requestBody.nextPageToken) {
            responseBody = {
              results: page2,
              nextPageToken: undefined,
            }
          }
          return HttpResponse.json(responseBody, { status: 200 })
        },
      ),
    )
  })
  afterEach(() => {
    vi.clearAllMocks()
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
  })

  it('Renders all fields', async () => {
    renderComponent({
      accessorId: MOCK_USER_ID.toString(),
    })

    await screen.findByText('AR ID')
    await screen.findByText('Access Requirement Name')
    await screen.findByText('Submitter')
    await screen.findByText('Status')
    await screen.findByText('Modified Date')
    await screen.findByText('Expires')
  })

  it('Renders first page of data, linking each AR to its page on the current stack', async () => {
    renderComponent({
      accessorId: MOCK_USER_ID.toString(),
    })

    const { accessRequirementId } = mockApprovalSearchResponse.results[0]
    expect(
      await screen.findByRole('link', { name: accessRequirementId }),
    ).toHaveAttribute(
      'href',
      `https://staging.synapse.org/AccessRequirement:AR_ID=${accessRequirementId}`,
    )
  })

  it('pagination works', async () => {
    renderComponent({
      accessorId: MOCK_USER_ID.toString(),
    })
    const showMoreButton = await screen.findByRole('button', {
      name: 'Show More',
    })
    await userEvent.click(showMoreButton)
    await screen.findByText(page2[0].accessRequirementId)
  })
})
