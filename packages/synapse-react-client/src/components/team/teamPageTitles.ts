/** The document title of a team's page: `Team - <name>`, as SynapseWebClient titled it */
export const getTeamPageTitle = (teamName: string) => `Team - ${teamName}`

/**
 * The document title of a team search: `Searching for Team: <term>`, as SynapseWebClient titled it, or none (the app's
 * default) without a term
 */
export const getTeamSearchPageTitle = (searchTerm: string) =>
  searchTerm ? `Searching for Team: ${searchTerm}` : undefined
