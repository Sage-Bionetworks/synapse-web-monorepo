import { http } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { handlers } from './handlers'
import { resetDiscussionMockData } from './handlers/discussionHandlers'
import { resetMockGovernanceData } from './handlers/governanceMockState'
import { resetMockTeamData } from './handlers/teamHandlers'
import { resetMockWikiData } from './handlers/wikiHandlers'

const server = setupServer(...handlers)

// Importing this module from a test file starts the server for that file. Test files that never import it
// pay nothing, because the server (and every handler fixture) is only loaded when it is needed.
//
// Requests with no matching handler fail the test instead of silently reaching the network.
// `resetHandlers` (not `restoreHandlers`) drops `server.use` overrides, so they cannot leak between tests. The mock
// data the default handlers change is restored too, so no test depends on what an earlier one wrote.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  resetDiscussionMockData()
  resetMockGovernanceData()
  resetMockTeamData()
  resetMockWikiData()
})
afterAll(() => server.close())

export { server, http }
