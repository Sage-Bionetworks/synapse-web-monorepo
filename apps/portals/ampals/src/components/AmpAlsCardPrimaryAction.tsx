import { useAridhiaEndpoints } from '@sage-bionetworks/synapse-portal-framework/components/useAridhiaEndpoints'
import AridhiaAccessStatus from 'synapse-react-client/components/Aridhia/AridhiaAccessStatus'
import type { CardPrimaryActionProps } from 'synapse-react-client/components/CardContainer/CardConfiguration'
import {
  DATASET_CODE_COLUMN_NAME,
  DATASET_NAME_COLUMN_NAME,
  DATASET_SOURCE_COLUMN_NAME,
  getDatasetAccessRoute,
} from './datasetSource'

/**
 * The primary action on an ALS KP dataset card. For datasets managed by C-Path's RDCA-DAP, it
 * shows the user's RDCA-DAP access and lets them request access in the portal. Every other
 * dataset keeps the card's default action.
 */
export default function AmpAlsCardPrimaryAction(props: CardPrimaryActionProps) {
  const { schema, data, defaultAction } = props
  const { fairPortalUrl } = useAridhiaEndpoints()

  const source = data[schema[DATASET_SOURCE_COLUMN_NAME]]
  const datasetCode = data[schema[DATASET_CODE_COLUMN_NAME]]

  if (getDatasetAccessRoute(source) !== 'cpath' || !datasetCode) {
    return defaultAction
  }
  return (
    <AridhiaAccessStatus
      variant="button"
      datasetCode={datasetCode}
      datasetName={data[schema[DATASET_NAME_COLUMN_NAME]]}
      fairPortalUrl={fairPortalUrl}
    />
  )
}
