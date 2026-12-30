import { MOCK_WIKI_ETAG } from '@/mocks/mockWiki'
import {
  getWikiOrderHintCrudHandlers,
  getWikiOrderHintHandler,
} from '@/mocks/msw/handlers/wikiHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { V2WikiHeader, V2WikiPage } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { delay, http, HttpHandler, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import WikiPageOrderEditor from './WikiPageOrderEditor'

const ENTITY_ID = 'syn123'
const ENTITY_PATH = `${MOCK_REPO_ORIGIN}/repo/v1/entity/:ownerId`

// Re-parenting a page changes the header tree, so the story keeps its own copy of the pages
const headers: V2WikiHeader[] = [
  { id: '1', title: '' },
  { id: '2', title: 'Getting started', parentId: '1' },
  { id: '3', title: 'Installation', parentId: '2' },
  { id: '4', title: 'Data', parentId: '1' },
  { id: '5', title: 'Raw data', parentId: '4' },
  { id: '6', title: 'Processed data', parentId: '4' },
  { id: '7', title: 'Publications', parentId: '1' },
]

const wikiPageHandlers: HttpHandler[] = [
  http.get(`${ENTITY_PATH}/wikiheadertree2`, () =>
    HttpResponse.json({
      results: headers,
      totalNumberOfResults: headers.length,
    }),
  ),
  http.get<{ wikiId: string }>(`${ENTITY_PATH}/wiki2/:wikiId`, ({ params }) => {
    const header = headers.find(h => h.id === params.wikiId)
    const page: V2WikiPage = {
      id: header?.id,
      title: header?.title,
      parentWikiId: header?.parentId,
      etag: MOCK_WIKI_ETAG,
    }
    return HttpResponse.json(page)
  }),
  http.put<{ wikiId: string }, V2WikiPage>(
    `${ENTITY_PATH}/wiki2/:wikiId`,
    async ({ params, request }) => {
      const page = await request.json()
      const header = headers.find(h => h.id === params.wikiId)
      if (header) {
        header.parentId = page.parentWikiId
      }
      await delay(500)
      return HttpResponse.json(page)
    },
  ),
]

const meta = {
  title: 'Synapse/WikiPageOrderEditor',
  component: WikiPageOrderEditor,
  parameters: {
    stack: 'mock',
    msw: {
      handlers: {
        wikiPages: wikiPageHandlers,
        orderHint: getWikiOrderHintCrudHandlers(MOCK_REPO_ORIGIN),
      } satisfies Record<string, HttpHandler[]>,
    },
  },
  args: {
    entityId: ENTITY_ID,
    rootTitle: 'My Project',
    onDone: fn(),
  },
  decorators: [
    Story => (
      <div style={{ width: 320 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof WikiPageOrderEditor>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const SaveFails: Story = {
  parameters: {
    msw: {
      handlers: {
        orderHint: [
          getWikiOrderHintHandler(MOCK_REPO_ORIGIN, []),
          http.put(`${ENTITY_PATH}/wiki2orderhint`, () =>
            HttpResponse.json(
              {
                reason:
                  'You do not have UPDATE permission for the requested entity.',
              },
              { status: 403 },
            ),
          ),
        ],
      },
    },
  },
}
