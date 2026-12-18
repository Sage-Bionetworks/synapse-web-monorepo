import { getEntityBundleQueryOptions } from '@/synapse-queries/entity/useEntityBundle'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { isFileEntity } from '@/utils/types/IsType'
import AddIcon from '@mui/icons-material/Add'
import HelpOutlineIcon from '@mui/icons-material/HelpOutlineOutlined'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormLabel,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import type { EntityBundle, Reference } from '@sage-bionetworks/synapse-types'
import { useQueryClient } from '@tanstack/react-query'
import { Fragment, ReactNode, useId, useMemo, useRef, useState } from 'react'
import { BIODALLIANCE_WIDGET_LABEL } from '../registry/advanced'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import { javaNumberFormatError } from './wikiWidgetValidators'
import { SelectableRowsToolbar } from './SelectableRowsToolbar'
import { useSelectableRows } from './useSelectableRows'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import {
  FILE_ENTITY_TYPES,
  WikiWidgetEntityFinder,
} from './WikiWidgetEntityFinder'
import { WikiWidgetEntityIdField } from './WikiWidgetEntityIdField'

const BIODALLIANCE_WIDGET_TYPE = 'biodalliance13'
const SOURCE_PARAM_PREFIX = 'source'
const HELP_URL =
  'https://help.synapse.org/docs/Creating-and-Managing-Wikis.1975746682.html#CreatingandManagingWikis-GenomeBrowser'

const DEFAULT_CHR = '1'
const DEFAULT_VIEW_START = '3025001'
const DEFAULT_VIEW_END = '3525001'

/**
 * The keys of the JSON object each `sourceN` param holds, in the order they are written; from
 * `BiodallianceSource` in the gwtvisualizationwrappers library SynapseWebClient used.
 */
export const BIODALLIANCE_SOURCE_JSON_KEYS = {
  name: 'name',
  entityId: 'entityId',
  entityVersion: 'entityVersion',
  indexEntityId: 'indexEntityId',
  indexEntityVersion: 'indexEntityVersion',
  styleType: 'styleType',
  styleGlyphType: 'styleGlyphType',
  color: 'color',
  type: 'type',
  height: 'height',
} as const

const TRACK_DEFAULTS = {
  styleType: 'default',
  styleGlyphType: 'HISTOGRAM',
  color: '#808080',
  height: '30',
}

const FILE_BUNDLE_REQUEST = {
  includeEntity: true,
  includeFileName: true,
} as const

type Species = 'HUMAN' | 'MOUSE'
export type BiodallianceSourceType = 'BIGWIG' | 'VCF' | 'BED'

const TRACK_TOOLBAR_LABELS = {
  selectAll: 'Select all tracks',
  deleteSelected: 'Delete selected tracks',
  moveUp: 'Move selected track up',
  moveDown: 'Move selected track down',
}

export type BiodallianceTrack = {
  key: number
  name: string
  entityId?: string
  entityVersion?: string
  indexEntityId?: string
  indexEntityVersion?: string
  sourceType?: BiodallianceSourceType
  styleType: string
  styleGlyphType: string
  color: string
  height: string
  /** Why the last file chosen for this track was refused */
  error?: string
}

/** The file a track displays, or the tabix index of that file */
export type BiodallianceTrackFile = 'source' | 'index'

export const BIODALLIANCE_MESSAGES = {
  chrRequired: 'chr is a required parameter.',
  viewStartRequired: 'View start is a required parameter.',
  viewEndRequired: 'View end is a required parameter.',
  notIntegers: 'Chr, view start, and view end must be integers.',
  chrTooSmall: 'chr must be greater than or equal to 1.',
  viewStartNegative: 'View start must be a positive integer.',
  viewEndBeforeStart: 'View start must less than view end.',
  trackHeightTooSmall: 'Track height must be a positive integer.',
  sourceFileRequired: 'A source file must be specified.',
  indexFileRequired: 'An index file must be specified for a tabix source.',
  unsupportedSourceFile: 'Unsupported source file type.',
  notAFile: 'Must select a file.',
} as const

/** The message naming the `sourceN` params that are not JSON objects, which keep the widget from being saved */
export function getUnreadableSourcesMessage(paramNames: string[]): string {
  return `These tracks could not be read: ${paramNames.join(', ')}. To edit this widget, fix or remove them in the markdown.`
}

function getSourceType(fileName: string): BiodallianceSourceType | undefined {
  const lowerCaseName = fileName.toLowerCase()
  if (lowerCaseName.endsWith('.bw') || lowerCaseName.endsWith('.bigwig')) {
    return 'BIGWIG'
  }
  if (lowerCaseName.endsWith('.vcf') || lowerCaseName.endsWith('.vcf.gz')) {
    return 'VCF'
  }
  if (lowerCaseName.endsWith('.bed') || lowerCaseName.endsWith('.bed.gz')) {
    return 'BED'
  }
  return undefined
}

/**
 * The changes to a track when `bundle` is chosen as its `file`: the entity, version and source type, or
 * the `error` saying why SynapseWebClient refused that file.
 */
export function classifyTrackFile(
  file: BiodallianceTrackFile,
  bundle: Pick<EntityBundle<typeof FILE_BUNDLE_REQUEST>, 'entity' | 'fileName'>,
): Partial<BiodallianceTrack> {
  const { entity, fileName = '' } = bundle
  if (!isFileEntity(entity)) {
    return { error: BIODALLIANCE_MESSAGES.notAFile }
  }
  const entityVersion = String(entity.versionNumber)
  if (file === 'source') {
    const sourceType = getSourceType(fileName)
    return sourceType
      ? { entityId: entity.id, entityVersion, sourceType }
      : { error: BIODALLIANCE_MESSAGES.unsupportedSourceFile }
  }
  return fileName.toLowerCase().endsWith('.tbi')
    ? { indexEntityId: entity.id, indexEntityVersion: entityVersion }
    : { error: `Unrecognized index file: ${fileName}` }
}

/** A track from a `sourceN` param, or undefined if it isn't a JSON object. */
function parseTrack(json: string, key: number): BiodallianceTrack | undefined {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch {
    return undefined
  }
  if (typeof value !== 'object' || value === null) {
    return undefined
  }
  const source = value as Partial<Record<string, unknown>>
  const read = (jsonKey: string) =>
    typeof source[jsonKey] === 'string' ? source[jsonKey] : undefined
  const keys = BIODALLIANCE_SOURCE_JSON_KEYS
  const sourceType = read(keys.type)
  return {
    key,
    name: read(keys.name) ?? '',
    entityId: read(keys.entityId),
    entityVersion: read(keys.entityVersion),
    indexEntityId: read(keys.indexEntityId),
    indexEntityVersion: read(keys.indexEntityVersion),
    sourceType:
      sourceType === 'BIGWIG' || sourceType === 'VCF' || sourceType === 'BED'
        ? sourceType
        : undefined,
    styleType: read(keys.styleType) ?? TRACK_DEFAULTS.styleType,
    styleGlyphType: read(keys.styleGlyphType) ?? TRACK_DEFAULTS.styleGlyphType,
    color: read(keys.color) ?? TRACK_DEFAULTS.color,
    height: read(keys.height) ?? TRACK_DEFAULTS.height,
  }
}

type InitialTracks = {
  tracks: BiodallianceTrack[]
  /** The `sourceN` params that are not JSON objects */
  unreadableSources: string[]
}

function getInitialTracks(
  params: Record<string, string> | undefined,
): InitialTracks {
  const initialTracks: InitialTracks = { tracks: [], unreadableSources: [] }
  for (let i = 0; params?.[`${SOURCE_PARAM_PREFIX}${i}`] !== undefined; i++) {
    const paramName = `${SOURCE_PARAM_PREFIX}${i}`
    const track = parseTrack(params[paramName], initialTracks.tracks.length)
    if (track) {
      initialTracks.tracks.push(track)
    } else {
      initialTracks.unreadableSources.push(paramName)
    }
  }
  return initialTracks
}

/**
 * The track as SynapseWebClient wrote it: GWT's JSONObject format (`", "` between members), every value a
 * string, the versions and index only when set.
 */
function toSourceJson(track: BiodallianceTrack): string {
  const keys = BIODALLIANCE_SOURCE_JSON_KEYS
  const members: [string, string | undefined][] = [
    [keys.name, track.name],
    [keys.entityId, track.entityId],
    [keys.entityVersion, track.entityVersion],
    [keys.indexEntityId, track.indexEntityId],
    [keys.indexEntityVersion, track.indexEntityVersion],
    [keys.styleType, track.styleType],
    [keys.styleGlyphType, track.styleGlyphType],
    [keys.color, track.color],
    [keys.type, track.sourceType],
    [keys.height, String(Number(track.height))],
  ]
  const written = members.filter(
    (member): member is [string, string] => member[1] !== undefined,
  )
  return `{${written
    .map(([key, value]) => `${JSON.stringify(key)}:${JSON.stringify(value)}`)
    .join(', ')}}`
}

function getLocationError(
  chr: string,
  viewStart: string,
  viewEnd: string,
): string | undefined {
  const messages = BIODALLIANCE_MESSAGES
  if (chr === '') return messages.chrRequired
  if (viewStart === '') return messages.viewStartRequired
  if (viewEnd === '') return messages.viewEndRequired
  // SynapseWebClient parsed chr and checked it before parsing the view range.
  if (javaNumberFormatError(chr, 'int')) return messages.notIntegers
  if (Number(chr) < 1) return messages.chrTooSmall
  if (
    javaNumberFormatError(viewStart, 'int') ||
    javaNumberFormatError(viewEnd, 'int')
  ) {
    return messages.notIntegers
  }
  if (Number(viewStart) < 0) return messages.viewStartNegative
  if (Number(viewEnd) < Number(viewStart)) return messages.viewEndBeforeStart
  return undefined
}

function getTrackError(track: BiodallianceTrack): string | undefined {
  const heightError = javaNumberFormatError(track.height, 'int')
  if (heightError) {
    return `Invalid track height: ${heightError}`
  }
  if (Number(track.height) < 1) {
    return BIODALLIANCE_MESSAGES.trackHeightTooSmall
  }
  if (track.entityId === undefined || track.entityVersion === undefined) {
    return BIODALLIANCE_MESSAGES.sourceFileRequired
  }
  const isTabix = track.sourceType === 'VCF' || track.sourceType === 'BED'
  if (
    isTabix &&
    (track.indexEntityId === undefined ||
      track.indexEntityVersion === undefined)
  ) {
    return BIODALLIANCE_MESSAGES.indexFileRequired
  }
  return undefined
}

function getFileText(entityId?: string, version?: string): string {
  if (entityId === undefined) return ''
  return version === undefined ? entityId : `${entityId}.${version}`
}

type BiodallianceWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'wikiPage' | 'onApply' | 'onCancel'
>

function BiodallianceWidgetForm(props: BiodallianceWidgetFormProps): ReactNode {
  const { initialParams, wikiPage, onApply, onCancel } = props
  const { accessToken, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  const [species, setSpecies] = useState<Species>(
    initialParams?.species?.toUpperCase() === 'MOUSE' ? 'MOUSE' : 'HUMAN',
  )
  const [chr, setChr] = useState(initialParams?.chr ?? DEFAULT_CHR)
  const [viewStart, setViewStart] = useState(
    initialParams?.viewStart ?? DEFAULT_VIEW_START,
  )
  const [viewEnd, setViewEnd] = useState(
    initialParams?.viewEnd ?? DEFAULT_VIEW_END,
  )
  const initialTracks = useMemo(
    () => getInitialTracks(initialParams),
    [initialParams],
  )
  const [tracks, setTracks] = useState(initialTracks.tracks)
  const nextTrackKey = useRef(tracks.length)
  const selection = useSelectableRows(tracks, setTracks, track => track.key)
  const speciesLabelId = useId()
  const [finderTarget, setFinderTarget] = useState<{
    key: number
    file: BiodallianceTrackFile
  }>()

  function updateTrack(key: number, changes: Partial<BiodallianceTrack>) {
    setTracks(current =>
      current.map(track =>
        track.key === key ? { ...track, ...changes } : track,
      ),
    )
  }

  function addTrack() {
    setTracks(current => [
      ...current,
      {
        key: nextTrackKey.current++,
        name: '',
        ...TRACK_DEFAULTS,
      },
    ])
  }

  async function chooseFile(
    key: number,
    file: BiodallianceTrackFile,
    reference: Reference,
  ) {
    // A refused choice leaves the track without a file, as in SynapseWebClient.
    updateTrack(
      key,
      file === 'source'
        ? {
            entityId: undefined,
            entityVersion: undefined,
            sourceType: undefined,
            error: undefined,
          }
        : {
            indexEntityId: undefined,
            indexEntityVersion: undefined,
            error: undefined,
          },
    )
    try {
      const bundle = await queryClient.query(
        getEntityBundleQueryOptions(
          { accessToken, keyFactory },
          reference.targetId,
          reference.targetVersionNumber,
          FILE_BUNDLE_REQUEST,
        ),
      )
      updateTrack(key, classifyTrackFile(file, bundle))
    } catch (error) {
      updateTrack(key, {
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  const unreadableSourcesMessage =
    initialTracks.unreadableSources.length > 0
      ? getUnreadableSourcesMessage(initialTracks.unreadableSources)
      : undefined

  function save(): string | undefined {
    const error =
      unreadableSourcesMessage ??
      getLocationError(chr, viewStart, viewEnd) ??
      tracks.map(getTrackError).find(trackError => trackError !== undefined)
    if (error) {
      return error
    }
    // SynapseWebClient replaced every param of an edited genome browser.
    const params: Record<string, string> = { chr, species, viewStart, viewEnd }
    tracks.forEach((track, i) => {
      params[`${SOURCE_PARAM_PREFIX}${i}`] = toSourceJson(track)
    })
    onApply(toWidgetMarkup({ widgetType: BIODALLIANCE_WIDGET_TYPE, params }))
    return undefined
  }

  function fileCell(
    track: BiodallianceTrack,
    i: number,
    file: BiodallianceTrackFile,
  ) {
    const label =
      file === 'source' ? `Track ${i + 1} file` : `Track ${i + 1} tabix file`
    const value =
      file === 'source'
        ? getFileText(track.entityId, track.entityVersion)
        : getFileText(track.indexEntityId, track.indexEntityVersion)
    return (
      <TableCell>
        <WikiWidgetEntityIdField
          label={label}
          value={value}
          onFind={() => setFinderTarget({ key: track.key, file })}
          size="small"
          margin="none"
          hideLabel
        />
      </TableCell>
    )
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      {unreadableSourcesMessage && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {unreadableSourcesMessage}
        </Alert>
      )}
      <WikiWidgetEntityFinder
        open={finderTarget !== undefined}
        wikiPage={wikiPage}
        title="Find Genome Browser File"
        helpMarkdown="Search or Browse Synapse to find supported Files for this Genome Browser"
        promptCopy="Find File to add a track"
        selectMultiple={false}
        selectableTypes={FILE_ENTITY_TYPES}
        onConfirm={selected => {
          if (finderTarget) {
            void chooseFile(finderTarget.key, finderTarget.file, selected[0])
          }
          setFinderTarget(undefined)
        }}
        onCancel={() => setFinderTarget(undefined)}
      />
      <Link
        href={HELP_URL}
        target="_blank"
        rel="noopener noreferrer"
        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
      >
        <HelpOutlineIcon fontSize="small" />
        Help me configure
      </Link>
      <Box sx={{ mt: 2 }}>
        <FormLabel id={speciesLabelId}>Species</FormLabel>
        <Box>
          <ToggleButtonGroup
            exclusive
            aria-labelledby={speciesLabelId}
            value={species}
            onChange={(_event, value: Species | null) => {
              if (value) setSpecies(value)
            }}
          >
            <ToggleButton value="HUMAN">Human</ToggleButton>
            <ToggleButton value="MOUSE">Mouse</ToggleButton>
          </ToggleButtonGroup>
        </Box>
      </Box>
      <TextField
        label="chr"
        placeholder="1"
        value={chr}
        onChange={e => setChr(e.target.value)}
        fullWidth
        margin="normal"
      />
      <TextField
        label="View start"
        value={viewStart}
        onChange={e => setViewStart(e.target.value)}
        fullWidth
        margin="normal"
      />
      <TextField
        label="View end"
        value={viewEnd}
        onChange={e => setViewEnd(e.target.value)}
        fullWidth
        margin="normal"
      />
      <Typography variant="h3" sx={{ mt: 2 }}>
        Tracks
      </Typography>
      {tracks.length > 0 && (
        <>
          <SelectableRowsToolbar
            selection={selection}
            labels={TRACK_TOOLBAR_LABELS}
          />
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell />
                <TableCell>Source name</TableCell>
                <TableCell>File</TableCell>
                <TableCell>Tabix File</TableCell>
                <TableCell>Height (px)</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {tracks.map((track, i) => (
                <Fragment key={track.key}>
                  <TableRow>
                    <TableCell padding="checkbox">
                      <Checkbox
                        slotProps={{
                          input: { 'aria-label': `Select track ${i + 1}` },
                        }}
                        checked={selection.isSelected(track)}
                        onChange={e =>
                          selection.setSelected(track, e.target.checked)
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <TextField
                        size="small"
                        value={track.name}
                        onChange={e =>
                          updateTrack(track.key, { name: e.target.value })
                        }
                        slotProps={{
                          htmlInput: {
                            'aria-label': `Track ${i + 1} source name`,
                          },
                        }}
                      />
                    </TableCell>
                    {fileCell(track, i, 'source')}
                    {fileCell(track, i, 'index')}
                    <TableCell>
                      <TextField
                        size="small"
                        value={track.height}
                        onChange={e =>
                          updateTrack(track.key, { height: e.target.value })
                        }
                        slotProps={{
                          htmlInput: {
                            'aria-label': `Track ${i + 1} height (px)`,
                          },
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <input
                        type="color"
                        aria-label={`Track ${i + 1} color`}
                        value={track.color}
                        onChange={e =>
                          updateTrack(track.key, { color: e.target.value })
                        }
                      />
                    </TableCell>
                  </TableRow>
                  {track.error && (
                    <TableRow>
                      <TableCell colSpan={6}>
                        <Alert severity="error">{track.error}</Alert>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </>
      )}
      <Button
        variant="outlined"
        startIcon={<AddIcon />}
        onClick={addTrack}
        sx={{ my: 1 }}
      >
        Add Track
      </Button>
      <Typography variant="body2">
        Powered by{' '}
        <Link
          href="https://www.biodalliance.org"
          target="_blank"
          rel="noopener noreferrer"
        >
          Biodalliance
        </Link>
      </Typography>
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `biodalliance13` widget, a genome browser showing tracks from Synapse files. */
export default function BiodallianceWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, initialParams, wikiPage, onApply, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={BIODALLIANCE_WIDGET_LABEL}
      onCancel={onCancel}
      maxWidth="lg"
    >
      <BiodallianceWidgetForm
        initialParams={initialParams}
        wikiPage={wikiPage}
        onApply={onApply}
        onCancel={onCancel}
      />
    </WikiWidgetDialogShell>
  )
}
