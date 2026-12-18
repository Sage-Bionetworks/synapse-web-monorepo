import { ImageFileHandle } from '@/components/widgets/ImageFileHandle'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { useGetEntity } from '@/synapse-queries/index'
import { getLinkToEntityPage } from '@/utils/functions/getSynapseWebClientLink'
import {
  FileEntity,
  FileHandle,
  FileHandleAssociateType,
  FileHandleAssociation,
} from '@sage-bionetworks/synapse-types'
import { CSSProperties, SyntheticEvent, useMemo, useState } from 'react'
import styles from './SynapseImage.module.scss'

/** The widest a scaled image is drawn, in pixels; a larger scaled width is reduced to this */
export const MAX_SCALED_IMAGE_WIDTH = 940

export type SynapseImageProps = {
  wikiId?: string
  synapseId?: string
  version?: number
  fileName?: string
  fileResults?: FileHandle[]
  params: {
    /** `Left` or `Right` floats the image so text wraps around it, `Center` centers it, anything else leaves it inline */
    align?: string
    /** A percentage of the image's natural width */
    scale?: string
    /** When set to anything but `true`, the image may be wider than its container */
    responsive?: string
    altText?: string
  }
}

function getAlignmentClassName(align: string | undefined) {
  switch (align?.trim().toLowerCase()) {
    case 'left':
      return styles.alignLeft
    case 'right':
      return styles.alignRight
    case 'center':
      return styles.alignCenter
    default:
      return undefined
  }
}

/**
 * The fraction of its natural width to draw an image at, or undefined to draw it at its natural size.
 * @param scale a percentage; `100`, a missing value, or one that is not a non-negative number leaves the natural size
 */
function getScaleFactor(scale: string | undefined): number | undefined {
  if (!scale || scale === '100') {
    return undefined
  }
  const factor = Number(scale) / 100
  return factor >= 0 ? factor : undefined
}

/**
 * The style of an image drawn as the image widget's `scale` and `responsive` parameters say.
 * @param naturalWidth the image's natural width, once it has loaded
 */
export function getSynapseImageStyle(
  {
    scale,
    responsive,
  }: Pick<SynapseImageProps['params'], 'scale' | 'responsive'>,
  naturalWidth?: number,
): CSSProperties {
  const scaleFactor = getScaleFactor(scale)
  return {
    maxWidth:
      responsive === undefined || responsive.toLowerCase() === 'true'
        ? '100%'
        : 'none',
    height: 'auto',
    width:
      scaleFactor !== undefined && naturalWidth
        ? Math.min(naturalWidth * scaleFactor, MAX_SCALED_IMAGE_WIDTH)
        : undefined,
    // A scaled image waits for its natural size, so it does not first appear at full size
    visibility:
      scaleFactor !== undefined && naturalWidth === undefined
        ? 'hidden'
        : undefined,
  }
}

function SynapseImage(props: SynapseImageProps) {
  const { synapseId, version, wikiId, fileResults, fileName, params } = props
  const { align, altText = '' } = params
  const [naturalWidth, setNaturalWidth] = useState<number>()

  const { data: fileEntity } = useGetEntity<FileEntity>(
    synapseId ?? '',
    version,
    {
      enabled: Boolean(synapseId),
    },
  )

  const attachment =
    !synapseId && fileName
      ? fileResults?.find(el => el.fileName === fileName)
      : undefined

  const fileHandleAssociation: FileHandleAssociation | undefined =
    useMemo(() => {
      if (synapseId && fileEntity) {
        return {
          associateObjectId: synapseId,
          associateObjectType: FileHandleAssociateType.FileEntity,
          fileHandleId: fileEntity.dataFileHandleId,
        }
      } else if (wikiId && attachment) {
        return {
          associateObjectId: wikiId,
          associateObjectType: FileHandleAssociateType.WikiAttachment,
          fileHandleId: attachment.id,
        }
      }
      return undefined
    }, [attachment, fileEntity, synapseId, wikiId])

  if (!synapseId && fileName && fileResults && !attachment) {
    return <ErrorBanner error={`Wiki attachment not found: ${fileName}`} />
  }

  if (!fileHandleAssociation) {
    return <></>
  }

  const style = getSynapseImageStyle(params, naturalWidth)

  const image = (
    <ImageFileHandle
      fileHandleAssociation={fileHandleAssociation}
      imgProps={{
        alt: altText,
        className: getAlignmentClassName(align),
        style,
        onLoad: (event: SyntheticEvent<HTMLImageElement>) =>
          setNaturalWidth(event.currentTarget.naturalWidth),
      }}
    />
  )

  if (synapseId) {
    return (
      <a
        href={getLinkToEntityPage(synapseId)}
        aria-label={altText ? undefined : synapseId}
      >
        {image}
      </a>
    )
  }
  return image
}
export default SynapseImage
