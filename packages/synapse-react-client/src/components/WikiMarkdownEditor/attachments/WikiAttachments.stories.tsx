import {
  mockDucTemplateFileHandle,
  mockFileHandle,
  mockPreviewFileHandle,
} from '@/mocks/mock_file_handle'
import { getFileHandlers } from '@/mocks/msw/handlers/fileHandlers'
import { FILE, WIKI_OBJECT_TYPE } from '@/utils/APIConstants'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Stack, Typography } from '@mui/material'
import {
  FileHandle,
  FileHandleResults,
  ObjectType,
} from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpHandler, HttpResponse } from 'msw'
import { useState } from 'react'
import { fn } from 'storybook/test'
import { useWikiAttachmentFileHandles } from './useWikiAttachmentFileHandles'
import { WikiAttachmentsList } from './WikiAttachmentsList'
import { WikiAttachmentUpload } from './WikiAttachmentUpload'
import { validateWikiImageFile } from './wikiAttachmentFileValidation'

function getAttachmentHandlesHandlers(list: FileHandle[]): HttpHandler[] {
  return [
    http.get(
      `${MOCK_REPO_ORIGIN}${WIKI_OBJECT_TYPE(ObjectType.ENTITY)}/:ownerId/wiki2/:wikiId/attachmenthandles`,
      () => HttpResponse.json<FileHandleResults>({ list }),
    ),
  ]
}

const handlers: Record<string, HttpHandler[]> = {
  attachments: getAttachmentHandlesHandlers([
    mockFileHandle,
    mockPreviewFileHandle,
    mockDucTemplateFileHandle,
  ]),
  file: getFileHandlers(MOCK_REPO_ORIGIN),
}

const meta = {
  title: 'Synapse/WikiMarkdownEditor/Attachments',
  component: WikiAttachmentsList,
  parameters: { stack: 'mock', msw: { handlers } },
  args: {
    wikiPage: {
      ownerObjectType: ObjectType.ENTITY,
      ownerObjectId: 'syn123',
      wikiPageId: '456',
    },
    pendingRemovedIds: [],
    onSelect: fn(),
    onRemove: fn(),
  },
  render: function Render(args) {
    const [selectedFileName, setSelectedFileName] = useState(
      args.selectedFileName,
    )
    const [removedIds, setRemovedIds] = useState(args.pendingRemovedIds)
    const { fileNames } = useWikiAttachmentFileHandles({
      wikiPage: args.wikiPage,
      pendingRemovedIds: removedIds,
    })
    const shownFileName = selectedFileName ?? fileNames[0]
    return (
      <Stack sx={{ gap: 2 }}>
        <WikiAttachmentsList
          {...args}
          pendingRemovedIds={removedIds}
          selectedFileName={shownFileName}
          onSelect={fileName => {
            args.onSelect(fileName)
            setSelectedFileName(fileName)
          }}
          onRemove={ids => {
            args.onRemove(ids)
            setRemovedIds(current => [...current, ...ids])
          }}
        />
        <Typography variant="body2">
          Selected: {shownFileName ?? 'none'}
        </Typography>
      </Stack>
    )
  },
} satisfies Meta<typeof WikiAttachmentsList>

export default meta
type Story = StoryObj<typeof meta>

export const AttachmentsList: Story = {}

export const NoAttachments: Story = {
  parameters: {
    msw: {
      handlers: { attachments: getAttachmentHandlesHandlers([]) },
    },
  },
}

export const Upload: StoryObj<typeof WikiAttachmentUpload> = {
  args: { onUploaded: fn() },
  render: args => <WikiAttachmentUpload {...args} />,
}

export const ImageUpload: StoryObj<typeof WikiAttachmentUpload> = {
  args: {
    onUploaded: fn(),
    buttonText: 'Upload',
    accept: 'image/*',
    validateFile: validateWikiImageFile,
  },
  render: args => <WikiAttachmentUpload {...args} />,
}

export const UploadFails: StoryObj<typeof WikiAttachmentUpload> = {
  ...Upload,
  parameters: {
    msw: {
      handlers: {
        file: [
          http.post(`${MOCK_REPO_ORIGIN}${FILE}/file/multipart`, () =>
            HttpResponse.json(
              { reason: 'The project storage limit has been exceeded.' },
              { status: 400 },
            ),
          ),
        ],
      },
    },
  },
}
