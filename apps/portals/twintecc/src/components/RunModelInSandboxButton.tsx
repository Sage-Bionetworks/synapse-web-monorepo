import type { CardPrimaryActionProps } from 'synapse-react-client/components/CardContainer/CardConfiguration'
import GenericCardActionButton from 'synapse-react-client/components/GenericCard/GenericCardActionButton'
import { MODEL_COLUMN_NAMES } from '@/config/synapseConfigs/modelColumnNames'

/**
 * The primary action on a Twin-TECC model card: opens the model's access URL. Rows without an
 * access URL keep the card's default action.
 */
export default function RunModelInSandboxButton(props: CardPrimaryActionProps) {
  const { schema, data, defaultAction } = props
  const accessUrl = data[schema[MODEL_COLUMN_NAMES.ACCESS_URL]]?.trim()

  if (!accessUrl) {
    return defaultAction
  }
  return (
    <GenericCardActionButton
      variant="contained"
      color="primary"
      href={accessUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      Run this Model in Sandbox
    </GenericCardActionButton>
  )
}
