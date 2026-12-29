import SearchIcon from '@mui/icons-material/Search'
import {
  FormControl,
  FormLabel,
  IconButton,
  InputAdornment,
  Slider,
  Stack,
  Tab,
  Tabs,
  TextField,
} from '@mui/material'
import { ReactNode, useId, useState } from 'react'
import { validateWikiImageFile } from '../../attachments/wikiAttachmentFileValidation'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import {
  createEntityVersionString,
  parseEntityVersionString,
} from './entityVersionString'
import {
  UNABLE_TO_INSERT_ATTACHMENT_MESSAGE,
  useChosenAttachmentFileName,
  WikiAttachmentChoice,
  WikiAttachmentChooser,
} from './WikiAttachmentChooser'
import {
  DEFAULT_WIKI_WIDGET_ALIGNMENT,
  WikiWidgetAlignmentField,
} from './WikiWidgetAlignmentField'
import { WikiWidgetDialogForm } from './WikiWidgetDialogShell'
import {
  FILE_ENTITY_TYPES,
  WikiWidgetEntityFinder,
} from './WikiWidgetEntityFinder'
import {
  isValidWikiWidgetUrl,
  javaNumberFormatError,
} from './wikiWidgetValidators'

export const INVALID_IMAGE_URL_MESSAGE = 'Please enter a valid URL'
export const INVALID_IMAGE_ALT_TEXT_MESSAGE =
  'Please enter valid alternate text for the URL'
export const INVALID_IMAGE_SYNAPSE_ID_MESSAGE =
  'Please enter a valid Synapse ID'

const MIN_SCALE = 1
const MAX_SCALE = 100

type ImageSource = 'wikiFile' | 'web' | 'synapse'

type ImageParams = {
  altText: string
  scale: number
  align: string
}

const DEFAULT_IMAGE_PARAMS: ImageParams = {
  altText: '',
  scale: MAX_SCALE,
  align: DEFAULT_WIKI_WIDGET_ALIGNMENT,
}

function readImageParams(params: Record<string, string>): ImageParams {
  const scale = Number.parseInt(params.scale ?? '', 10)
  return {
    altText: params.altText ?? DEFAULT_IMAGE_PARAMS.altText,
    scale: Number.isNaN(scale)
      ? DEFAULT_IMAGE_PARAMS.scale
      : Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale)),
    // An alignment the buttons don't offer is kept as it was written.
    align: params.align ?? DEFAULT_IMAGE_PARAMS.align,
  }
}

function readSynapseFileText(params: Record<string, string>): string {
  const { synapseId, version } = params
  if (synapseId === undefined) {
    return ''
  }
  const hasVersion =
    version !== undefined && !javaNumberFormatError(version, 'long')
  return createEntityVersionString({
    targetId: synapseId,
    targetVersionNumber: hasVersion ? Number(version) : undefined,
  })
}

type ImageParamsPanelProps = {
  value: ImageParams
  onChange: (value: ImageParams) => void
}

/** Alternate text, scale and alignment of an image shown by a widget. */
function ImageParamsPanel(props: ImageParamsPanelProps): ReactNode {
  const { value, onChange } = props
  const scaleLabelId = useId()
  return (
    <Stack sx={{ gap: 2 }}>
      <TextField
        label="Alternate text"
        value={value.altText}
        onChange={e => onChange({ ...value, altText: e.target.value })}
        fullWidth
      />
      <FormControl fullWidth>
        <FormLabel id={scaleLabelId}>Scale (%)</FormLabel>
        <Slider
          aria-labelledby={scaleLabelId}
          min={MIN_SCALE}
          max={MAX_SCALE}
          step={1}
          valueLabelDisplay="auto"
          value={value.scale}
          onChange={(_e, scale) => onChange({ ...value, scale })}
        />
      </FormControl>
      <WikiWidgetAlignmentField
        value={value.align}
        onChange={align => onChange({ ...value, align })}
      />
    </Stack>
  )
}

function toImageWidgetParams(params: ImageParams): Record<string, string> {
  return {
    align: params.align,
    scale: String(params.scale),
    responsive: 'true',
    altText: params.altText,
  }
}

export type ImageWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'wikiPage' | 'onApply' | 'onCancel'
> & {
  /**
   * `image` also offers the page's attachments and reports the attachments added and removed;
   * `imageLink` offers only web and Synapse images.
   */
  widgetType: 'image' | 'imageLink'
}

/**
 * The fields of SynapseWebClient's image editor: an image from the page's attachments (`image` only), from the web
 * (written as markdown), or from a Synapse file. Every save rewrites the widget from the fields alone.
 */
export function ImageWidgetForm(props: ImageWidgetFormProps): ReactNode {
  const { initialParams = {}, wikiPage, onApply, onCancel, widgetType } = props
  const offersWikiFiles = widgetType === 'image'
  const isSynapseImage = initialParams.synapseId !== undefined
  // An image of a Synapse file can't be switched to an attachment.
  const showsWikiFiles = offersWikiFiles && !isSynapseImage
  const initialImageParams = readImageParams(initialParams)

  const [source, setSource] = useState<ImageSource>(() => {
    if (isSynapseImage) {
      return 'synapse'
    }
    return showsWikiFiles ? 'wikiFile' : 'web'
  })
  const [attachmentChoice, setAttachmentChoice] =
    useState<WikiAttachmentChoice>({
      selectedFileName: initialParams.fileName,
      removedIds: [],
    })
  const [wikiFileParams, setWikiFileParams] = useState(
    isSynapseImage ? DEFAULT_IMAGE_PARAMS : initialImageParams,
  )
  const [imageUrl, setImageUrl] = useState('')
  const [webAltText, setWebAltText] = useState('')
  const [synapseFileText, setSynapseFileText] = useState(
    readSynapseFileText(initialParams),
  )
  const [synapseParams, setSynapseParams] = useState(
    isSynapseImage ? initialImageParams : DEFAULT_IMAGE_PARAMS,
  )
  const [showFinder, setShowFinder] = useState(false)
  const chosenAttachmentFileName = useChosenAttachmentFileName(
    wikiPage,
    attachmentChoice,
    showsWikiFiles,
  )

  function getMarkup(): { markup?: string; error?: string } {
    switch (source) {
      case 'web':
        if (!isValidWikiWidgetUrl(imageUrl)) {
          return { error: INVALID_IMAGE_URL_MESSAGE }
        }
        if (webAltText.trim().length === 0) {
          return { error: INVALID_IMAGE_ALT_TEXT_MESSAGE }
        }
        return { markup: `![${webAltText}](${imageUrl})` }
      case 'synapse': {
        if (synapseFileText.trim().length === 0) {
          return { error: INVALID_IMAGE_SYNAPSE_ID_MESSAGE }
        }
        const reference = parseEntityVersionString(synapseFileText)
        if (!reference) {
          return { error: INVALID_IMAGE_SYNAPSE_ID_MESSAGE }
        }
        const { targetId, targetVersionNumber } = reference
        const params: Record<string, string> = { synapseId: targetId }
        if (targetVersionNumber !== undefined) {
          params.version = String(targetVersionNumber)
        }
        return {
          markup: toWidgetMarkup({
            widgetType,
            params: { ...params, ...toImageWidgetParams(synapseParams) },
          }),
        }
      }
      case 'wikiFile': {
        const fileName = chosenAttachmentFileName
        if (fileName === undefined) {
          return { error: UNABLE_TO_INSERT_ATTACHMENT_MESSAGE }
        }
        return {
          markup: toWidgetMarkup({
            widgetType,
            params: { fileName, ...toImageWidgetParams(wikiFileParams) },
          }),
        }
      }
    }
  }

  function save(): string | undefined {
    const { markup, error } = getMarkup()
    if (markup === undefined) {
      return error
    }
    if (offersWikiFiles) {
      // Removed attachments count even when a file was uploaded or the image comes from elsewhere.
      const { uploaded, removedIds } = attachmentChoice
      onApply(markup, {
        added: uploaded ? [uploaded.id] : [],
        removed: removedIds,
      })
    } else {
      onApply(markup)
    }
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <Tabs
        value={source}
        onChange={(_e, value: ImageSource) => setSource(value)}
        sx={{ mb: 2 }}
      >
        {showsWikiFiles && <Tab value="wikiFile" label="Wiki File" />}
        <Tab value="web" label="From the Web" />
        <Tab value="synapse" label="From Synapse File" />
      </Tabs>
      {source === 'wikiFile' && (
        <Stack sx={{ gap: 2 }}>
          <WikiAttachmentChooser
            wikiPage={wikiPage}
            choice={attachmentChoice}
            onChange={setAttachmentChoice}
            buttonText="Upload"
            accept="image/*"
            validateFile={validateWikiImageFile}
          />
          <ImageParamsPanel
            value={wikiFileParams}
            onChange={setWikiFileParams}
          />
        </Stack>
      )}
      {source === 'web' && (
        <Stack sx={{ gap: 2 }}>
          <TextField
            label="Image URL"
            value={imageUrl}
            onChange={e => setImageUrl(e.target.value)}
            autoFocus
            fullWidth
          />
          <TextField
            label="Alternate text"
            value={webAltText}
            onChange={e => setWebAltText(e.target.value)}
            fullWidth
          />
        </Stack>
      )}
      {source === 'synapse' && (
        <Stack sx={{ gap: 2 }}>
          <TextField
            label="Image file entity"
            value={synapseFileText}
            onChange={e => setSynapseFileText(e.target.value)}
            autoFocus
            fullWidth
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="Find Image File"
                      onClick={() => setShowFinder(true)}
                    >
                      <SearchIcon />
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />
          <ImageParamsPanel value={synapseParams} onChange={setSynapseParams} />
        </Stack>
      )}
      <WikiWidgetEntityFinder
        open={showFinder}
        wikiPage={wikiPage}
        title="Find Image File"
        helpMarkdown="Search or Browse Synapse to find an image file to insert into the Wiki page"
        promptCopy="Find an image to insert into this Wiki"
        selectMultiple={false}
        selectableTypes={FILE_ENTITY_TYPES}
        onConfirm={([selected]) => {
          if (selected) {
            setSynapseFileText(createEntityVersionString(selected))
          }
          setShowFinder(false)
        }}
        onCancel={() => setShowFinder(false)}
      />
    </WikiWidgetDialogForm>
  )
}
