import { ErrorBanner } from '@/components/error/ErrorBanner'
import HelpPopover from '@/components/HelpPopover/HelpPopover'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import {
  useMoveWikiPage,
  useUpdateWikiOrderHint,
} from '@/synapse-queries/wiki/useWikiMutations'
import ArrowBack from '@mui/icons-material/ArrowBack'
import ArrowDownward from '@mui/icons-material/ArrowDownward'
import ArrowForward from '@mui/icons-material/ArrowForward'
import ArrowUpward from '@mui/icons-material/ArrowUpward'
import {
  Box,
  Button,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Tooltip,
  Typography,
} from '@mui/material'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { ReactElement, useRef, useState } from 'react'
import { useWikiPageTree } from './useWikiPageTree'
import styles from './WikiPageOrderEditor.module.scss'
import { WikiTreeNode } from './wikiTree'
import {
  moveDown,
  moveLeft,
  moveRight,
  moveUp,
  WikiPageReparent,
} from './wikiTreeMoves'

const HELP_MARKDOWN =
  'Select a wiki page and use the arrows to move it to the desired position.'
const HELP_URL =
  'https://help.synapse.org/docs/Wikis.1975746682.html#CreatingandManagingWikis-ModifyingPageOrder'

export type WikiPageOrderEditorProps = {
  /** The project or folder whose wiki pages are reordered */
  entityId: string
  /** The label of the root page, usually the entity's name */
  rootTitle: string
  /** Called when the user finishes reordering; every move is already saved */
  onDone: () => void
}

type Direction = 'up' | 'down' | 'left' | 'right'

type PlannedMove = { idList: string[]; reparent?: WikiPageReparent }

type MoveButton = {
  label: string
  icon: ReactElement
  /** The move, or null when the page can't move this way */
  plan: (root: WikiTreeNode, wikiPageId: string) => PlannedMove | null
}

const reorderAmongSiblings = (idList: string[] | null): PlannedMove | null =>
  idList && { idList }

const reparent = (move: WikiPageReparent | null): PlannedMove | null =>
  move && { idList: move.idList, reparent: move }

const MOVE_BUTTONS: Record<Direction, MoveButton> = {
  up: {
    label: 'Move page up',
    icon: <ArrowUpward />,
    plan: (root, wikiPageId) => reorderAmongSiblings(moveUp(root, wikiPageId)),
  },
  down: {
    label: 'Move page down',
    icon: <ArrowDownward />,
    plan: (root, wikiPageId) =>
      reorderAmongSiblings(moveDown(root, wikiPageId)),
  },
  left: {
    label: 'Move page left',
    icon: <ArrowBack />,
    plan: (root, wikiPageId) => reparent(moveLeft(root, wikiPageId)),
  },
  right: {
    label: 'Move page right',
    icon: <ArrowForward />,
    plan: (root, wikiPageId) => reparent(moveRight(root, wikiPageId)),
  },
}

type OrderEditorTreeItemProps = {
  node: WikiTreeNode
  title: string
  selectedId?: string
  onSelect: (wikiPageId: string) => void
}

function OrderEditorTreeItem(props: OrderEditorTreeItemProps) {
  const { node, title, selectedId, onSelect } = props
  const isSelected = node.id === selectedId
  return (
    <li>
      <ListItemButton
        selected={isSelected}
        aria-pressed={isSelected}
        onClick={() => onSelect(node.id)}
        className={styles.row}
        dense
      >
        <ListItemText primary={title} />
      </ListItemButton>
      {node.children.length > 0 && (
        <List disablePadding className={styles.children}>
          {node.children.map(child => (
            <OrderEditorTreeItem
              key={child.id}
              {...props}
              node={child}
              title={child.title?.trim() ? child.title : child.id}
            />
          ))}
        </List>
      )}
    </li>
  )
}

/**
 * Reorders the pages of a project's or folder's wiki: the user selects a page and moves it among its siblings
 * (up/down) or to another parent page (left/right). Each move is saved immediately, and the tree shows the saved order.
 */
export default function WikiPageOrderEditor(props: WikiPageOrderEditorProps) {
  const { entityId, rootTitle, onDone } = props
  const { root, isLoading } = useWikiPageTree(entityId)
  const [selectedId, setSelectedId] = useState<string>()
  const [error, setError] = useState<SynapseClientError>()
  const [isSaving, setIsSaving] = useState(false)
  // A ref, unlike state, also stops a second click that lands before React re-renders
  const isSavingRef = useRef(false)
  const { mutateAsync: updateOrderHint } = useUpdateWikiOrderHint()
  const { mutateAsync: moveWikiPage } = useMoveWikiPage()

  async function onMove(move: PlannedMove) {
    if (isSavingRef.current) {
      return
    }
    isSavingRef.current = true
    setIsSaving(true)
    setError(undefined)
    try {
      if (move.reparent) {
        await moveWikiPage({
          wikiPage: {
            ownerObjectType: ObjectType.ENTITY,
            ownerObjectId: entityId,
            wikiPageId: move.reparent.wikiPageId,
          },
          parentWikiId: move.reparent.newParentId,
        })
      }
      // Without the hint, a re-parented page would land wherever the repository lists it among its new siblings
      await updateOrderHint({ entityId, idList: move.idList })
    } catch (e) {
      setError(e as SynapseClientError)
    } finally {
      isSavingRef.current = false
      setIsSaving(false)
    }
  }

  return (
    <Box className={styles.panel} aria-busy={isSaving}>
      <div className={styles.heading}>
        <Typography variant="headline3" component="h4">
          Edit Order
        </Typography>
        <HelpPopover markdownText={HELP_MARKDOWN} helpUrl={HELP_URL} />
      </div>
      <fieldset className={styles.moveButtons} aria-label="Move page">
        {(['up', 'left', 'right', 'down'] as const).map(direction => {
          const { label, icon, plan } = MOVE_BUTTONS[direction]
          const move = root && selectedId ? plan(root, selectedId) : null
          return (
            <Tooltip key={direction} title={label}>
              <span className={styles[direction]}>
                <IconButton
                  aria-label={label}
                  disabled={!move}
                  onClick={() => move && void onMove(move)}
                >
                  {icon}
                </IconButton>
              </span>
            </Tooltip>
          )
        })}
      </fieldset>
      {isSaving && <SynapseSpinner />}
      <ErrorBanner error={error} />
      {isLoading && <SynapseSpinner />}
      {root && (
        <List disablePadding aria-label="Wiki pages">
          <OrderEditorTreeItem
            node={root}
            title={rootTitle}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </List>
      )}
      <div className={styles.actions}>
        <Button variant="contained" onClick={onDone}>
          Done
        </Button>
      </div>
    </Box>
  )
}
