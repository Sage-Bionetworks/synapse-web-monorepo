import { useSynapseContext } from '@/utils/context/SynapseContext'
import { useConstant } from '@/utils/hooks/useConstant'
import Refresh from '@mui/icons-material/Refresh'
import { Alert, Button } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

export const ENTITY_REFRESH_INTERVAL_MS = 60_000
export const OUT_OF_DATE_TEXT =
  'This view is out of date and needs to be refreshed.'
export const REFRESH_TEXT = 'Refresh'

export type EntityRefreshAlertProps = {
  entityId: string
  /** The etag of the entity as the page shows it */
  etag: string
  /**
   * When the page loaded `etag`, in milliseconds since the epoch; the first check is due a minute after it
   * @default the time the alert is first shown
   */
  etagLoadedAt?: number
  /** Loads the page's data of the entity again */
  onRefresh: () => void
  className?: string
}

/**
 * Checks the entity every minute, and once it has changed since the page loaded it (its etag differs from `etag`),
 * says so with a button that refreshes the page's data. Key it by `etag`, so a page that loads the changed entity
 * starts checking again from it.
 */
export default function EntityRefreshAlert({
  entityId,
  etag,
  etagLoadedAt,
  onRefresh,
  className,
}: EntityRefreshAlertProps) {
  const { synapseClient, keyFactory } = useSynapseContext()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const shownAt = useConstant(Date.now)
  const { data: latestEtag } = useQuery({
    queryKey: keyFactory.getEntityEtagPollQueryKey(entityId, etag),
    queryFn: async () =>
      (
        await synapseClient.entityServicesClient.getRepoV1EntityId({
          id: entityId,
        })
      ).etag,
    // The page has just loaded the etag, so the first check waits until one is due
    initialData: etag,
    initialDataUpdatedAt: etagLoadedAt ?? shownAt,
    staleTime: ENTITY_REFRESH_INTERVAL_MS,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    // A failed check stops checking, as does a change, which stays known until the page refreshes
    refetchInterval: query =>
      query.state.status === 'error' || query.state.data !== etag
        ? false
        : ENTITY_REFRESH_INTERVAL_MS,
  })

  if (isRefreshing || latestEtag == null || latestEtag === etag) {
    return null
  }
  return (
    <Alert
      className={className}
      severity="info"
      action={
        <Button
          size="small"
          variant="outlined"
          startIcon={<Refresh />}
          onClick={() => {
            setIsRefreshing(true)
            onRefresh()
          }}
        >
          {REFRESH_TEXT}
        </Button>
      }
    >
      <strong>{OUT_OF_DATE_TEXT}</strong>
    </Alert>
  )
}
