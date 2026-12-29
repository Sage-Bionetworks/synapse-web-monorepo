import WikiPage from '@/components/Wiki/WikiPage/WikiPage'
import { MOCK_FILE_ENTITY_ID } from '@/mocks/entity/mockFileEntity'
import { getAllWikiHandlers } from '@/mocks/msw/handlers/wikiHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Button, Stack, Tooltip } from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { HttpHandler } from 'msw'
import { Route, Routes, useParams } from 'react-router'
import { useWikiPageActions } from './useWikiPageActions'
import { WikiPagePermissions } from './wikiPageActionStates'

type WikiPageWithActionsProps = {
  ownerObjectId: string
  entityType: EntityType
  permissions: WikiPagePermissions
}

const getWikiPagePath = (wikiPageId?: string) => `/${wikiPageId ?? ''}`

function WikiPageWithActionBar(props: WikiPageWithActionsProps) {
  const { ownerObjectId, entityType, permissions } = props
  const { wikiPageId } = useParams()
  const wikiPage = {
    ownerObjectType: ObjectType.ENTITY,
    ownerObjectId,
    wikiPageId,
  } as const
  const { actions, dialogs, isReorderingPages, stopReorderingPages } =
    useWikiPageActions({ wikiPage, entityType, permissions, getWikiPagePath })

  return (
    <>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        {Object.entries(actions)
          .filter(([, action]) => action.visible)
          .map(([name, action]) => (
            <Tooltip key={name} title={action.tooltipText ?? ''}>
              <span>
                <Button
                  variant="outlined"
                  disabled={action.disabled}
                  onClick={action.onClick}
                >
                  {action.text}
                </Button>
              </span>
            </Tooltip>
          ))}
      </Stack>
      <WikiPage
        wikiPage={wikiPage}
        getWikiPagePath={getWikiPagePath}
        canEdit={permissions.canEdit}
        isReorderingPages={isReorderingPages}
        onReorderDone={stopReorderingPages}
      />
      {dialogs}
    </>
  )
}

/** A wiki page whose actions are a row of buttons; the page's ID is the path */
function WikiPageWithActions(props: WikiPageWithActionsProps) {
  return (
    <Routes>
      <Route
        path=":wikiPageId?"
        element={<WikiPageWithActionBar {...props} />}
      />
    </Routes>
  )
}

const meta = {
  title: 'Synapse/Wiki/WikiPageActions',
  component: WikiPageWithActions,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: {
      handlers: {
        wiki: getAllWikiHandlers(MOCK_REPO_ORIGIN),
      } satisfies Record<string, HttpHandler[]>,
    },
  },
  args: {
    ownerObjectId: MOCK_FILE_ENTITY_ID,
    entityType: EntityType.project,
    permissions: { canEdit: true, canCertifiedUserEdit: true, canDelete: true },
  },
} satisfies Meta<typeof WikiPageWithActions>
export default meta
type Story = StoryObj<typeof meta>

export const ProjectAdministrator: Story = {}

export const UncertifiedProjectEditor: Story = {
  args: {
    permissions: {
      canEdit: true,
      canCertifiedUserEdit: false,
      canDelete: false,
    },
  },
}

export const ProjectReader: Story = {
  args: {
    permissions: {
      canEdit: false,
      canCertifiedUserEdit: false,
      canDelete: false,
    },
  },
}

export const FolderEditor: Story = {
  args: { entityType: EntityType.folder },
}

export const ProjectWithoutWiki: Story = {
  args: { ownerObjectId: 'syn404' },
}
