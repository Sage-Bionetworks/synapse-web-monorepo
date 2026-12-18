import { EntityFinderModal } from '@/components/EntityFinder/EntityFinderModal'
import { FinderScope } from '@/components/EntityFinder/tree/EntityTree'
import { VersionSelectionType } from '@/components/EntityFinder/VersionSelectionType'
import { getLinkToEntityPage } from '@/utils/functions/getSynapseWebClientLink'
import Add from '@mui/icons-material/Add'
import Close from '@mui/icons-material/Close'
import {
  Box,
  Button,
  IconButton,
  Link,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Typography,
} from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Reference } from '@sage-bionetworks/synapse-types'
import { ReactNode, useState } from 'react'
import AddProvenanceUrlDialog from './AddProvenanceUrlDialog'
import { ProvenanceEntry } from './ProvenanceEditorUtils'

export type ProvenanceListType = 'used' | 'executed'

export const PROVENANCE_LIST_HEADINGS: Record<ProvenanceListType, string> = {
  used: 'Used',
  executed: 'Executed',
}
export const ADD_SYNAPSE_REFERENCE_TEXT = 'Add Synapse Reference'
export const ADD_URL_REFERENCE_TEXT = 'Add External URL Reference'
export const ENTITY_FINDER_TITLE = 'Find in Synapse'
export const ENTITY_FINDER_CONFIRM_TEXT = 'Select'
/** Shown when an entity reference has no version: it refers to the latest version */
export const CURRENT_VERSION_TEXT = 'Current'

export const ENTITY_FINDER_COPY: Record<
  ProvenanceListType,
  { helpMarkdown: string; prompt: string }
> = {
  used: {
    helpMarkdown:
      'Search or Browse Synapse to find items that were used to generate this entity',
    prompt: 'Find items representing objects used to create this entity',
  },
  executed: {
    helpMarkdown:
      'Search or Browse Synapse to find items that represent a process or executable unit that generated this entity',
    prompt:
      'Find items representing processes that were executed to generate this entity',
  },
}

const SELECTABLE_TYPES: EntityType[] = Object.values(EntityType)

// The same reference may be listed twice, so rows are keyed by entry object rather than content.
const entryKeys = new WeakMap<ProvenanceEntry, number>()
let nextEntryKey = 0
function getEntryKey(entry: ProvenanceEntry): number {
  let key = entryKeys.get(entry)
  if (key === undefined) {
    key = nextEntryKey++
    entryKeys.set(entry, key)
  }
  return key
}

export type ProvenanceReferenceListProps = {
  listType: ProvenanceListType
  entries: ProvenanceEntry[]
  onChange: (entries: ProvenanceEntry[]) => void
  /** The project the entity finder opens in */
  projectId?: string
}

/** The label a row's remove button is named by */
function getEntryLabel(entry: ProvenanceEntry): string {
  return entry.type === 'entity' ? (entry.reference.targetId ?? '') : entry.name
}

function EntryCells({ entry }: { entry: ProvenanceEntry }): ReactNode {
  if (entry.type === 'entity') {
    const { targetId = '', targetVersionNumber } = entry.reference
    return (
      <>
        <TableCell sx={{ width: '40%' }}>
          <strong>Synapse ID: </strong>
          <Link
            href={getLinkToEntityPage(targetId, targetVersionNumber)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {targetId}
          </Link>
        </TableCell>
        <TableCell>
          <strong>Version: </strong>
          {targetVersionNumber ?? CURRENT_VERSION_TEXT}
        </TableCell>
      </>
    )
  }
  return (
    <>
      <TableCell sx={{ width: '40%', wordBreak: 'break-all' }}>
        <strong>Name: </strong>
        {entry.name}
      </TableCell>
      <TableCell sx={{ wordBreak: 'break-all' }}>
        <strong>URL: </strong>
        <Link href={entry.url} target="_blank" rel="noopener noreferrer">
          {entry.url}
        </Link>
      </TableCell>
    </>
  )
}

/** One of the provenance editor's lists: Synapse entities and external URLs, each removable. */
export default function ProvenanceReferenceList(
  props: ProvenanceReferenceListProps,
): ReactNode {
  const { listType, entries, onChange, projectId } = props
  const [showEntityFinder, setShowEntityFinder] = useState(false)
  const [showUrlDialog, setShowUrlDialog] = useState(false)
  const heading = PROVENANCE_LIST_HEADINGS[listType]
  const finderCopy = ENTITY_FINDER_COPY[listType]

  function onEntitiesSelected(references: Reference[]) {
    const added: ProvenanceEntry[] = references
      .filter(reference => reference.targetId)
      .map(reference => ({ type: 'entity', reference }))
    onChange([...entries, ...added])
    setShowEntityFinder(false)
  }

  return (
    <Box component="section">
      <Typography variant="headline3" component="h3" sx={{ mb: 1 }}>
        {heading}
      </Typography>
      {entries.length > 0 && (
        <Table size="small" aria-label={`${heading} references`}>
          <TableBody>
            {entries.map((entry, index) => (
              <TableRow key={getEntryKey(entry)}>
                <EntryCells entry={entry} />
                <TableCell align="right" sx={{ width: 0 }}>
                  <IconButton
                    size="small"
                    aria-label={`Remove ${getEntryLabel(entry)}`}
                    onClick={() =>
                      onChange(entries.filter((_, i) => i !== index))
                    }
                  >
                    <Close fontSize="small" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Stack direction="row" sx={{ gap: 1, mt: 1, flexWrap: 'wrap' }}>
        <Button
          variant="outlined"
          startIcon={<Add />}
          onClick={() => setShowEntityFinder(true)}
        >
          {ADD_SYNAPSE_REFERENCE_TEXT}
        </Button>
        <Button
          variant="outlined"
          startIcon={<Add />}
          onClick={() => setShowUrlDialog(true)}
        >
          {ADD_URL_REFERENCE_TEXT}
        </Button>
      </Stack>
      {showEntityFinder && (
        <EntityFinderModal
          show
          title={ENTITY_FINDER_TITLE}
          titleHelpPopoverProps={{ markdownText: finderCopy.helpMarkdown }}
          promptCopy={finderCopy.prompt}
          confirmButtonCopy={ENTITY_FINDER_CONFIRM_TEXT}
          configuration={{
            selectMultiple: true,
            projectId,
            initialScope: projectId
              ? FinderScope.CURRENT_PROJECT
              : FinderScope.CREATED_BY_ME,
            initialContainer: projectId ?? null,
            selectableTypes: SELECTABLE_TYPES,
            versionSelection: VersionSelectionType.TRACKED,
          }}
          onConfirm={onEntitiesSelected}
          onCancel={() => setShowEntityFinder(false)}
        />
      )}
      <AddProvenanceUrlDialog
        open={showUrlDialog}
        onClose={() => setShowUrlDialog(false)}
        onAdd={entry => {
          onChange([...entries, entry])
          setShowUrlDialog(false)
        }}
      />
    </Box>
  )
}
