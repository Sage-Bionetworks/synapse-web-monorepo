import { SynapseTestContext } from '@/mocks/MockSynapseContext'
import { getFileHandlers } from '@/mocks/msw/handlers/fileHandlers'
import { server } from '@/mocks/msw/server'
import { registerSynapseHomepageMockQueries } from '@/mocks/query/mockHomepageQueryResultData'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { act, render } from '@testing-library/react'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import { MemoryRouter } from 'react-router'
import { SynapseHomepageV2 } from './SynapseHomepageV2'

describe('SynapseHomepageV2 Snapshot test', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    server.use(...getFileHandlers(MOCK_REPO_ORIGIN))
    registerSynapseHomepageMockQueries()
  })
  it('Basic home page', () => {
    const { container } = render(
      <SynapseTestContext>
        <MemoryRouter>
          <SynapseHomepageV2 />
        </MemoryRouter>
      </SynapseTestContext>,
    )
    act(() => {
      mockAllIsIntersecting(true)
    })
    expect(container).toMatchSnapshot()
  })
})
