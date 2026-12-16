import {
  createMockUploadTaskBundle,
  MOCK_CURATION_TASK_ID,
} from '@/mocks/curation/mockCurationTask'
import {
  getCurationTaskHandlers,
  getTaskRunHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { BACK_TO_ALL_TASKS_LABEL } from '../utils/constants'
import { getSubmitToTaskPath, getTaskRunsPath } from './taskRunPaths'
import { getTaskRunRoutes } from './taskRunRoutes'

const EXIT_PATH = '/TaskRuns'

beforeEach(() => {
  server.use(
    ...getCurationTaskHandlers({ bundle: createMockUploadTaskBundle() }),
    ...getTaskRunHandlers(),
  )
})

describe('getTaskRunRoutes', () => {
  it.each([
    ["a task's runs", getTaskRunsPath(MOCK_CURATION_TASK_ID)],
    ['the submit page', getSubmitToTaskPath(MOCK_CURATION_TASK_ID)],
  ])('goes back from %s to the path its host gives', async (_, path) => {
    const router = createMemoryRouter(
      [
        { path: EXIT_PATH, element: <div>Exit</div> },
        ...getTaskRunRoutes(EXIT_PATH),
      ],
      { initialEntries: [path] },
    )
    render(<RouterProvider router={router} />, { wrapper: createWrapper() })
    const user = userEvent.setup()

    // call under test
    await user.click(
      await screen.findByRole('button', { name: BACK_TO_ALL_TASKS_LABEL }),
    )

    expect(router.state.location.pathname).toBe(EXIT_PATH)
  })
})
