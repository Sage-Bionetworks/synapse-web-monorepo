import { FileDragState } from '@/utils/hooks/useFileDrop'
import classNames from 'classnames'
import { ReactNode } from 'react'
import styles from './FileDropOverlay.module.scss'

export const FILE_DROP_ZONE_LABEL = 'File drop zone'

export type FileDropOverlayProps = {
  /** How the files being dragged are placed; over the drop target, the overlay is outlined in the primary color */
  dragState: FileDragState
  /** Lays out the overlay's content */
  className?: string
  /** What the overlay says, such as what dropping the files does */
  children: ReactNode
}

/** A drop zone that covers its positioned parent while files are dragged; render it only while it is to be shown */
export default function FileDropOverlay({
  dragState,
  className,
  children,
}: FileDropOverlayProps) {
  return (
    <section
      aria-label={FILE_DROP_ZONE_LABEL}
      className={classNames(styles.dropZone, className, {
        [styles.active]: dragState === 'overTarget',
      })}
    >
      {children}
    </section>
  )
}
