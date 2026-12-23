import { useMemo } from 'react'
import EntityPage, {
  EntityPageMetadataArea,
} from 'synapse-react-client/components/entity/page/EntityPage'
import { getMetadataTasksRoutes } from 'synapse-react-client/features/entity/metadata-task/components/metadataTasksRoutes'
import { parseSynapsePlaceToken } from 'synapse-react-client/utils/places/SynapsePlaceToken'
import type { PlaceViewProps } from '../placeRoutes'
import HostedRoutes from './HostedRoutes'

/** A project's Tasks and Actions tab: the project's metadata task pages, mounted below the tab's path */
function MetadataTasksRoutes({ projectId, basename }: EntityPageMetadataArea) {
  const routes = useMemo(() => getMetadataTasksRoutes(projectId), [projectId])
  return <HostedRoutes basename={basename} routes={routes} />
}

function renderMetadataArea(area: EntityPageMetadataArea) {
  return <MetadataTasksRoutes {...area} />
}

/** The entity page of a `Synapse:` place; a token that names no entity shows the page's not-found error */
export default function SynapsePlacePage({ token }: PlaceViewProps) {
  return (
    <EntityPage
      place={parseSynapsePlaceToken(token)}
      renderMetadataArea={renderMetadataArea}
    />
  )
}
