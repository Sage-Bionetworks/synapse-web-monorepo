/** What a place's page tells crawlers and link previews about itself, from the server's anonymous view of Synapse. */
export type PlaceMetadata = {
  title: string
  description?: string
  robots?: 'noindex'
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
