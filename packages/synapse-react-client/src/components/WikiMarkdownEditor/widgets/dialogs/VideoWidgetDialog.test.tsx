import { server } from '@/mocks/msw/server'
import { ENTITY_BUNDLE_V2 } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import VideoWidgetDialog, {
  SELECT_VIDEO_FILE_MESSAGE,
  UNRECOGNIZED_VIDEO_FORMAT_MESSAGE,
  VIMEO_VIDEO_ID_ERROR,
  YOUTUBE_URL_PREFIX,
  YOUTUBE_VIDEO_ID_ERROR,
  getVideoFormat,
} from './VideoWidgetDialog'
import {
  FAKE_FINDER_CONFIRM_BUTTON_NAME,
  fakeEntityFinder,
  renderWikiWidgetDialog,
} from './wikiWidgetDialogTestUtils'

vi.mock(import('./WikiWidgetEntityFinder'), async importOriginal => ({
  ...(await importOriginal()),
  WikiWidgetEntityFinder: (await import('./wikiWidgetDialogTestUtils'))
    .FakeWikiWidgetEntityFinder,
}))

const repoOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

/** Serves each entity's bundle with the given file name */
function serveFileNames(fileNames: Record<string, string>) {
  server.use(
    http.post(`${repoOrigin}${ENTITY_BUNDLE_V2(':entityId')}`, ({ params }) =>
      HttpResponse.json({ fileName: fileNames[params.entityId as string] }),
    ),
  )
}

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(VideoWidgetDialog, props)

async function findInSynapse(
  user: UserEvent,
  finderTitle: string,
  entityId: string,
) {
  fakeEntityFinder.selection = [{ targetId: entityId }]
  await user.click(screen.getByRole('button', { name: finderTitle }))
  await user.click(
    within(screen.getByRole('dialog', { name: finderTitle })).getByRole(
      'button',
      { name: FAKE_FINDER_CONFIRM_BUTTON_NAME },
    ),
  )
}

describe('getVideoFormat', () => {
  it.each([
    ['a.mp4', 'mp4'],
    ['a.M4A', 'mp4'],
    ['a.m4p', 'mp4'],
    ['a.m4b', 'mp4'],
    ['a.m4r', 'mp4'],
    ['a.m4v', 'mp4'],
    ['a.OGV', 'ogg'],
    ['a.ogg', 'ogg'],
    ['a.WebM', 'webm'],
    ['a.webm.txt', undefined],
    ['mp4', undefined],
    ['a.mov', undefined],
    [undefined, undefined],
  ])('reads %s as %s', (fileName, format) => {
    expect(getVideoFormat(fileName)).toBe(format)
  })
})

describe('VideoWidgetDialog', () => {
  beforeEach(() => {
    fakeEntityFinder.reset()
  })

  it('writes an mp4 Synapse file and its captions', async () => {
    serveFileNames({ syn1: 'talk.M4V' })
    const { onApply, user } = renderDialog()
    expect(screen.getByRole('dialog', { name: 'Video' })).toBeVisible()
    expect(
      screen.getByRole('tab', { name: 'From Synapse File' }),
    ).toHaveAttribute('aria-selected', 'true')
    await findInSynapse(user, 'Find Video File', 'syn1')
    expect(await screen.findByDisplayValue('syn1')).toBeInTheDocument()
    expect(
      screen.queryByText(/We recommend using the mp4 video format/),
    ).not.toBeInTheDocument()
    await findInSynapse(user, 'Find WebVTT (.vtt) File', 'syn2')
    expect(screen.getByLabelText('WebVTT Captions File (.vtt)')).toHaveValue(
      'syn2',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${video?mp4SynapseId=syn1&vttSynapseId=syn2}',
    )
  })

  it.each([
    ['clip.ogv', 'oggSynapseId'],
    ['clip.webm', 'webmSynapseId'],
  ])('writes %s under %s and recommends mp4', async (fileName, param) => {
    serveFileNames({ syn1: fileName })
    const { onApply, user } = renderDialog()
    await findInSynapse(user, 'Find Video File', 'syn1')
    expect(
      await screen.findByText(/We recommend using the mp4 video format/),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(`\${video?${param}=syn1}`)
  })

  it('rejects a file that is not a recognized video', async () => {
    serveFileNames({ syn1: 'notes.txt' })
    const { onApply, user } = renderDialog()
    await findInSynapse(user, 'Find Video File', 'syn1')
    expect(
      await screen.findByText(UNRECOGNIZED_VIDEO_FORMAT_MESSAGE),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Video File')).toHaveValue('')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText(SELECT_VIDEO_FILE_MESSAGE)).toBeInTheDocument()
    expect(onApply).not.toHaveBeenCalled()
  })

  it('edits a Synapse video, keeping its format and dropping unknown params', async () => {
    const { onApply, user } = renderDialog({
      widgetType: 'video',
      initialParams: {
        oggSynapseId: 'syn5',
        vttSynapseId: 'syn6',
        width: '300',
      },
    })
    expect(screen.getByLabelText('Video File')).toHaveValue('syn5')
    expect(
      screen.queryByText(/We recommend using the mp4 video format/),
    ).not.toBeInTheDocument()
    expect(screen.getByLabelText('WebVTT Captions File (.vtt)')).toHaveValue(
      'syn6',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${video?oggSynapseId=syn5&vttSynapseId=syn6}',
    )
  })

  it('writes a YouTube video ID into a new video widget', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('tab', { name: 'YouTube' }))
    await user.type(
      screen.getByLabelText('YouTube Video URL'),
      'https://www.youtube.com/watch?v=abc123&t=10',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith('${video?videoId=abc123}')
  })

  it('edits a youtube widget, keeping its type', async () => {
    const { onApply, user } = renderDialog({
      widgetType: 'youtube',
      initialParams: { videoId: 'abc123', width: '300' },
    })
    expect(screen.getByRole('dialog', { name: 'YouTube' })).toBeVisible()
    expect(screen.getByLabelText('YouTube Video URL')).toHaveValue(
      `${YOUTUBE_URL_PREFIX}abc123`,
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith('${youtube?videoId=abc123}')
  })

  it('edits a vimeo widget, keeping its type', async () => {
    const { onApply, user } = renderDialog({
      widgetType: 'vimeo',
      initialParams: { vimeoId: '42' },
    })
    expect(screen.getByRole('dialog', { name: 'Vimeo' })).toBeVisible()
    const url = screen.getByLabelText('Vimeo Video URL')
    expect(url).toHaveValue('https://player.vimeo.com/video/42')
    await user.clear(url)
    await user.type(url, 'https://vimeo.com/77')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith('${vimeo?vimeoId=77}')
  })

  it('requires a video ID it can read from the URL', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('tab', { name: 'YouTube' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText(SELECT_VIDEO_FILE_MESSAGE)).toBeInTheDocument()
    await user.type(
      screen.getByLabelText('YouTube Video URL'),
      'https://youtu.be/abc',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText(YOUTUBE_VIDEO_ID_ERROR)).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Vimeo' }))
    await user.type(
      screen.getByLabelText('Vimeo Video URL'),
      'https://vimeo.com/',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText(VIMEO_VIDEO_ID_ERROR)).toBeInTheDocument()
    expect(onApply).not.toHaveBeenCalled()
  })

  it('shows why the chosen file could not be read', async () => {
    server.use(
      http.post(`${repoOrigin}${ENTITY_BUNDLE_V2(':entityId')}`, () =>
        HttpResponse.json({ reason: 'Server broke' }, { status: 500 }),
      ),
    )
    const { onApply, user } = renderDialog()
    await findInSynapse(user, 'Find Video File', 'syn1')
    expect(await screen.findByRole('alert')).toHaveTextContent('Server broke')
    expect(screen.getByLabelText('Video File')).toHaveValue('')
    expect(onApply).not.toHaveBeenCalled()
  })

  it('cancels', async () => {
    const { onApply, onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onApply).not.toHaveBeenCalled()
  })
})
