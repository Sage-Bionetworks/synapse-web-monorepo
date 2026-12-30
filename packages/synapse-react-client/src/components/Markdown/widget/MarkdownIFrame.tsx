import { ErrorBanner } from '@/components/error/ErrorBanner'
import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { Alert } from '@mui/material'

/**
 * Hosts whose HTTPS pages the `iframe` widget shows: Sage's own sites.
 */
export const IFRAME_WIDGET_ALLOWED_HOST_SUFFIXES = [
  '.synapse.org',
  '.sagebase.org',
] as const

/**
 * The other pages the `iframe` widget shows: those whose URL starts, ignoring case, with one of these. The web
 * client's Content Security Policy must allow each in `frame-src`.
 */
export const IFRAME_WIDGET_ALLOWED_URL_BASES = [
  'https://s3.amazonaws.com/static.synapse.org/',
  'https://docs.google.com/a/sagebase.org/forms/',
  'https://calendar.google.com/calendar/',
  'https://sage-bionetworks.shinyapps.io/',
  'https://publish.smartsheet.com/',
  'https://olssol.shinyapps.io/rwebgenie/',
  'https://sagebio.shinyapps.io/',
  'https://airtable.com/',
] as const

export const IFRAME_WIDGET_DEFAULT_HEIGHT_PX = 400

export const IFRAME_WIDGET_TITLE = 'External Website'

const HELP_EMAIL_ADDRESS = 'synapseInfo@sagebase.org'

function isAllowedIFrameUrl(url: URL): boolean {
  if (url.protocol !== 'https:') {
    return false
  }
  // The parsed URL is checked, so `..` can't step out of an allowed path into the page the browser would load
  const lowerCaseHref = url.href.toLowerCase()
  return (
    IFRAME_WIDGET_ALLOWED_HOST_SUFFIXES.some(suffix =>
      url.hostname.endsWith(suffix),
    ) ||
    IFRAME_WIDGET_ALLOWED_URL_BASES.some(base => lowerCaseHref.startsWith(base))
  )
}

export type IFrameWidgetFrame = { src: string; heightPx: number }

/**
 * The frame the `iframe` widget shows for its parameters, or `null` if the site isn't allowed.
 *
 * @param principalId the signed-in user to name to the site with a `principalId` query parameter, if any
 */
export function getIFrameWidgetFrame(
  { site = '', height }: Pick<MarkdownIFrameProps, 'site' | 'height'>,
  principalId?: string,
): IFrameWidgetFrame | null {
  let url: URL
  try {
    url = new URL(site)
  } catch {
    return null
  }
  if (!isAllowedIFrameUrl(url)) {
    return null
  }
  if (principalId) {
    url.searchParams.append('principalId', principalId)
  }
  const heightPx =
    height && /^\d+$/.test(height)
      ? Number(height)
      : IFRAME_WIDGET_DEFAULT_HEIGHT_PX
  return { src: url.href, heightPx }
}

export type MarkdownIFrameProps = {
  site?: string
  /** The frame's height in pixels */
  height?: string
  /** 'true' to tell the site who is signed in, with a `principalId` query parameter */
  includePrincipalId?: string
}

/**
 * The `iframe` widget (an "External Website"): shows a page from an allowed site in a frame, or a warning for any
 * other site.
 */
export default function MarkdownIFrame(props: MarkdownIFrameProps) {
  const { site = '', includePrincipalId } = props
  const { isAuthenticated } = useSynapseContext()
  const isValidSite = getIFrameWidgetFrame(props) !== null
  const sendsPrincipalId =
    isValidSite &&
    isAuthenticated &&
    includePrincipalId?.toLowerCase() === 'true'
  const { data: currentUserProfile, error: currentUserProfileError } =
    useGetCurrentUserProfile({
      enabled: sendsPrincipalId,
    })

  if (!isValidSite) {
    return (
      <Alert severity="warning">
        {`${site} is not a valid Site URL. Please contact us at ${HELP_EMAIL_ADDRESS} if you would like your Server added to the list of URLs that are allowed.`}
      </Alert>
    )
  }
  if (sendsPrincipalId && currentUserProfileError) {
    // The page asked to know who is signed in, so it isn't shown to them anonymously
    return <ErrorBanner error={currentUserProfileError} />
  }
  if (sendsPrincipalId && !currentUserProfile) {
    // Waits for the principal ID rather than loading the site twice
    return null
  }
  const frame = getIFrameWidgetFrame(
    props,
    sendsPrincipalId ? currentUserProfile?.ownerId : undefined,
  )!
  return (
    <iframe
      title={IFRAME_WIDGET_TITLE}
      src={frame.src}
      width="100%"
      height={frame.heightPx}
      style={{ border: 'none' }}
    />
  )
}
