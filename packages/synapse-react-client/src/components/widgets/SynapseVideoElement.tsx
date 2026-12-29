import { CSSProperties } from 'react'

export type SynapseVideoElementProps = {
  /** URL of the video file */
  src: string
  /** URL of a WebVTT file with the video's subtitles */
  subtitlesSrc?: string
  width: string | number
  height: string | number
  style?: CSSProperties
}

/**
 * A player for a video stored in Synapse, at a URL Synapse gave for it.
 */
export default function SynapseVideoElement(props: SynapseVideoElementProps) {
  const { src, subtitlesSrc, width, height, style } = props
  return (
    <video
      controls
      width={width}
      height={height}
      style={style}
      data-testid="synapse-video-url"
      crossOrigin="anonymous"
    >
      <source src={src} />
      {subtitlesSrc && <track src={subtitlesSrc} kind="subtitles" default />}
      It does not support the HTML5 Video element.
    </video>
  )
}
