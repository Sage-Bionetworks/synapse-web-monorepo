import { ReactElement, ReactNode } from 'react'

/**
 * An action that GridToolbar shows as a button, or as an item in its overflow menu when the
 * toolbar is too narrow for its buttons.
 */
export type GridToolbarAction = {
  /** Identifies the action among the toolbar's actions */
  id: string
  /** The action's name, on its button and its menu item */
  label: string
  icon: ReactElement
  onClick: () => void
  disabled?: boolean
  /** Whether the action is in progress, which shows a spinner and disables the action */
  loading?: boolean
  /**
   * Shown in the toolbar in place of the action's default button, for an action whose button does
   * more than its menu item. The menu item still uses `label`, `icon` and `onClick`.
   */
  button?: ReactNode
}
