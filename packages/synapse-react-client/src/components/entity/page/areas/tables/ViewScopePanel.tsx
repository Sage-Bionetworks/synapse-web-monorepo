import AvailableEvaluationQueueList from '@/components/ChallengeSubmission/AvailableEvaluationQueueList'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { useGetEntityHeaders } from '@/synapse-queries/entity/useGetEntityHeaders'
import { useGetEvaluationsInfinite } from '@/synapse-queries/evaluation/useEvaluation'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import Close from '@mui/icons-material/Close'
import Edit from '@mui/icons-material/Edit'
import {
  Box,
  Button,
  IconButton,
  Link,
  Skeleton,
  Typography,
} from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { ReferenceList } from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'
import { Link as RouterLink } from 'react-router'
import areaStyles from '../EntityAreas.module.scss'
import styles from './ViewScopePanel.module.scss'

export const VIEW_SCOPE_TITLE = 'Scope'
export const EDIT_SCOPE_TEXT = 'Edit Scope'
export const CLOSE_SCOPE_LABEL = 'Close Scope'
export const EMPTY_SCOPE_TEXT = '- Empty'

export type ViewScopePanelProps = {
  entityType: typeof EntityType.entityview | typeof EntityType.submissionview
  /** The containers (entity view) or evaluation queues (submission view) the view's rows come from */
  scopeIds: string[]
  /** Whether the user may edit the scope of the version shown */
  canEdit: boolean
  onEditScope: () => void
  onClose: () => void
}

/** Links to the containers an entity view's rows come from, each opening in a new tab, with its ID */
function EntityViewScope({ scopeIds }: { scopeIds: string[] }) {
  const references = useMemo<ReferenceList>(
    () => scopeIds.map(targetId => ({ targetId })),
    [scopeIds],
  )
  const {
    data: headers,
    isLoading,
    error,
  } = useGetEntityHeaders(references, { enabled: scopeIds.length > 0 })
  if (scopeIds.length === 0) {
    return (
      <Typography variant="body1" sx={{ fontStyle: 'italic' }}>
        {EMPTY_SCOPE_TEXT}
      </Typography>
    )
  }
  if (error) {
    return <ErrorBanner error={error} />
  }
  if (isLoading || !headers) {
    return <Skeleton width={200} />
  }
  return (
    <ul className={styles.containerList}>
      {headers.results.map(header => (
        <li key={header.id} className={styles.container}>
          <Link
            component={RouterLink}
            to={getSynapsePlacePath({ entityId: header.id })}
            target="_blank"
            rel="noopener"
          >
            {header.name}
          </Link>{' '}
          ({header.id})
        </li>
      ))}
    </ul>
  )
}

/** The evaluation queues a submission view's rows come from */
function SubmissionViewScope({ scopeIds }: { scopeIds: string[] }) {
  const request = useMemo(() => ({ evaluationIds: scopeIds }), [scopeIds])
  // Without IDs the request would list every queue the user can see, not the view's
  const isEmpty = scopeIds.length === 0
  // With IDs, the client reads every page of the queues into the first
  const { data, isLoading, error } = useGetEvaluationsInfinite(request, {
    enabled: !isEmpty,
  })

  const evaluations = useMemo(
    () => data?.pages.flatMap(page => page.results) ?? [],
    [data],
  )

  if (error) {
    return <ErrorBanner error={error} />
  }
  if (!isEmpty && isLoading) {
    return <Skeleton width={200} />
  }
  return (
    <AvailableEvaluationQueueList
      evaluations={evaluations}
      isSelectable={false}
    />
  )
}

/** What a view's rows come from, which its editors may change with Edit Scope */
export default function ViewScopePanel({
  entityType,
  scopeIds,
  canEdit,
  onEditScope,
  onClose,
}: ViewScopePanelProps) {
  return (
    <section className={areaStyles.section} aria-label={VIEW_SCOPE_TITLE}>
      <Box
        className={areaStyles.sectionHeader}
        sx={{ justifyContent: 'space-between' }}
      >
        <Typography variant="headline3" component="h4">
          {VIEW_SCOPE_TITLE}
        </Typography>
        <IconButton aria-label={CLOSE_SCOPE_LABEL} onClick={onClose}>
          <Close />
        </IconButton>
      </Box>
      {entityType === EntityType.submissionview ? (
        <SubmissionViewScope scopeIds={scopeIds} />
      ) : (
        <EntityViewScope scopeIds={scopeIds} />
      )}
      {canEdit && (
        <Box>
          <Button variant="outlined" startIcon={<Edit />} onClick={onEditScope}>
            {EDIT_SCOPE_TEXT}
          </Button>
        </Box>
      )}
    </section>
  )
}
