import { mockFileHandle } from '@/mocks/mock_file_handle'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_ACCESS_TOKEN } from '@/mocks/MockSynapseContext'
import { MOCK_USER_ID, MOCK_USER_NAME } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { TEAM_ID_MEMBER_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { TRUSTED_HTML_USERS_TEAM_ID } from '@/utils/SynapseConstants'
import {
  FileHandleAssociateType,
  FileHandleAssociation,
  TeamMember,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  getNbConvertEndpoint,
  getNotebookRetrievalErrorMessage,
  getStackFromRepoEndpoint,
  NOTEBOOK_ACCEPT_HEADER,
} from './nbconvert'
import { NOTEBOOK_CSS } from './notebookCss'
import NotebookPreview from './NotebookPreview'
import {
  getHtmlPreviewTooLargeText,
  MAX_HTML_PREVIEW_SIZE,
} from './previewLimits'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const NBCONVERT_ENDPOINT = getNbConvertEndpoint(
  getStackFromRepoEndpoint(REPO_ENDPOINT),
)
const PRESIGNED_URL = 'https://data.prod.sagebase.org/analysis.ipynb'
const NOTEBOOK_HTML = '<div class="cell">The notebook cells</div>'

const notebookFileHandle = {
  ...mockFileHandle,
  fileName: 'analysis.ipynb',
  contentSize: 2048,
}
const fileHandleAssociation: FileHandleAssociation = {
  associateObjectId: 'syn123',
  associateObjectType: FileHandleAssociateType.FileEntity,
  fileHandleId: notebookFileHandle.id,
}

type NbConvertRequest = { file: string | null; headers: Headers }

function mockNbConvert(
  response: () => Response = () => HttpResponse.text(NOTEBOOK_HTML),
) {
  const requests: NbConvertRequest[] = []
  server.use(
    ...getFilePreviewHandlers(REPO_ENDPOINT, [
      {
        fileHandleId: notebookFileHandle.id,
        preSignedURL: PRESIGNED_URL,
        body: '{"cells": []}',
        contentType: 'application/json',
      },
    ]),
    // The notebook's creator is on the trusted HTML users team, so its stylesheet is not sanitized away
    http.get(
      `${REPO_ENDPOINT}${TEAM_ID_MEMBER_ID(TRUSTED_HTML_USERS_TEAM_ID, MOCK_USER_ID)}`,
      () => {
        const membership: TeamMember = {
          teamId: TRUSTED_HTML_USERS_TEAM_ID.toString(),
          member: {
            userName: MOCK_USER_NAME,
            ownerId: MOCK_USER_ID.toString(),
            isIndividual: true,
          },
          isAdmin: false,
        }
        return HttpResponse.json(membership)
      },
    ),
    http.get(NBCONVERT_ENDPOINT, ({ request }) => {
      requests.push({
        file: new URL(request.url).searchParams.get('file'),
        headers: request.headers,
      })
      return response()
    }),
  )
  return requests
}

function renderNotebookPreview(
  fileHandle = notebookFileHandle,
  isAuthenticated = true,
) {
  const { wrapperFn, queryClient } = createWrapperAndQueryClient(
    isAuthenticated ? {} : { accessToken: undefined, isAuthenticated },
  )
  const result = render(
    <NotebookPreview
      fileHandle={fileHandle}
      fileHandleAssociation={fileHandleAssociation}
    />,
    { wrapper: wrapperFn },
  )
  return { ...result, queryClient }
}

async function findPreviewFrame(container: HTMLElement) {
  return waitFor(() => {
    const frame = container.querySelector('iframe')
    expect(frame).not.toBeNull()
    return frame!
  })
}

describe('NotebookPreview', () => {
  it('shows the notebook converted by nbconvert, styled like a Jupyter notebook', async () => {
    const requests = mockNbConvert()
    const { container } = renderNotebookPreview()

    const frame = await findPreviewFrame(container)
    const srcDoc = frame.getAttribute('srcdoc')!
    expect(srcDoc).toContain(NOTEBOOK_HTML)
    expect(srcDoc).toContain(`<style>${NOTEBOOK_CSS}</style>`)

    expect(requests).toHaveLength(1)
    expect(requests[0].file).toBe(PRESIGNED_URL)
    expect(requests[0].headers.get('Accept')).toBe(NOTEBOOK_ACCEPT_HEADER)
    expect(requests[0].headers.get('Authorization')).toBe(
      `Bearer ${MOCK_ACCESS_TOKEN}`,
    )
  })

  it('sends no Authorization header for an anonymous user', async () => {
    const requests = mockNbConvert()
    const { container } = renderNotebookPreview(notebookFileHandle, false)

    await findPreviewFrame(container)
    expect(requests[0].headers.has('Authorization')).toBe(false)
  })

  it.each([MAX_HTML_PREVIEW_SIZE, MAX_HTML_PREVIEW_SIZE + 1, undefined])(
    'shows the size error and converts nothing for a notebook of %s bytes',
    async contentSize => {
      const requests = mockNbConvert()
      const { queryClient } = renderNotebookPreview({
        ...notebookFileHandle,
        contentSize: contentSize as number,
      })

      expect(await screen.findByRole('alert')).toHaveTextContent(
        getHtmlPreviewTooLargeText(contentSize),
      )
      expect(queryClient.isFetching()).toBe(0)
      expect(requests).toHaveLength(0)
    },
  )

  it('shows the status text when nbconvert fails', async () => {
    mockNbConvert(
      () => new HttpResponse(null, { status: 502, statusText: 'Bad Gateway' }),
    )
    renderNotebookPreview()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      getNotebookRetrievalErrorMessage('Bad Gateway'),
    )
  })
})
