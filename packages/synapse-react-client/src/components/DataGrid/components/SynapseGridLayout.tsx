import { SynapseErrorBoundary } from '@/components/error/ErrorBanner'
import { useHeightToViewportBottom } from '@/utils/hooks/useHeightToViewportBottom'
import classNames from 'classnames'
import { ReactNode, useState } from 'react'
import styles from './SynapseGridLayout.module.scss'

export type SynapseGridLayoutProps = {
  /** Content shown above the grid content, such as the page title */
  header?: ReactNode
  /** Class name for the container around `children`, which excludes `header` and `sidebar` */
  contentClassName?: string
  /** A sidebar docked to the right of the header and grid content, such as the GridAgentSidebar */
  sidebar?: ReactNode
  children: ReactNode
}

/**
 * Lays out the grid page: an optional header above the grid content, with an optional sidebar
 * docked to the right of both. The sidebar takes its own width, and the header and content get the rest.
 * The layout runs from where it starts on the page to the bottom of the viewport, so the page
 * doesn't scroll. The header keeps its own height, and the content container is a flex column that
 * gets the rest, so a child can grow to fill it. When the viewport is too short for the header and
 * the content's minimum height, the header and content scroll beside the sidebar.
 * The header has its own error boundary, so an error in it leaves the grid content on screen.
 */
export function SynapseGridLayout({
  header,
  contentClassName,
  sidebar,
  children,
}: SynapseGridLayoutProps) {
  const [layoutElement, setLayoutElement] = useState<HTMLDivElement | null>(
    null,
  )
  const height = useHeightToViewportBottom(layoutElement)

  return (
    <div ref={setLayoutElement} className={styles.layout} style={{ height }}>
      <div className={styles.main}>
        <SynapseErrorBoundary>{header}</SynapseErrorBoundary>
        <div className={classNames(styles.content, contentClassName)}>
          {children}
        </div>
      </div>
      {sidebar}
    </div>
  )
}

export default SynapseGridLayout
