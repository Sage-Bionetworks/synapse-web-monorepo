import { ReactNode } from 'react'
import SWCHeader, { SWCHeaderProps } from './SWCHeader'
import styles from './PlacePageLayout.module.scss'

export type PlacePageLayoutProps = {
  /** A place with no header shows only its content, as far below the global header as any place's content */
  header?: SWCHeaderProps
  /** Shown between the header and the content */
  banner?: ReactNode
  /** Following's content sat 30px below what came before it in SynapseWebClient, not 60px */
  hasCloseContent?: true
  children: ReactNode
}

/** A place's page as SynapseWebClient laid it out: its header, an optional banner, then its content. */
export default function PlacePageLayout({
  header,
  banner,
  hasCloseContent,
  children,
}: PlacePageLayoutProps) {
  return (
    <>
      {header && <SWCHeader {...header} />}
      {banner}
      <div
        className={`pageContent ${hasCloseContent ? styles.closeContent : styles.content}`}
      >
        {children}
      </div>
    </>
  )
}
