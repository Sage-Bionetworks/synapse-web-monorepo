import { ObjectType, WikiPageKey } from '@sage-bionetworks/synapse-types'

/** The owner types that can have a wiki. */
export type WikiOwnerType =
  | ObjectType.ENTITY
  | ObjectType.EVALUATION
  | ObjectType.ACCESS_REQUIREMENT

/** A wiki page, by its owner and ID. */
export type WikiPageReference = WikiPageKey & {
  ownerObjectType: WikiOwnerType
}

/** A wiki page, or the owner's root page when `wikiPageId` is absent. */
export type WikiPageOrRootReference = Omit<WikiPageReference, 'wikiPageId'> &
  Partial<Pick<WikiPageReference, 'wikiPageId'>>
