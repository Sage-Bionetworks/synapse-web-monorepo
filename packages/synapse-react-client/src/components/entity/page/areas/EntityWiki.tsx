import type { WikiPageOrRootReference } from '@/synapse-queries/wiki/WikiPageReference'
import WikiPage from '@/components/Wiki/WikiPage/WikiPage'
import { getWikiPlacePath } from '@/utils/places/WikiPlaceToken'
import { EntityBundle, ObjectType } from '@sage-bionetworks/synapse-types'
import { useCallback, useMemo } from 'react'

export type EntityWikiProps = {
  bundle: EntityBundle
}

/** The wiki of an entity shown in a tab, if it has one; its pages link to their `Wiki:` places */
export default function EntityWiki({ bundle }: EntityWikiProps) {
  const { rootWikiId, permissions } = bundle
  const ownerObjectId = bundle.entity.id!
  const wikiPage = useMemo<WikiPageOrRootReference>(
    () => ({
      ownerObjectType: ObjectType.ENTITY,
      ownerObjectId,
      wikiPageId: rootWikiId,
    }),
    [ownerObjectId, rootWikiId],
  )
  const getWikiPagePath = useCallback(
    (wikiPageId: string) =>
      getWikiPlacePath({
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId,
        wikiPageId,
      }),
    [ownerObjectId],
  )
  if (!rootWikiId) {
    return null
  }
  return (
    <WikiPage
      wikiPage={wikiPage}
      getWikiPagePath={getWikiPagePath}
      canEdit={permissions.canCertifiedUserEdit}
    />
  )
}
