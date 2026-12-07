import GridMenuIconButton from '@/components/DataGrid/components/GridMenuButton/GridMenuIconButton'
import MenuIcon from '@mui/icons-material/Menu'
import {
  CircularProgress,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
} from '@mui/material'
import { useId, useState } from 'react'
import { GridToolbarAction } from './GridToolbarAction'

export const GRID_TOOLBAR_OVERFLOW_MENU_LABEL = 'More actions'

type GridToolbarOverflowMenuProps = {
  actions: GridToolbarAction[]
}

/** A menu button holding the toolbar actions that do not fit in the toolbar */
export function GridToolbarOverflowMenu({
  actions,
}: GridToolbarOverflowMenuProps) {
  const buttonId = useId()
  const menuId = useId()
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const isOpen = anchorEl !== null
  const closeMenu = () => setAnchorEl(null)

  return (
    <>
      <GridMenuIconButton
        id={buttonId}
        label={GRID_TOOLBAR_OVERFLOW_MENU_LABEL}
        aria-haspopup="true"
        aria-controls={isOpen ? menuId : undefined}
        aria-expanded={isOpen ? 'true' : undefined}
        onClick={event => setAnchorEl(event.currentTarget)}
      >
        <MenuIcon />
      </GridMenuIconButton>
      <Menu
        id={menuId}
        anchorEl={anchorEl}
        open={isOpen}
        onClose={closeMenu}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ list: { 'aria-labelledby': buttonId } }}
      >
        {/* MenuItems are the Menu's direct children, so it can read their disabled state and give
            them focus */}
        {actions.map((action, index) => {
          const labelId = `${menuId}-item-${index}`
          return (
            <MenuItem
              key={action.id}
              disabled={action.disabled === true || action.loading === true}
              onClick={() => {
                closeMenu()
                action.onClick()
              }}
            >
              <ListItemIcon>
                {action.loading ? (
                  <CircularProgress size={20} aria-labelledby={labelId} />
                ) : (
                  action.icon
                )}
              </ListItemIcon>
              <ListItemText id={labelId}>{action.label}</ListItemText>
            </MenuItem>
          )
        })}
      </Menu>
    </>
  )
}

export default GridToolbarOverflowMenu
