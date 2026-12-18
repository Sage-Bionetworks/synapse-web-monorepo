import WideButton from '@/components/styled/WideButton'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getPathFromLegacyHashUrl } from '@/utils/places/LegacyHashUrl'
import { ButtonProps } from '@mui/material'
import classNames from 'classnames'
import { Link as RouterLink, useInRouterContext } from 'react-router'
import styles from './MarkdownButton.module.scss'
import { useWidgetPrincipalId } from './useWidgetPrincipalId'

export type ButtonLinkWidgetParams = {
  /** `Left` or `Right` floats the button so text wraps around it, `Center` centers it */
  align?: string
  highlight?: string
  url?: string
  text?: string
  /** `true` or `false` to choose whether the link opens in a new window; by default, only links to other sites do */
  openNewWindow?: string
  /** The button's CSS width, e.g. `200px` */
  width?: string
  /** `true` to tell the linked page who is signed in, with a `synapseUserId` query parameter */
  includePrincipalId?: string
}

/** The query parameter that names the signed-in user to the linked page */
export const BUTTON_LINK_USER_ID_PARAM = 'synapseUserId'

/**
 * The URL a button link goes to: a link in the legacy `#!Place` form goes to the place's path, and when `principalId`
 * is given it is added as the `synapseUserId` query parameter, ahead of any `#fragment`.
 */
export function getButtonLinkHref(url: string, principalId?: string): string {
  const href = getPathFromLegacyHashUrl({ hash: url }) ?? url
  if (!principalId) {
    return href
  }
  const fragmentStart = href.includes('#') ? href.indexOf('#') : href.length
  const beforeFragment = href.slice(0, fragmentStart)
  const separator = beforeFragment.includes('?') ? '&' : '?'
  return `${beforeFragment}${separator}${BUTTON_LINK_USER_ID_PARAM}=${encodeURIComponent(principalId)}${href.slice(fragmentStart)}`
}

/**
 * Whether an absolute link goes to a site other than the page's, as SynapseWebClient's ButtonLinkWidget decides which
 * links open in a new window. While rendering on the server, with no page, the portal endpoint stands in for it.
 */
export function isLinkToOtherSite(
  href: string,
  pageOrigin: string | undefined = globalThis.location?.origin,
): boolean {
  if (!href.startsWith('http')) {
    return false
  }
  if (!pageOrigin) {
    return !href.startsWith(getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT))
  }
  try {
    return new URL(href).origin !== pageOrigin
  } catch {
    return true
  }
}

function getAlignmentClassName(align: string): string | undefined {
  switch (align) {
    case 'left':
      return styles.alignLeft
    case 'right':
      return styles.alignRight
    default:
      return undefined
  }
}

export default function MarkdownButton(
  widgetParamsMapped: ButtonLinkWidgetParams,
) {
  const {
    align = '',
    highlight = '',
    url = '',
    text,
    openNewWindow,
    width,
    includePrincipalId,
  } = widgetParamsMapped
  const isHighlight = highlight.toLowerCase() === 'true'
  const alignLowerCase = align.trim().toLowerCase()
  const buttonIsCenterAligned = alignLowerCase === 'center'
  const buttonColor = isHighlight ? 'secondary' : 'neutral'
  const { principalId, isPending, error } =
    useWidgetPrincipalId(includePrincipalId)
  // The linked page asked to know who is signed in
  const lacksPrincipalId = isPending || error !== null
  const href = getButtonLinkHref(url, principalId)
  // By default, only links to other sites open in a new window
  const opensNewWindow =
    openNewWindow === undefined
      ? isLinkToOtherSite(href)
      : openNewWindow.toLowerCase() === 'true'
  const inRouterContext = useInRouterContext()

  let linkProps: Partial<ButtonProps> & {
    target?: string
    rel?: string
    to?: string
  }

  if (lacksPrincipalId) {
    linkProps = {
      component: 'a',
      disabled: true,
    }
  } else if (opensNewWindow) {
    linkProps = {
      href,
      target: '_blank',
      rel: 'noopener noreferrer',
      component: 'a',
    }
  } else if (inRouterContext && !href.startsWith('http')) {
    // For internal links, if we are in a react-router context, we want to use the RouterLink
    linkProps = {
      to: href,
      component: RouterLink,
    }
  } else {
    linkProps = {
      href,
      component: 'a',
    }
  }

  const button = (
    <WideButton
      variant="contained"
      color={buttonColor}
      {...linkProps}
      className={classNames(
        !buttonIsCenterAligned && url && styles.spaced,
        getAlignmentClassName(alignLowerCase),
      )}
      // An inline style, unlike `sx`, sets the author's width as one property's value, which the browser drops when
      // it isn't a valid width
      style={width ? { width, minWidth: 0 } : undefined}
      sx={{
        '&:hover': {
          backgroundColor: isHighlight ? undefined : 'secondary.main',
          color: 'white',
        },
      }}
    >
      {text}
    </WideButton>
  )

  return (
    <span
      className={classNames(
        styles.buttonLink,
        buttonIsCenterAligned && styles.centered,
      )}
    >
      {button}
    </span>
  )
}
