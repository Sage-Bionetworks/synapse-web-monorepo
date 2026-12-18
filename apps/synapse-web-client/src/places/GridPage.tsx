import GridPage from 'synapse-react-client/features/curator/GridPage/GridPage'
import { useDocumentMetadata } from 'synapse-react-client/utils/context/DocumentMetadataContext'

export const GRID_TITLE = 'Working Copy'

export default function GridPlacePage() {
  useDocumentMetadata({ title: GRID_TITLE })
  return <GridPage />
}
