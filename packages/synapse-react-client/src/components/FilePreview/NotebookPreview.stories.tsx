import { mockFileHandle } from '@/mocks/mock_file_handle'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { MOCK_USER_NAME } from '@/mocks/user/mock_user_profile'
import { TEAM_ID_MEMBER_ID } from '@/utils/APIConstants'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { TRUSTED_HTML_USERS_TEAM_ID } from '@/utils/SynapseConstants'
import {
  FileHandleAssociateType,
  TeamMember,
} from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpHandler, HttpResponse } from 'msw'
import { getNbConvertEndpoint, getStackFromRepoEndpoint } from './nbconvert'
import NotebookPreview from './NotebookPreview'
import { MAX_HTML_PREVIEW_SIZE } from './previewLimits'

const PRESIGNED_URL = 'https://mock-data.sagebase.org/analysis.ipynb'
const NBCONVERT_ENDPOINT = getNbConvertEndpoint(
  getStackFromRepoEndpoint(MOCK_REPO_ORIGIN),
)
const NOTEBOOK_HTML = `
<div class="cell border-box-sizing code_cell rendered">
  <div class="input">
    <div class="prompt input_prompt">In&nbsp;[1]:</div>
    <div class="inner_cell"><div class="input_area"><pre>print("Hello, Synapse")</pre></div></div>
  </div>
  <div class="output_wrapper"><div class="output"><div class="output_area">
    <div class="prompt"></div>
    <div class="output_subarea output_stream output_stdout output_text"><pre>Hello, Synapse</pre></div>
  </div></div></div>
</div>`

const fileHandle = {
  ...mockFileHandle,
  fileName: 'analysis.ipynb',
  contentType: 'application/x-ipynb+json',
  contentSize: 2048,
}

function getHandlers(
  nbconvertResponse: () => Response,
): Record<string, HttpHandler[]> {
  return {
    file: getFilePreviewHandlers(MOCK_REPO_ORIGIN, [
      {
        fileHandleId: fileHandle.id,
        preSignedURL: PRESIGNED_URL,
        body: '{"cells": []}',
        contentType: 'application/x-ipynb+json',
      },
    ]),
    nbconvert: [http.get(NBCONVERT_ENDPOINT, nbconvertResponse)],
    // A trusted creator's preview keeps the notebook stylesheet, which sanitizing would remove
    trustedCreator: [
      http.get(
        `${MOCK_REPO_ORIGIN}${TEAM_ID_MEMBER_ID(TRUSTED_HTML_USERS_TEAM_ID, fileHandle.createdBy)}`,
        () => {
          const membership: TeamMember = {
            teamId: TRUSTED_HTML_USERS_TEAM_ID.toString(),
            member: {
              ownerId: fileHandle.createdBy,
              userName: MOCK_USER_NAME,
              isIndividual: true,
            },
            isAdmin: false,
          }
          return HttpResponse.json(membership)
        },
      ),
    ],
  }
}

const meta = {
  title: 'Synapse/FilePreview/NotebookPreview',
  component: NotebookPreview,
  parameters: {
    stack: 'mock',
    msw: { handlers: getHandlers(() => HttpResponse.html(NOTEBOOK_HTML)) },
  },
  args: {
    fileHandle,
    fileHandleAssociation: {
      associateObjectId: 'syn123',
      associateObjectType: FileHandleAssociateType.FileEntity,
      fileHandleId: fileHandle.id,
    },
  },
} satisfies Meta<typeof NotebookPreview>
export default meta
type Story = StoryObj<typeof meta>

export const Notebook: Story = {}

export const TooLarge: Story = {
  args: {
    fileHandle: { ...fileHandle, contentSize: MAX_HTML_PREVIEW_SIZE },
  },
}

export const ConversionFailed: Story = {
  parameters: {
    msw: {
      handlers: getHandlers(
        () =>
          new HttpResponse(null, { status: 502, statusText: 'Bad Gateway' }),
      ),
    },
  },
}
