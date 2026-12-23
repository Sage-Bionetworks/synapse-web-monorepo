/** What the page showing the entity action menu supplies; navigation goes through the host's router */
export type EntityActionHost = {
  /** The entity changed in a way the page must reload for */
  onEntityUpdated?: (entityId: string) => void
  /** Path of a wiki page of the entity being shown (undefined = root) */
  getWikiPagePath: (wikiPageId?: string) => string
}
