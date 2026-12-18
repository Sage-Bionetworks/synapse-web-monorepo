import { MOCK_FILE_ENTITY_ID } from '@/mocks/entity/mockFileEntity'
import { mockFileHandle } from '@/mocks/mock_file_handle'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { FileHandle } from '@sage-bionetworks/synapse-types'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import { http, HttpResponse } from 'msw'
import SynapseImage, {
  getSynapseImageStyle,
  MAX_SCALED_IMAGE_WIDTH,
  SynapseImageProps,
} from './SynapseImage'
import styles from './SynapseImage.module.scss'

const WIKI_ID = '128'
const FILE_NAME = 'figure.png'
const ALT_TEXT = 'A figure'
const PRESIGNED_URL = 'https://data.prod.sagebase.org/figure.png'
const attachments: FileHandle[] = [
  { ...mockFileHandle, id: '1001', fileName: FILE_NAME },
]

/**
 * Brings the image into view, which is when it loads, and returns it.
 * Found by its alt text, which also finds a scaled image that is hidden until it loads; without alt text, by its role.
 */
function findImage(altText?: string) {
  return waitFor(() => {
    act(() => mockAllIsIntersecting(true))
    return altText
      ? screen.getByAltText(altText)
      : screen.getByRole('presentation')
  })
}

function renderAttachedImage(params: Partial<SynapseImageProps['params']>) {
  render(
    <SynapseImage
      wikiId={WIKI_ID}
      fileName={FILE_NAME}
      fileResults={attachments}
      params={{ altText: ALT_TEXT, ...params }}
    />,
    { wrapper: createWrapper() },
  )
  return findImage(ALT_TEXT)
}

function loadImage(image: HTMLElement, naturalWidth: number) {
  Object.defineProperty(image, 'naturalWidth', { value: naturalWidth })
  fireEvent.load(image)
}

describe('SynapseImage', () => {
  beforeEach(() => {
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/file/v1/file/:id`,
        () => HttpResponse.json(PRESIGNED_URL),
      ),
    )
  })

  it('shows the attachment named by fileName', async () => {
    const image = await renderAttachedImage({})
    expect(image).toHaveAttribute('src', PRESIGNED_URL)
  })

  it('reports an attachment the wiki does not have', async () => {
    render(
      <SynapseImage
        wikiId={WIKI_ID}
        fileName="missing.png"
        fileResults={attachments}
        params={{}}
      />,
      { wrapper: createWrapper() },
    )
    expect(
      await screen.findByText('Wiki attachment not found: missing.png'),
    ).toBeInTheDocument()
  })

  it.each([
    ['Left', styles.alignLeft],
    ['right', styles.alignRight],
    [' Center ', styles.alignCenter],
  ])('aligns the image for align=%s', async (align, className) => {
    const image = await renderAttachedImage({ align })
    expect(image).toHaveClass(className)
  })

  it('leaves the image inline for align=None', async () => {
    const image = await renderAttachedImage({ align: 'None' })
    for (const className of [
      styles.alignLeft,
      styles.alignRight,
      styles.alignCenter,
    ]) {
      expect(image).not.toHaveClass(className)
    }
  })

  it('draws a scaled image at its scaled width once it loads, hiding it until then', async () => {
    const image = await renderAttachedImage({ scale: '50' })
    expect(image).not.toBeVisible()

    loadImage(image, 400)

    expect(image).toBeVisible()
    expect(image).toHaveStyle({ width: '200px', height: 'auto' })
  })

  it('has empty alt text by default, as decorative', async () => {
    render(
      <SynapseImage
        wikiId={WIKI_ID}
        fileName={FILE_NAME}
        fileResults={attachments}
        params={{}}
      />,
      { wrapper: createWrapper() },
    )
    expect(await findImage()).toHaveAttribute('alt', '')
  })

  it('links an image from a file entity to the entity', async () => {
    render(
      <SynapseImage synapseId={MOCK_FILE_ENTITY_ID} params={{ altText: '' }} />,
      { wrapper: createWrapper() },
    )
    const link = await screen.findByRole('link', { name: MOCK_FILE_ENTITY_ID })
    expect(link).toHaveAttribute(
      'href',
      `${getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)}Synapse:${MOCK_FILE_ENTITY_ID}`,
    )
    expect(await findImage()).toHaveAttribute('src', PRESIGNED_URL)
  })
})

describe('getSynapseImageStyle', () => {
  it.each([
    ['50', 400, 200],
    ['300', 400, MAX_SCALED_IMAGE_WIDTH],
  ])(
    'draws an image with scale=%s and natural width %d at width %d',
    (scale, naturalWidth, width) => {
      expect(getSynapseImageStyle({ scale }, naturalWidth)).toEqual(
        expect.objectContaining({ width, visibility: undefined }),
      )
    },
  )

  it('hides a scaled image until its natural width is known', () => {
    expect(getSynapseImageStyle({ scale: '50' })).toEqual(
      expect.objectContaining({ width: undefined, visibility: 'hidden' }),
    )
  })

  it.each([undefined, '100', '', 'not a number', '-50'])(
    'draws the image at its natural size for scale=%j',
    scale => {
      expect(getSynapseImageStyle({ scale }, 400)).toEqual(
        expect.objectContaining({ width: undefined, visibility: undefined }),
      )
      expect(getSynapseImageStyle({ scale })).toEqual(
        expect.objectContaining({ visibility: undefined }),
      )
    },
  )

  it.each([
    [undefined, '100%'],
    ['true', '100%'],
    ['TRUE', '100%'],
    ['false', 'none'],
  ])(
    'limits the image to its container unless responsive is not true (responsive=%s)',
    (responsive, maxWidth) => {
      expect(getSynapseImageStyle({ responsive })).toEqual(
        expect.objectContaining({ maxWidth, height: 'auto' }),
      )
    },
  )
})
