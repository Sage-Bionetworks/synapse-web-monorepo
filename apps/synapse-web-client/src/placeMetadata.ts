import type { MetaDescriptor } from 'react-router'

/** A link of a page's crawler summary, to a page the crawler should also find */
export type PlaceSummaryLink = {
  href: string
  label: string
  description?: string
}

/** What a place's page tells crawlers and link previews about itself, from the server's anonymous view of Synapse. */
export type PlaceMetadata = {
  title: string
  description?: string
  robots?: 'noindex'
  /** Structured data about the page, e.g. a dataset's Croissant metadata; crawlers only */
  jsonLd?: object
  /** The Open Graph profile of a user's page; crawlers only */
  profile?: { firstName?: string; lastName?: string; username?: string }
  /** The page in plain text, shown until the page runs in the browser */
  summary?: {
    heading: string
    text?: string
    /** Further facts about the page; crawlers only */
    details?: string[]
    /** The pages this one leads to; crawlers only */
    links?: PlaceSummaryLink[]
  }
}

/** The first sentence of the app's description, which SynapseWebClient appended to an entity's generic description */
export const SYNAPSE_PLATFORM_DESCRIPTION =
  'Synapse is a platform for supporting scientific collaborations centered around shared biomedical data sets.'

/** The app's title, for any page that has none of its own */
export const SYNAPSE_TITLE = 'Synapse | Sage Bionetworks'
/** The app's description, for any page that has none of its own */
export const SYNAPSE_DESCRIPTION = `${SYNAPSE_PLATFORM_DESCRIPTION} Our goal is to make biomedical research more transparent, more reproducible, and more accessible to a broader audience of scientists. Synapse serves as the host site for a variety of scientific collaborations, individual research projects, and DREAM challenges.`

// SynapseWebClient's limits for link previews (HtmlInjectionFilter)
export const MAX_SOCIAL_TITLE_LENGTH = 70
export const MAX_SOCIAL_DESCRIPTION_LENGTH = 200
// SynapseWebClient sent the whole text, which can be a long wiki; search engines show far less
export const MAX_DESCRIPTION_LENGTH = 300

const ELLIPSIS = '...'

/** Shortens text to at most `maxLength` characters, ending it with `...`, as SynapseWebClient did. */
export function truncate(text: string, maxLength: number): string {
  return text.length > maxLength
    ? text.substring(0, maxLength - ELLIPSIS.length) + ELLIPSIS
    : text
}

/**
 * The page's meta tags for its metadata: the title and descriptions with SynapseWebClient's limits, the page's URL,
 * and whether crawlers may index it. Tags the metadata has no value for are left to the app's defaults.
 */
export function getPlaceMetaDescriptors(
  metadata: PlaceMetadata | null,
  pageUrl: string,
): MetaDescriptor[] {
  const descriptors: MetaDescriptor[] = [
    { property: 'og:url', content: pageUrl },
  ]
  if (!metadata) {
    return descriptors
  }
  const { title, description, robots, jsonLd, profile } = metadata
  descriptors.push(
    { title },
    { property: 'og:title', content: title },
    {
      name: 'twitter:title',
      content: truncate(title, MAX_SOCIAL_TITLE_LENGTH),
    },
  )
  if (description) {
    const socialDescription = truncate(
      description,
      MAX_SOCIAL_DESCRIPTION_LENGTH,
    )
    descriptors.push(
      {
        name: 'description',
        content: truncate(description, MAX_DESCRIPTION_LENGTH),
      },
      { property: 'og:description', content: socialDescription },
      { name: 'twitter:description', content: socialDescription },
    )
  }
  if (robots) {
    descriptors.push({ name: 'robots', content: robots })
  }
  const profileTags = {
    'profile:first_name': profile?.firstName,
    'profile:last_name': profile?.lastName,
    'profile:username': profile?.username,
  }
  for (const [property, content] of Object.entries(profileTags)) {
    if (content) {
      descriptors.push({ property, content })
    }
  }
  if (jsonLd) {
    descriptors.push({ 'script:ld+json': jsonLd })
  }
  return descriptors
}
