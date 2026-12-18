import { server } from '@/mocks/msw/server'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import { FILE_HANDLE_BATCH } from '@/utils/APIConstants'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import {
  BatchFileResult,
  FileHandleAssociateType,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { FileHandleLink } from './FileHandleLink'

describe('FileHandleLink', () => {
  it('renders a text link by default', () => {
    render(
      <FileHandleLink
        creatorFileHandleId="1234"
        displayValue="report.pdf"
        showDownloadIcon={false}
      />,
      { wrapper: createWrapper() },
    )

    const link = screen.getByRole('button', { name: 'report.pdf' })
    expect(link).not.toHaveClass('MuiButton-root')
  })

  it('renders an MUI button of the given variant', () => {
    render(
      <FileHandleLink
        creatorFileHandleId="1234"
        displayValue="Download Template"
        buttonVariant="outlined"
        showDownloadIcon
      />,
      { wrapper: createWrapper() },
    )

    expect(
      screen.getByRole('button', { name: 'Download Template' }),
    ).toHaveClass('MuiButton-root', 'MuiButton-outlined')
  })

  it('falls back to the file handle ID when the file batch returns no entry for the file', async () => {
    let batchRequested = false
    server.use(
      http.post(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${FILE_HANDLE_BATCH}`,
        () => {
          batchRequested = true
          const result: BatchFileResult = { requestedFiles: [] }
          return HttpResponse.json(result)
        },
      ),
    )
    render(
      <FileHandleLink
        fileHandleAssociation={{
          fileHandleId: '1234',
          associateObjectType:
            FileHandleAssociateType.DataAccessRequestAttachment,
          associateObjectId: '9100',
        }}
        showDownloadIcon={false}
      />,
      { wrapper: createWrapper() },
    )

    await vi.waitFor(() => expect(batchRequested).toBe(true))
    expect(
      await screen.findByRole('button', { name: '1234' }),
    ).toBeInTheDocument()
  })

  describe.each([
    { isAuthenticated: true, opensFile: true },
    // A signed-out visitor still holds the anonymous user's access token
    { isAuthenticated: false, opensFile: false },
  ])(
    'when isAuthenticated is $isAuthenticated',
    ({ isAuthenticated, opensFile }) => {
      it(`${opensFile ? 'opens' : 'does not open'} the file on click`, async () => {
        server.use(
          http.get(
            `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/file/v1/fileHandle/1234/url`,
            () => HttpResponse.json('https://example.com/report.pdf'),
          ),
        )
        const open = vi.spyOn(window, 'open').mockReturnValue(null)
        onTestFinished(() => open.mockRestore())
        const { wrapperFn, queryClient } = createWrapperAndQueryClient({
          isAuthenticated,
        })
        render(
          <FileHandleLink
            creatorFileHandleId="1234"
            displayValue="report.pdf"
            showDownloadIcon={false}
          />,
          { wrapper: wrapperFn },
        )

        await userEvent.click(
          screen.getByRole('button', { name: 'report.pdf' }),
        )

        if (opensFile) {
          await waitFor(() =>
            expect(open).toHaveBeenCalledWith(
              'https://example.com/report.pdf',
              '_blank',
            ),
          )
        } else {
          // The click starts no request for the file's URL
          expect(queryClient.getMutationCache().getAll()).toEqual([])
        }
      })
    },
  )
})
