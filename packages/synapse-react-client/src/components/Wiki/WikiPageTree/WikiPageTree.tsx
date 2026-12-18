import ChevronRight from '@mui/icons-material/ChevronRight'
import ExpandMore from '@mui/icons-material/ExpandMore'
import {
  Collapse,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { Link } from 'react-router'
import styles from './WikiPageTree.module.scss'
import { getWikiTreePath, WikiTreeNode } from './wikiTree'

export type WikiPageTreeProps = {
  /** The wiki's root page with its subpages, in display order */
  root: WikiTreeNode
  /** The page being shown; undefined when it is the root page */
  currentWikiPageId?: string
  /** The label of the root page, usually the entity's name */
  rootTitle: string
  /** Where the host app shows a page of this wiki */
  getWikiPagePath: (wikiPageId: string) => string
}

function getIdsWithChildren(node: WikiTreeNode): string[] {
  if (node.children.length === 0) {
    return []
  }
  return [node.id, ...node.children.flatMap(getIdsWithChildren)]
}

type WikiPageTreeItemProps = {
  node: WikiTreeNode
  title: string
  currentWikiPageId: string
  expandedIds: ReadonlySet<string>
  onToggleExpanded: (wikiPageId: string) => void
  getWikiPagePath: (wikiPageId: string) => string
}

function WikiPageTreeItem(props: WikiPageTreeItemProps) {
  const {
    node,
    title,
    currentWikiPageId,
    expandedIds,
    onToggleExpanded,
    getWikiPagePath,
  } = props
  const isCurrent = node.id === currentWikiPageId
  const hasChildren = node.children.length > 0
  const isExpanded = expandedIds.has(node.id)
  return (
    <li>
      <div className={styles.row}>
        <ListItemButton
          component={Link}
          to={getWikiPagePath(node.id)}
          aria-current={isCurrent ? 'page' : undefined}
          className={styles.link}
        >
          <ListItemText
            primary={title}
            slotProps={{ primary: { color: 'primary' } }}
          />
        </ListItemButton>
        {hasChildren && (
          <IconButton
            size="small"
            aria-label={isExpanded ? 'Collapse Wiki tree' : 'Expand Wiki tree'}
            aria-expanded={isExpanded}
            onClick={() => onToggleExpanded(node.id)}
          >
            {isExpanded ? (
              <ExpandMore fontSize="small" />
            ) : (
              <ChevronRight fontSize="small" />
            )}
          </IconButton>
        )}
      </div>
      {hasChildren && (
        <Collapse in={isExpanded} unmountOnExit>
          <List disablePadding className={styles.children}>
            {node.children.map(child => (
              <WikiPageTreeItem
                key={child.id}
                {...props}
                node={child}
                title={child.title?.trim() ? child.title : child.id}
              />
            ))}
          </List>
        </Collapse>
      )}
    </li>
  )
}

/**
 * Navigation for the pages of a project's or folder's wiki. On the root page, the root's subpages are listed with their
 * own subpages collapsed; on a subpage, every page with subpages starts expanded.
 */
export default function WikiPageTree(props: WikiPageTreeProps) {
  const { root, rootTitle, getWikiPagePath } = props
  const currentWikiPageId = props.currentWikiPageId ?? root.id
  const currentPath = getWikiTreePath(root, currentWikiPageId)
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        currentWikiPageId === root.id ? [root.id] : getIdsWithChildren(root),
      ),
  )
  // Pages the user collapsed stay collapsed, but the newly shown page is revealed and its subpages listed
  const [expandedForPageId, setExpandedForPageId] = useState(currentWikiPageId)
  if (expandedForPageId !== currentWikiPageId) {
    setExpandedForPageId(currentWikiPageId)
    setExpandedIds(expanded => new Set([...expanded, ...currentPath]))
  }

  const onToggleExpanded = (wikiPageId: string) => {
    setExpandedIds(expanded => {
      const next = new Set(expanded)
      if (!next.delete(wikiPageId)) {
        next.add(wikiPageId)
      }
      return next
    })
  }

  return (
    <nav aria-label="Wiki pages" className={styles.panel}>
      <Typography variant="headline3" component="h4" className={styles.heading}>
        Pages
      </Typography>
      <List disablePadding>
        <WikiPageTreeItem
          node={root}
          title={rootTitle}
          currentWikiPageId={currentWikiPageId}
          expandedIds={expandedIds}
          onToggleExpanded={onToggleExpanded}
          getWikiPagePath={getWikiPagePath}
        />
      </List>
    </nav>
  )
}
