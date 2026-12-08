import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useChangeEntityDataType } from '@/synapse-queries/entity/useEntity'
import { Alert, Typography } from '@mui/material'
import {
  AggregateDataConfiguration,
  ChangeDataTypeRequestDataTypeEnum,
  FacetPostProcessingConfig,
} from '@sage-bionetworks/synapse-client'
import { cloneDeep } from 'lodash-es'
import { ReadonlyDeep } from 'type-fest'
import styles from './CohortBuilder.module.scss'

export const APPLY_TO_SOURCE_TABLE_BUTTON_TEXT = 'Apply to source table'

export function getApplyToSourceTableTitle(sourceTableId: string) {
  return `Apply this aggregate-only configuration to ${sourceTableId}?`
}

export function getApplyToSourceTableSuccessMessage(sourceTableId: string) {
  return `${sourceTableId} now uses the previewed aggregate-only configuration.`
}

function describeFacetPostProcessing(
  config: ReadonlyDeep<FacetPostProcessingConfig> | undefined,
): string {
  const parameters = config?.parameters
  switch (parameters?.concreteType) {
    case 'org.sagebionetworks.repo.model.FacetRoundingParameters':
      return `Rounding to bins of ${parameters.roundTo}`
    case 'org.sagebionetworks.repo.model.FacetNoiseParameters':
      return `Noise (bin size ${parameters.binSize}, epsilon ${parameters.epsilon})`
    default:
      return 'None'
  }
}

export type ApplyAggregateDataConfigurationDialogProps = {
  open: boolean
  onClose: () => void
  /** The previewed configuration to bind to its `sourceTableId`. */
  configuration: ReadonlyDeep<AggregateDataConfiguration>
}

/**
 * Asks an ACT member to confirm binding a previewed aggregate-only configuration to its source table, then sets the
 * source table's DataType to AGGREGATE_DATA with that configuration.
 */
export function ApplyAggregateDataConfigurationDialog(
  props: ApplyAggregateDataConfigurationDialogProps,
) {
  const { open, onClose, configuration } = props
  const { sourceTableId } = configuration
  const { mutate, isPending, error, reset } = useChangeEntityDataType()

  function cancel() {
    // Closing can't stop a request already sent, so the dialog stays open until the server answers.
    if (isPending) {
      return
    }
    reset()
    onClose()
  }

  function apply() {
    mutate(
      {
        id: sourceTableId,
        changeDataTypeRequest: {
          dataType: ChangeDataTypeRequestDataTypeEnum.AGGREGATE_DATA,
          // The query context's request is read-only; the generated client's request type is not.
          aggregateDataConfiguration: cloneDeep(
            configuration,
          ) as AggregateDataConfiguration,
        },
      },
      {
        onSuccess: () => {
          reset()
          onClose()
          displayToast(
            getApplyToSourceTableSuccessMessage(sourceTableId),
            'success',
          )
        },
      },
    )
  }

  return (
    <ConfirmationDialog
      open={open}
      onCancel={cancel}
      onConfirm={apply}
      title={getApplyToSourceTableTitle(sourceTableId)}
      confirmButtonProps={{
        children: APPLY_TO_SOURCE_TABLE_BUTTON_TEXT,
        disabled: isPending,
      }}
      cancelButtonProps={{ disabled: isPending }}
      content={
        <div className={styles.preview}>
          {/* The server has no read for the bound configuration, so the ACT can't be shown what this replaces. */}
          <Alert severity="warning">
            This sets the DataType of {sourceTableId} to AGGREGATE_DATA and
            replaces its current aggregate-only configuration. Users with
            aggregate-only access immediately get results processed this way.
            Only the VirtualTables listed below stay approved for aggregate-only
            reads.
          </Alert>
          <Typography variant="body1" component="ul">
            <li>Suppression threshold: {configuration.suppressionThreshold}</li>
            <li>
              Quasi-identifier columns:{' '}
              {configuration.quasiIdentifierColumnNames?.length
                ? configuration.quasiIdentifierColumnNames.join(', ')
                : 'None'}
            </li>
            <li>
              Count suppression strategy:{' '}
              {configuration.countSuppressionStrategy ?? 'None'}
            </li>
            <li>
              Facet post-processing:{' '}
              {describeFacetPostProcessing(
                configuration.facetPostProcessingConfig,
              )}
            </li>
            <li>
              Approved VirtualTables:{' '}
              {configuration.approvedVirtualTableIds?.length
                ? configuration.approvedVirtualTableIds.join(', ')
                : 'None'}
            </li>
          </Typography>
          {error && <ErrorBanner error={error} />}
        </div>
      }
    />
  )
}
