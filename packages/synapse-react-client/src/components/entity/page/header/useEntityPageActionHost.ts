import { EntityActionHost } from '@/components/entity/actions/EntityActionHost'
import { invalidateAllQueriesForEntity } from '@/synapse-queries/QueryFilterUtils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'

/** The host of every action menu on the page of an entity in the given project */
export function useEntityPageActionHost(projectId: string): EntityActionHost {
  const queryClient = useQueryClient()
  const { keyFactory } = useSynapseContext()
  return useMemo(
    () => ({
      onEntityUpdated: (entityId: string) => {
        void invalidateAllQueriesForEntity(queryClient, keyFactory, entityId)
      },
      getWikiPagePath: (wikiPageId?: string) =>
        getSynapsePlacePath({
          entityId: projectId,
          area: 'wiki',
          areaToken: wikiPageId,
        }),
    }),
    [queryClient, keyFactory, projectId],
  )
}
