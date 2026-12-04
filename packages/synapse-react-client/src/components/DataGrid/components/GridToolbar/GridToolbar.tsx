import GridMenuButton from '@/components/DataGrid/components/GridMenuButton/GridMenuButton'
import GridMenuIconButton from '@/components/DataGrid/components/GridMenuButton/GridMenuIconButton'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined'
import Typography from '@mui/material/Typography'
import classNames from 'classnames'
import { ReactNode, useState } from 'react'
import styles from './GridToolbar.module.scss'
import { GridToolbarAction } from './GridToolbarAction'
import { GridToolbarOverflowMenu } from './GridToolbarOverflowMenu'
import { useCollapseToFit } from '@/utils/hooks/useCollapseToFit'

export const GRID_HELP_LABEL = 'Help and Instructions'
export const GRID_HELP_URL =
  'https://docs.synapse.org/synapse-docs/managing-metadata-with-curator'

export type GridToolbarProps = {
  /** Shows a syncing indicator after the help link and `startContent`, in space kept for it while idle */
  isSyncing: boolean
  /** Shown beside the help link, such as a summary of the grid's state */
  startContent?: ReactNode
  /** Actions that move into an overflow menu when the toolbar is too narrow for all of its content */
  secondaryActions: GridToolbarAction[]
  /** Actions that stay in the toolbar however narrow it is, shown after the secondary actions */
  primaryActions?: ReactNode
}

/**
 * The toolbar above the grid: a help link and `startContent` at the start, and the actions at the
 * end. When its own width is too narrow for all of its content on one line, it collapses: the help
 * link becomes icon-only and the secondary actions move into an overflow menu. Its width, not the
 * viewport's, decides this, because a sidebar beside the grid changes the width it has.
 */
export function GridToolbar({
  isSyncing,
  startContent,
  secondaryActions,
  primaryActions,
}: GridToolbarProps) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [row, setRow] = useState<HTMLDivElement | null>(null)
  const isCollapsed = useCollapseToFit(container, row)

  return (
    <div ref={setContainer}>
      <div
        ref={setRow}
        className={classNames(
          styles.row,
          isCollapsed ? styles.collapsed : styles.expanded,
        )}
      >
        <div className={styles.start}>
          <HelpLink iconOnly={isCollapsed} />
          {startContent}
          <SyncingIndicator isSyncing={isSyncing} />
        </div>
        {isCollapsed
          ? secondaryActions.length > 0 && (
              <GridToolbarOverflowMenu actions={secondaryActions} />
            )
          : secondaryActions.map(action => (
              <GridToolbarActionButton key={action.id} action={action} />
            ))}
        {primaryActions}
      </div>
    </div>
  )
}

function SyncingIndicator({ isSyncing }: { isSyncing: boolean }) {
  // Syncing starts and stops with every edit. Keeping the indicator's space while idle means that
  // never shifts the toolbar's content or changes whether it fits on one line.
  return (
    <div
      className={classNames(styles.syncingIndicator, !isSyncing && styles.idle)}
      aria-hidden={!isSyncing}
    >
      <SynapseSpinner size={16} margin="0" />
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        Syncing…
      </Typography>
    </div>
  )
}

function HelpLink({ iconOnly }: { iconOnly: boolean }) {
  const linkProps = {
    href: GRID_HELP_URL,
    target: '_blank',
    rel: 'noopener noreferrer',
  }
  if (iconOnly) {
    return (
      <GridMenuIconButton label={GRID_HELP_LABEL} {...linkProps}>
        <HelpOutlineOutlined />
      </GridMenuIconButton>
    )
  }
  return (
    <GridMenuButton
      variant="outlined"
      startIcon={<HelpOutlineOutlined />}
      {...linkProps}
    >
      {GRID_HELP_LABEL}
    </GridMenuButton>
  )
}

function GridToolbarActionButton({ action }: { action: GridToolbarAction }) {
  return (
    <GridMenuButton
      variant="outlined"
      startIcon={action.icon}
      onClick={action.onClick}
      disabled={action.disabled}
      loading={action.loading}
    >
      {action.label}
    </GridMenuButton>
  )
}

export default GridToolbar
