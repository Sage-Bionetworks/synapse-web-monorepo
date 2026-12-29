import { IconButton, Tooltip } from '@mui/material'
import { ReactNode } from 'react'

export type CommandButtonProps = {
  /** The button's accessible name */
  label: string
  /** @default label */
  tooltip?: string
  onClick: () => void
  disabled?: boolean
  /** The icon */
  children: ReactNode
}

/** An icon button with a tooltip, for a command on a discussion thread or reply */
export default function CommandButton({
  label,
  tooltip = label,
  onClick,
  disabled,
  children,
}: CommandButtonProps) {
  return (
    <Tooltip title={tooltip}>
      {/* The span lets the tooltip show while the button is disabled */}
      <span>
        <IconButton aria-label={label} onClick={onClick} disabled={disabled}>
          {children}
        </IconButton>
      </span>
    </Tooltip>
  )
}
