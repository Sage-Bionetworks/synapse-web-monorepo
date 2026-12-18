import mockFileEntityData from '@/mocks/entity/mockFileEntity'
import { MOCK_FILE_HANDLE_ID } from '@/mocks/mock_file_handle'
import { server } from '@/mocks/msw/server'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  BatchFileResult,
  FileHandle,
  FileHandleAssociateType,
  FileHandleAssociation,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MockInstance } from 'vitest'
import * as CodePreviewModule from './CodePreview'
import * as DelimitedTextPreviewModule from './DelimitedTextPreview'
import FileHandleContentRenderer from './FileHandleContentRenderer'
import * as HtmlPreviewModule from './HtmlPreview/HtmlPreview'
import * as ImagePreviewModule from './ImagePreview'
import * as MarkdownPreviewModule from './MarkdownPreview'
import * as NotebookPreviewModule from './NotebookPreview'
import * as PdfPreviewModule from './PdfPreview'
import {
  getHtmlPreviewTooLargeText,
  MAX_HTML_PREVIEW_SIZE,
} from './previewLimits'
import { PreviewRendererType } from './PreviewRendererType'
import * as TextPreviewModule from './TextPreview'
import * as TiffPreviewModule from './TiffPreview'
import * as VideoPreviewModule from './VideoPreview'

function mockRenderer(module: { default: unknown }, name: string) {
  return vi
    .spyOn(module as { default: () => unknown }, 'default')
    .mockImplementation(() => <div>{name}</div>)
}

const renderers = {
  TextPreview: mockRenderer(TextPreviewModule, 'TextPreview'),
  CodePreview: mockRenderer(CodePreviewModule, 'CodePreview'),
  MarkdownPreview: mockRenderer(MarkdownPreviewModule, 'MarkdownPreview'),
  DelimitedTextPreview: mockRenderer(
    DelimitedTextPreviewModule,
    'DelimitedTextPreview',
  ),
  ImagePreview: mockRenderer(ImagePreviewModule, 'ImagePreview'),
  TiffPreview: mockRenderer(TiffPreviewModule, 'TiffPreview'),
  VideoPreview: mockRenderer(VideoPreviewModule, 'VideoPreview'),
  HtmlPreview: mockRenderer(HtmlPreviewModule, 'HtmlPreview'),
  NotebookPreview: mockRenderer(NotebookPreviewModule, 'NotebookPreview'),
  PdfPreview: mockRenderer(PdfPreviewModule, 'PdfPreview'),
} satisfies Record<string, MockInstance>

type RendererName = keyof typeof renderers

// A Record so that a new PreviewRendererType fails type-checking until the dispatcher and this table handle it
const expectedRenderers: Record<
  PreviewRendererType,
  { renderer: RendererName; extraProps?: object } | null
> = {
  [PreviewRendererType.PLAINTEXT]: { renderer: 'TextPreview' },
  [PreviewRendererType.ZIP]: { renderer: 'TextPreview' },
  [PreviewRendererType.CODE]: { renderer: 'CodePreview' },
  [PreviewRendererType.MARKDOWN]: { renderer: 'MarkdownPreview' },
  [PreviewRendererType.CSV]: {
    renderer: 'DelimitedTextPreview',
    extraProps: { delimiter: ',' },
  },
  [PreviewRendererType.TAB]: {
    renderer: 'DelimitedTextPreview',
    extraProps: { delimiter: '\t' },
  },
  [PreviewRendererType.IMAGE]: { renderer: 'ImagePreview' },
  [PreviewRendererType.TIFF]: { renderer: 'TiffPreview' },
  [PreviewRendererType.VIDEO]: { renderer: 'VideoPreview' },
  // HTML is downloaded by the dispatcher, then rendered by HtmlPreview
  [PreviewRendererType.HTML]: { renderer: 'HtmlPreview' },
  [PreviewRendererType.IPYNB]: { renderer: 'NotebookPreview' },
  [PreviewRendererType.PDF]: { renderer: 'PdfPreview' },
  [PreviewRendererType.NONE]: null,
}

const PRESIGNED_URL = 'https://mock-bucket.s3.amazonaws.com/file'

const fileHandle: FileHandle = {
  id: MOCK_FILE_HANDLE_ID,
  fileName: 'test.html',
  contentSize: 100,
  contentType: 'text/html',
  etag: '',
  createdBy: '',
  createdOn: '',
  concreteType: 'org.sagebionetworks.repo.model.file.S3FileHandle',
  storageLocationId: 0,
  modifiedOn: '',
  status: 'AVAILABLE',
}
const fileHandleAssociation: FileHandleAssociation = {
  fileHandleId: fileHandle.id,
  associateObjectId: mockFileEntityData.id,
  associateObjectType: FileHandleAssociateType.FileEntity,
}

function renderComponent(
  previewType: PreviewRendererType,
  fileHandleToRender: FileHandle = fileHandle,
) {
  const { wrapperFn, queryClient } = createWrapperAndQueryClient({
    withErrorBoundary: true,
  })
  const result = render(
    <FileHandleContentRenderer
      fileHandle={fileHandleToRender}
      fileHandleAssociation={fileHandleAssociation}
      previewType={previewType}
      entityName="My file"
    />,
    { wrapper: wrapperFn },
  )
  return { ...result, queryClient }
}

describe('FileHandleContentRenderer', () => {
  const onGetPresignedUrl = vi.fn<() => void>()

  beforeEach(() => {
    onGetPresignedUrl.mockClear()
    server.use(
      http.post(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/file/v1/fileHandle/batch`,
        () => {
          onGetPresignedUrl()
          const result: BatchFileResult = {
            requestedFiles: [
              {
                fileHandleId: MOCK_FILE_HANDLE_ID,
                preSignedURL: PRESIGNED_URL,
              },
            ],
          }
          return HttpResponse.json(result, { status: 200 })
        },
      ),
      http.get(PRESIGNED_URL, () => HttpResponse.text('<p>file contents</p>')),
    )
  })

  it.each(Object.entries(expectedRenderers))(
    'renders a %s preview with its renderer',
    async (previewType, expected) => {
      const { container, queryClient } = renderComponent(
        previewType as PreviewRendererType,
      )

      if (expected == null) {
        await waitFor(() => expect(container).toBeEmptyDOMElement())
        Object.values(renderers).forEach(renderer =>
          expect(renderer).not.toHaveBeenCalled(),
        )
        return
      }

      await screen.findByText(expected.renderer)
      const renderer = renderers[expected.renderer]
      if (expected.renderer === 'HtmlPreview') {
        expect(renderer).toHaveBeenRenderedWithProps({
          rawHtml: '<p>file contents</p>',
          createdByUserId: fileHandle.createdBy,
        })
      } else {
        expect(renderer).toHaveBeenRenderedWithProps({
          fileHandle,
          fileHandleAssociation,
          entityName: 'My file',
          ...expected.extraProps,
        })
        // Every renderer other than HTML downloads the file itself
        expect(queryClient.isFetching()).toBe(0)
        expect(onGetPresignedUrl).not.toHaveBeenCalled()
      }
      Object.entries(renderers)
        .filter(([name]) => name !== expected.renderer)
        .forEach(([, otherRenderer]) =>
          expect(otherRenderer).not.toHaveBeenCalled(),
        )
    },
  )

  it.each([MAX_HTML_PREVIEW_SIZE, MAX_HTML_PREVIEW_SIZE + 1, undefined])(
    'does not download HTML of %s bytes, over the maximum preview size or unknown',
    async contentSize => {
      const { queryClient } = renderComponent(PreviewRendererType.HTML, {
        ...fileHandle,
        contentSize: contentSize as number,
      })

      expect(await screen.findByRole('alert')).toHaveTextContent(
        getHtmlPreviewTooLargeText(contentSize),
      )
      expect(queryClient.isFetching()).toBe(0)
      expect(onGetPresignedUrl).not.toHaveBeenCalled()
      expect(renderers.HtmlPreview).not.toHaveBeenCalled()
    },
  )
})
