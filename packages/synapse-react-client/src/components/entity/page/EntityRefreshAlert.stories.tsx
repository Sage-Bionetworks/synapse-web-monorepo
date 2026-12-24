import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpHandler, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import EntityRefreshAlert from './EntityRefreshAlert'

const ENTITY_ID = 'syn8191001'
const SHOWN_ETAG = 'etag-shown'

function getHandlers(currentEtag: string): Record<string, HttpHandler[]> {
  return {
    entity: [
      http.get(`${MOCK_REPO_ORIGIN}/repo/v1/entity/${ENTITY_ID}`, () =>
        HttpResponse.json({ id: ENTITY_ID, etag: currentEtag }),
      ),
    ],
  }
}

const meta = {
  title: 'Synapse/Entity/EntityRefreshAlert',
  component: EntityRefreshAlert,
  parameters: {
    stack: 'mock',
    msw: { handlers: getHandlers('etag-changed') },
  },
  // Loaded long ago, so the alert checks the entity at once
  args: {
    entityId: ENTITY_ID,
    etag: SHOWN_ETAG,
    etagLoadedAt: 0,
    onRefresh: fn(),
  },
} satisfies Meta<typeof EntityRefreshAlert>
export default meta
type Story = StoryObj<typeof meta>

export const OutOfDate: Story = {}

/** Shows nothing while the entity is unchanged */
export const UpToDate: Story = {
  parameters: { msw: { handlers: getHandlers(SHOWN_ETAG) } },
}
