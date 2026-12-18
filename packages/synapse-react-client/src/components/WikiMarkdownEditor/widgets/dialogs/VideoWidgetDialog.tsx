import {
  MP4_EXTENSIONS,
  OGG_EXTENSIONS,
  WEBM_EXTENSIONS,
} from '@/components/FilePreview/PreviewUtils'
import { getEntityBundleQueryOptions } from '@/synapse-queries/entity/useEntityBundle'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import SearchIcon from '@mui/icons-material/Search'
import {
  Alert,
  IconButton,
  InputAdornment,
  Link,
  Stack,
  Tab,
  Tabs,
  TextField,
} from '@mui/material'
import { Reference } from '@sage-bionetworks/synapse-types'
import { useQueryClient } from '@tanstack/react-query'
import { ReactNode, useState } from 'react'
import { VIDEO_WIDGET_LABEL } from '../registry/media'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import {
  FILE_ENTITY_TYPES,
  WikiWidgetEntityFinder,
} from './WikiWidgetEntityFinder'

const VIDEO_WIDGET_TYPE = 'video'

/** Dialog titles of the widget types this dialog edits */
const VIDEO_WIDGET_TITLES: Record<string, string> = {
  video: VIDEO_WIDGET_LABEL,
  youtube: 'YouTube',
  vimeo: 'Vimeo',
}

export const SELECT_VIDEO_FILE_MESSAGE = 'Please select a video file'
export const UNRECOGNIZED_VIDEO_FORMAT_MESSAGE = 'Unrecognized video format'
export const YOUTUBE_VIDEO_ID_ERROR =
  'Could not determine the YouTube video ID from the given URL.'
export const VIMEO_VIDEO_ID_ERROR =
  'Could not determine the Vimeo video ID from the given URL.'

export const YOUTUBE_URL_PREFIX = 'https://www.youtube.com/watch?v='
const VIMEO_URL_PREFIX = 'https://player.vimeo.com/video/'
const HTML5_VIDEO_BROWSER_SUPPORT_URL =
  'https://en.wikipedia.org/wiki/HTML5_video#Browser_support'

/** The params that hold a Synapse video file, by format */
const VIDEO_FILE_PARAMS = {
  mp4: 'mp4SynapseId',
  ogg: 'oggSynapseId',
  webm: 'webmSynapseId',
} as const

export type VideoFormat = keyof typeof VIDEO_FILE_PARAMS

const VIDEO_EXTENSIONS_BY_FORMAT: Record<VideoFormat, string[]> = {
  mp4: MP4_EXTENSIONS,
  ogg: OGG_EXTENSIONS,
  webm: WEBM_EXTENSIONS,
}

const FILE_NAME_BUNDLE_REQUEST = { includeFileName: true }

type VideoSource = 'synapse' | 'youtube' | 'vimeo'

type VideoFile = { entityId: string; format: VideoFormat }

/** The video format of a file, from its extension in any case, or undefined if it isn't a video */
export function getVideoFormat(fileName = ''): VideoFormat | undefined {
  const lastDot = fileName.lastIndexOf('.')
  if (lastDot < 0) {
    return undefined
  }
  const extension = fileName.slice(lastDot).toLowerCase()
  return (Object.keys(VIDEO_EXTENSIONS_BY_FORMAT) as VideoFormat[]).find(
    format => VIDEO_EXTENSIONS_BY_FORMAT[format].includes(extension),
  )
}

function readVideoFile(params: Record<string, string>): VideoFile | undefined {
  const format = (Object.keys(VIDEO_FILE_PARAMS) as VideoFormat[]).find(
    key => params[VIDEO_FILE_PARAMS[key]] !== undefined,
  )
  return format && { entityId: params[VIDEO_FILE_PARAMS[format]], format }
}

/** The text after `v=`, up to the next `&`, as SynapseWebClient read it */
function getYouTubeVideoId(url: string): string | undefined {
  const start = url.indexOf('v=')
  if (start < 0) {
    return undefined
  }
  const end = url.indexOf('&', start)
  return url.slice(start + 'v='.length, end < 0 ? url.length : end)
}

/** The text after the last `/`, as SynapseWebClient read it */
function getVimeoVideoId(url: string): string | undefined {
  const lastSlash = url.lastIndexOf('/')
  return lastSlash < 0 ? undefined : url.slice(lastSlash + 1)
}

type VideoWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'wikiPage' | 'onApply' | 'onCancel'
> & { widgetType: string }

function VideoWidgetForm(props: VideoWidgetFormProps): ReactNode {
  const { initialParams = {}, wikiPage, onApply, onCancel, widgetType } = props
  const { accessToken, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  const { vimeoId, videoId } = initialParams
  const [source, setSource] = useState<VideoSource>(() => {
    if (vimeoId !== undefined) {
      return 'vimeo'
    }
    return videoId !== undefined ? 'youtube' : 'synapse'
  })
  const isSynapseVideo = source === 'synapse'
  const [videoFile, setVideoFile] = useState(
    isSynapseVideo ? readVideoFile(initialParams) : undefined,
  )
  const [vttEntityId, setVttEntityId] = useState(
    (isSynapseVideo && initialParams.vttSynapseId) || '',
  )
  const [youTubeUrl, setYouTubeUrl] = useState(
    videoId !== undefined && vimeoId === undefined
      ? `${YOUTUBE_URL_PREFIX}${videoId}`
      : '',
  )
  const [vimeoUrl, setVimeoUrl] = useState(
    vimeoId !== undefined ? `${VIMEO_URL_PREFIX}${vimeoId}` : '',
  )
  const [showVideoFinder, setShowVideoFinder] = useState(false)
  const [showVttFinder, setShowVttFinder] = useState(false)
  const [isCheckingVideoFile, setIsCheckingVideoFile] = useState(false)
  const [videoFileError, setVideoFileError] = useState<string>()
  // Shown for a chosen file that is not mp4, as SynapseWebClient did; not for the file of an edited widget.
  const [showFormatWarning, setShowFormatWarning] = useState(false)

  async function selectVideoFile({ targetId }: Reference) {
    setVideoFileError(undefined)
    setShowFormatWarning(false)
    setIsCheckingVideoFile(true)
    try {
      const bundle = await queryClient.query(
        getEntityBundleQueryOptions(
          { accessToken, keyFactory },
          targetId,
          undefined,
          FILE_NAME_BUNDLE_REQUEST,
        ),
      )
      const format = getVideoFormat(bundle.fileName)
      setShowFormatWarning(format !== 'mp4')
      if (format) {
        setVideoFile({ entityId: targetId, format })
      } else {
        setVideoFileError(UNRECOGNIZED_VIDEO_FORMAT_MESSAGE)
      }
    } catch (error) {
      setVideoFileError((error as Error).message)
    } finally {
      setIsCheckingVideoFile(false)
    }
  }

  function getParams(): Record<string, string> | string {
    switch (source) {
      case 'synapse':
        if (!videoFile) {
          return SELECT_VIDEO_FILE_MESSAGE
        }
        return {
          [VIDEO_FILE_PARAMS[videoFile.format]]: videoFile.entityId,
          ...(vttEntityId.trim().length > 0 && { vttSynapseId: vttEntityId }),
        }
      case 'youtube': {
        if (youTubeUrl.trim().length === 0) {
          return SELECT_VIDEO_FILE_MESSAGE
        }
        const id = getYouTubeVideoId(youTubeUrl)
        return id?.trim() ? { videoId: id } : YOUTUBE_VIDEO_ID_ERROR
      }
      case 'vimeo': {
        if (vimeoUrl.trim().length === 0) {
          return SELECT_VIDEO_FILE_MESSAGE
        }
        const id = getVimeoVideoId(vimeoUrl)
        return id?.trim() ? { vimeoId: id } : VIMEO_VIDEO_ID_ERROR
      }
    }
  }

  function save(): string | undefined {
    const params = getParams()
    if (typeof params === 'string') {
      return params
    }
    // The widget keeps the type it was opened with (`youtube` and `vimeo` stay as they are); other params are dropped.
    onApply(toWidgetMarkup({ widgetType, params }))
    return undefined
  }

  function findButton(label: string, onClick: () => void) {
    return (
      <InputAdornment position="end">
        <IconButton
          aria-label={label}
          onClick={onClick}
          disabled={isCheckingVideoFile}
        >
          <SearchIcon />
        </IconButton>
      </InputAdornment>
    )
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <Tabs
        value={source}
        onChange={(_e, value: VideoSource) => setSource(value)}
        sx={{ mb: 2 }}
      >
        <Tab value="synapse" label="From Synapse File" />
        <Tab value="youtube" label="YouTube" />
        <Tab value="vimeo" label="Vimeo" />
      </Tabs>
      {source === 'synapse' && (
        <Stack sx={{ gap: 2 }}>
          <TextField
            label="Video File"
            value={videoFile?.entityId ?? ''}
            fullWidth
            slotProps={{
              input: {
                readOnly: true,
                endAdornment: findButton('Find Video File', () =>
                  setShowVideoFinder(true),
                ),
              },
            }}
          />
          {videoFileError && <Alert severity="error">{videoFileError}</Alert>}
          {showFormatWarning && (
            <Alert severity="warning">
              We recommend using the mp4 video format for{' '}
              <Link
                href={HTML5_VIDEO_BROWSER_SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                cross-browser compatability
              </Link>
            </Alert>
          )}
          <TextField
            label="WebVTT Captions File (.vtt)"
            value={vttEntityId}
            fullWidth
            slotProps={{
              input: {
                readOnly: true,
                endAdornment: findButton('Find WebVTT (.vtt) File', () =>
                  setShowVttFinder(true),
                ),
              },
            }}
          />
        </Stack>
      )}
      {source === 'youtube' && (
        <TextField
          label="YouTube Video URL"
          value={youTubeUrl}
          onChange={e => setYouTubeUrl(e.target.value)}
          autoFocus
          fullWidth
        />
      )}
      {source === 'vimeo' && (
        <TextField
          label="Vimeo Video URL"
          value={vimeoUrl}
          onChange={e => setVimeoUrl(e.target.value)}
          autoFocus
          fullWidth
        />
      )}
      <WikiWidgetEntityFinder
        open={showVideoFinder}
        wikiPage={wikiPage}
        title="Find Video File"
        helpMarkdown="Search or Browse Synapse to find a Video to insert into this Wiki"
        promptCopy="Find Video File to insert into this Wiki"
        selectMultiple={false}
        selectableTypes={FILE_ENTITY_TYPES}
        onConfirm={([selected]) => {
          setShowVideoFinder(false)
          if (selected) {
            void selectVideoFile(selected)
          }
        }}
        onCancel={() => setShowVideoFinder(false)}
      />
      <WikiWidgetEntityFinder
        open={showVttFinder}
        wikiPage={wikiPage}
        title="Find WebVTT (.vtt) File"
        helpMarkdown="Search or Browse Synapse to find a Web Video Text Tracks (WebVTT) file to display timed text with this video content."
        promptCopy="Find WebVTT File to display with this video"
        selectMultiple={false}
        selectableTypes={FILE_ENTITY_TYPES}
        onConfirm={([selected]) => {
          if (selected) {
            setVttEntityId(selected.targetId)
          }
          setShowVttFinder(false)
        }}
        onCancel={() => setShowVttFinder(false)}
      />
    </WikiWidgetDialogForm>
  )
}

/**
 * Inserts or edits a `video` widget: a Synapse video file with optional captions, or a YouTube or Vimeo video.
 * It also edits `youtube` and `vimeo` widgets, which keep their type.
 */
export default function VideoWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, onCancel, widgetType = VIDEO_WIDGET_TYPE } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={VIDEO_WIDGET_TITLES[widgetType] ?? VIDEO_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <VideoWidgetForm {...props} widgetType={widgetType} />
    </WikiWidgetDialogShell>
  )
}
