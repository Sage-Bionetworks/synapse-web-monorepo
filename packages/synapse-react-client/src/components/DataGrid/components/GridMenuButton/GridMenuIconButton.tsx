import IconButton, { IconButtonProps } from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { AnchorHTMLAttributes } from 'react'
import styles from './GridMenuButton.module.scss'

export type GridMenuIconButtonProps = Omit<IconButtonProps, 'aria-label'> &
  Pick<AnchorHTMLAttributes<HTMLAnchorElement>, 'target' | 'rel'> & {
    /** The button's accessible name, also shown in its tooltip */
    label: string
  }

/** An icon-only counterpart to GridMenuButton, named by `label` */
export default function GridMenuIconButton({
  label,
  ...props
}: GridMenuIconButtonProps) {
  return (
    <Tooltip title={label}>
      <IconButton {...props} aria-label={label} className={styles.iconButton} />
    </Tooltip>
  )
}
