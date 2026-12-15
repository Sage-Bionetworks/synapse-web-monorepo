import { ReactNode } from 'react'
import SWCHeader, {
  SWCHeaderProps,
} from 'synapse-react-client/components/layout/SWCHeader'
import styles from './PlacePageLayout.module.scss'

export type PlacePageLayoutProps = {
  header: SWCHeaderProps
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
      <SWCHeader {...header} />
      {banner}
      <div className={hasCloseContent ? styles.closeContent : styles.content}>
        {children}
      </div>
    </>
  )
}
