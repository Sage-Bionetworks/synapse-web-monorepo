import { MOCK_FILE_ENTITY_ID } from '@/mocks/entity/mockFileEntity'
import {
  getAllWikiHandlers,
  getWikiHistoryHandler,
} from '@/mocks/msw/handlers/wikiHandlers'
import { mockEntityRootWikiPage } from '@/mocks/mockWiki'
import { createMockWikiHistorySnapshots } from '@/mocks/mockWikiHistory'
import { MOCK_USER_ID, MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Stack } from '@mui/material'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { delay, http, HttpHandler, HttpResponse } from 'msw'
import { useState } from 'react'
import { fn } from 'storybook/test'
import { OldWikiVersionAlert } from './OldWikiVersionAlert'
import { WikiHistory } from './WikiHistory'
import { WikiModifiedFooter } from './WikiModifiedFooter'

const WIKI_HISTORY_URL = `${MOCK_REPO_ORIGIN}/repo/v1/entity/:ownerId/wiki2/:wikiId/wikihistory`
const MODIFIED_BY_IDS = [String(MOCK_USER_ID_2), String(MOCK_USER_ID)]

// The wikiHistory group goes ahead of the default wiki handlers, which serve a single version
const handlers: Record<string, HttpHandler[]> = {
  wikiHistory: [
    getWikiHistoryHandler(
      MOCK_REPO_ORIGIN,
      createMockWikiHistorySnapshots(25, MODIFIED_BY_IDS),
    ),
  ],
  wiki: getAllWikiHandlers(MOCK_REPO_ORIGIN),
}

const meta = {
  title: 'Synapse/WikiHistory',
  component: WikiHistory,
  parameters: {
    stack: 'mock',
    msw: { handlers },
  },
  args: {
    wikiPage: {
      ownerObjectType: ObjectType.ENTITY,
      ownerObjectId: MOCK_FILE_ENTITY_ID,
      wikiPageId: mockEntityRootWikiPage.id,
    },
    onSelectVersion: fn(),
  },
} satisfies Meta<typeof WikiHistory>
export default meta
type Story = StoryObj<typeof meta>

export const ManyVersions: Story = {}

export const ForEditors: Story = {
  args: { canEdit: true, onRestored: fn() },
}

export const FewVersions: Story = {
  parameters: {
    msw: {
      handlers: {
        wikiHistory: [
          getWikiHistoryHandler(
            MOCK_REPO_ORIGIN,
            createMockWikiHistorySnapshots(3, MODIFIED_BY_IDS),
          ),
        ],
      },
    },
  },
}

export const NoHistory: Story = {
  parameters: {
    msw: {
      handlers: {
        wikiHistory: [getWikiHistoryHandler(MOCK_REPO_ORIGIN, [])],
      },
    },
  },
}

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: {
        wikiHistory: [
          http.get(WIKI_HISTORY_URL, async () => {
            await delay('infinite')
          }),
        ],
      },
    },
  },
}

export const LoadError: Story = {
  parameters: {
    msw: {
      handlers: {
        wikiHistory: [
          http.get(WIKI_HISTORY_URL, () =>
            HttpResponse.json(
              {
                concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
                reason: 'The wiki history could not be loaded.',
              },
              { status: 500 },
            ),
          ),
        ],
      },
    },
  },
}

export const InFooter: Story = {
  render: function RenderFn(args) {
    const [selectedVersion, setSelectedVersion] = useState<string>()
    return (
      <Stack spacing={2}>
        {selectedVersion && (
          <OldWikiVersionAlert
            wikiPage={args.wikiPage}
            version={selectedVersion}
            canEdit={args.canEdit}
            onViewCurrent={() => setSelectedVersion(undefined)}
          />
        )}
        <WikiModifiedFooter
          {...args}
          createdOn={mockEntityRootWikiPage.createdOn}
          modifiedOn={mockEntityRootWikiPage.modifiedOn}
          selectedVersion={selectedVersion}
          onSelectVersion={version => {
            args.onSelectVersion(version)
            setSelectedVersion(version)
          }}
          onRestored={() => {
            args.onRestored?.()
            setSelectedVersion(undefined)
          }}
        />
      </Stack>
    )
  },
}

export const InFooterForEditors: Story = {
  ...InFooter,
  args: { canEdit: true, onRestored: fn() },
}
