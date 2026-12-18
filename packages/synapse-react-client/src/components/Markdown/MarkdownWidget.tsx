import { lazy, Suspense } from 'react'
import { SynapseErrorBoundary } from '../error/ErrorBanner'
import type { MarkdownAttachmentPreviewProps } from './widget/MarkdownAttachmentPreview'
import type { ButtonLinkWidgetParams } from './widget/MarkdownButton'
import type { MarkdownEntityPreviewProps } from './widget/MarkdownEntityPreview'
import type { MarkdownIDUReportProps } from './widget/MarkdownIDUReport'
import type { MarkdownIFrameProps } from './widget/MarkdownIFrame'
import type { MarkdownProvenanceGraphProps } from './widget/MarkdownProvenanceGraph'
import type { ImageWidgetParams } from './widget/MarkdownSynapseImage'
import type { MarkdownSynapsePlotProps } from './widget/MarkdownSynapsePlot'
import type { MarkdownSynapseTableProps } from './widget/MarkdownSynapseTable'
import type { MarkdownUserOrTeamBadgeProps } from './widget/MarkdownUserOrTeamBadge'
import type { MarkdownUserBadgeProps } from './widget/MarkdownUserBadge'
import type { MarkdownVideoProps } from './widget/MarkdownVideo'

// Lazy load all widgets -- some can be large & cyclical component trees that will prevent bundle-splitting if we do not dynamically import them
const MarkdownVideo = lazy(() => import('./widget/MarkdownVideo'))
const MarkdownEntityPreview = lazy(
  () => import('./widget/MarkdownEntityPreview'),
)
const MarkdownIDUReport = lazy(() => import('./widget/MarkdownIDUReport'))
const MarkdownProvenanceGraph = lazy(
  () => import('./widget/MarkdownProvenanceGraph'),
)
const MarkdownSynapseImage = lazy(() => import('./widget/MarkdownSynapseImage'))
const MarkdownSynapsePlot = lazy(() => import('./widget/MarkdownSynapsePlot'))
const MarkdownUserOrTeamBadge = lazy(
  () => import('./widget/MarkdownUserOrTeamBadge'),
)
const MarkdownButton = lazy(() => import('./widget/MarkdownButton'))
const MarkdownSynapseTable = lazy(() => import('./widget/MarkdownSynapseTable'))
const MarkdownTableOfContents = lazy(
  () => import('./widget/MarkdownTableOfContents'),
)
const MarkdownIFrame = lazy(() => import('./widget/MarkdownIFrame'))
const MarkdownUserBadge = lazy(() => import('./widget/MarkdownUserBadge'))
const MarkdownWikiFilesPreview = lazy(
  () => import('./widget/MarkdownWikiFilesPreview'),
)
const MarkdownAttachmentPreview = lazy(
  () => import('./widget/MarkdownAttachmentPreview'),
)

type ButtonLink = {
  widgetType: 'buttonlink'
  widgetParamsMapped: ButtonLinkWidgetParams
}

type Image = {
  widgetType: 'image'
  widgetParamsMapped: ImageWidgetParams
}

type ImageLink = {
  widgetType: 'imageLink'
  widgetParamsMapped: ImageWidgetParams
}

type Plot = {
  widgetType: 'plot'
  widgetParamsMapped: MarkdownSynapsePlotProps
}

type TableOfContents = {
  widgetType: 'toc'
  widgetParamsMapped: never
}

type UserBadge = {
  widgetType: 'badge'
  widgetParamsMapped: MarkdownUserOrTeamBadgeProps
}

type IDUReport = {
  widgetType: 'iduReport'
  widgetParamsMapped: MarkdownIDUReportProps
}

type Video = {
  widgetType: 'video' | 'vimeo' | 'youtube'
  widgetParamsMapped: MarkdownVideoProps
}

type SynapseTableMarkdown = {
  widgetType: 'synapsetable'
  widgetParamsMapped: MarkdownSynapseTableProps
}

type ProvenanceGraph = {
  widgetType: 'provenance'
  widgetParamsMapped: MarkdownProvenanceGraphProps
}

type Preview = {
  widgetType: 'preview'
  widgetParamsMapped: MarkdownEntityPreviewProps
}

type IFrame = {
  widgetType: 'iframe'
  widgetParamsMapped: MarkdownIFrameProps
}

type LegacyUserBadge = {
  widgetType: 'userbadge'
  widgetParamsMapped: MarkdownUserBadgeProps
}

type WikiFilesPreview = {
  widgetType: 'wikifilepreview'
  widgetParamsMapped: never
}

type AttachmentPreview = {
  widgetType: 'previewattachment'
  widgetParamsMapped: MarkdownAttachmentPreviewProps
}

/** Markers that tell SynapseWebClient whether to list a wiki's subpages; they show nothing in the page itself */
type WikiSubpagesMarker = {
  widgetType: 'wikipages' | 'nowikipages'
  widgetParamsMapped: never
}

type MarkdownWidgetDefinition =
  | ButtonLink
  | Image
  | ImageLink
  | Plot
  | TableOfContents
  | UserBadge
  | IDUReport
  | Video
  | SynapseTableMarkdown
  | ProvenanceGraph
  | Preview
  | IFrame
  | LegacyUserBadge
  | WikiFilesPreview
  | AttachmentPreview
  | WikiSubpagesMarker

export type MarkdownWidgetProps = MarkdownWidgetDefinition & {
  originalMarkup: string
}

function MarkdownWidget(props: MarkdownWidgetProps) {
  const { widgetType, widgetParamsMapped, originalMarkup } = props
  switch (widgetType) {
    case 'buttonlink':
      return <MarkdownButton {...widgetParamsMapped} />
    case 'image':
    case 'imageLink':
      return <MarkdownSynapseImage {...widgetParamsMapped} />
    case 'plot':
      return <MarkdownSynapsePlot {...widgetParamsMapped} />
    case 'toc':
      return <MarkdownTableOfContents originalMarkup={originalMarkup} />
    case 'badge':
      return <MarkdownUserOrTeamBadge {...widgetParamsMapped} />
    case 'iduReport':
      return <MarkdownIDUReport {...widgetParamsMapped} />
    case 'video':
    case 'vimeo':
    case 'youtube':
      return <MarkdownVideo {...widgetParamsMapped} />
    case 'synapsetable':
      return <MarkdownSynapseTable {...widgetParamsMapped} />
    case 'provenance':
      return <MarkdownProvenanceGraph {...widgetParamsMapped} />
    case 'preview':
      return <MarkdownEntityPreview {...widgetParamsMapped} />
    case 'iframe':
      return <MarkdownIFrame {...widgetParamsMapped} />
    case 'userbadge':
      return <MarkdownUserBadge {...widgetParamsMapped} />
    case 'wikifilepreview':
      return <MarkdownWikiFilesPreview />
    case 'previewattachment':
      return <MarkdownAttachmentPreview {...widgetParamsMapped} />
    case 'wikipages':
    case 'nowikipages':
      return null
    default:
      console.warn(`Unsupported widget: ${widgetType}.`)
      return <></>
  }
}

export default function MarkdownWidgetWithWrapper(props: MarkdownWidgetProps) {
  // Wrap the widget in an error boundary and suspense
  return (
    <SynapseErrorBoundary>
      <Suspense>
        <MarkdownWidget {...props} />
      </Suspense>
    </SynapseErrorBoundary>
  )
}
