import {
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import { getEntityByIdHandlers } from '@/mocks/msw/handlers/entityBundleByIdHandlers'
import { getHandlersForStorybook } from '@/mocks/msw/handlers'
import { convertToConcreteEntityType } from '@/utils/functions/EntityTypeUtils'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { parsePlaceUrl } from '@/utils/places/PlaceUrl'
import { parseSynapsePlaceToken } from '@/utils/places/SynapsePlaceToken'
import { Typography } from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Entity, EntityBundle } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { HttpHandler } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import EntityPage from './EntityPage'

const PROJECT_ID = MOCK_ENTITY_ACTIONS_PROJECT_ID
const FOLDER_ID = 'syn8190001'
const FILE_ID = 'syn8190002'

const projectBundle = getMockEntityActionBundle(EntityType.project, {
  hasChildren: true,
})

function childBundle(
  entityType: EntityType,
  id: string,
  name: string,
): EntityBundle {
  const base = getMockEntityActionBundle(entityType)
  return {
    ...base,
    entity: { ...base.entity, id, name } as Entity,
    path: {
      path: [
        ...projectBundle.path.path,
        {
          id,
          name,
          type: convertToConcreteEntityType(entityType),
        } as EntityBundle['path']['path'][0],
      ],
    },
  }
}

const handlers: Record<string, HttpHandler[]> = {
  entities: getEntityByIdHandlers(MOCK_REPO_ORIGIN, {
    [PROJECT_ID]: { bundle: projectBundle },
    [FOLDER_ID]: {
      bundle: childBundle(EntityType.folder, FOLDER_ID, 'Raw data'),
    },
    [FILE_ID]: { bundle: childBundle(EntityType.file, FILE_ID, 'data.csv') },
  }),
  // After the page's entities, which the first matching handler serves
  ...getHandlersForStorybook(MOCK_REPO_ORIGIN),
}

// Shows the place the story's router is at, so the page's navigations change what it shows
function PlaceRoute() {
  const { pathname } = useLocation()
  const place = parseSynapsePlaceToken(parsePlaceUrl(pathname)?.token ?? '')
  return (
    <EntityPage
      place={place}
      renderMetadataArea={({ projectId }) => (
        <Typography>The curation tasks of {projectId}</Typography>
      )}
    />
  )
}

type EntityPageStoryArgs = {
  /** The `Synapse:` place the page opens at */
  path: string
}

const meta = {
  title: 'Synapse/Entity/EntityPage',
  parameters: {
    stack: 'mock',
    msw: { handlers },
  },
  render: ({ path }) => (
    <MemoryRouter key={path} initialEntries={[path]}>
      <Routes>
        <Route path="*" element={<PlaceRoute />} />
      </Routes>
    </MemoryRouter>
  ),
} satisfies Meta<EntityPageStoryArgs>
export default meta
type Story = StoryObj<typeof meta>

export const Project: Story = {
  args: { path: `/Synapse:${PROJECT_ID}` },
}

export const Folder: Story = {
  args: { path: `/Synapse:${FOLDER_ID}` },
}

export const File: Story = {
  args: { path: `/Synapse:${FILE_ID}` },
}
