import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import ProjectStatisticsDialog, {
  CLOSE_BUTTON_TEXT,
  PROJECT_STATISTICS_TITLE,
} from './ProjectStatisticsDialog'

vi.mock(import('@/components/Plot/Plot'), () => ({
  default: () => <figure aria-label="statistics plot" />,
}))

describe('ProjectStatisticsDialog', () => {
  it('requests upload and download statistics for the project', async () => {
    const statisticsRequest = vi.fn()
    server.use(
      http.post(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/statistics`,
        async ({ request }) => {
          statisticsRequest(await request.json())
          return HttpResponse.json({
            objectId: 'syn50',
            fileDownloads: {
              months: [
                {
                  rangeStart: '2026-01-01',
                  rangeEnd: '2026-02-01',
                  filesCount: 3,
                  usersCount: 1,
                },
              ],
            },
          })
        },
      ),
    )
    const onClose = vi.fn()
    render(
      <ProjectStatisticsDialog open onClose={onClose} projectId="syn50" />,
      {
        wrapper: createWrapper(),
      },
    )

    expect(
      screen.getByRole('dialog', { name: PROJECT_STATISTICS_TITLE }),
    ).toBeInTheDocument()
    await screen.findByRole('figure', { name: 'statistics plot' })
    expect(statisticsRequest).toHaveBeenCalledWith({
      concreteType:
        'org.sagebionetworks.repo.model.statistics.ProjectFilesStatisticsRequest',
      objectId: 'syn50',
      fileDownloads: true,
      fileUploads: true,
    })
    await userEvent.click(
      screen.getByRole('button', { name: CLOSE_BUTTON_TEXT }),
    )
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })
})
