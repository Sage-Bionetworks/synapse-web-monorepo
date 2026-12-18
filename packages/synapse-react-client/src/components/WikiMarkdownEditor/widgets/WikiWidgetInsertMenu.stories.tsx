import { mockEntityWikiPage } from '@/mocks/mockWiki'
import { mockEntityWikiPageKey } from '@/mocks/mockWikiPageKey'
import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { MOCK_PORTAL_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { WikiMarkdownEditor } from '../WikiMarkdownEditor'
import { WikiWidgetInsertMenu } from './WikiWidgetInsertMenu'

const meta = {
  title: 'Synapse/WikiMarkdownEditor/WikiWidgetInsertMenu',
  component: WikiMarkdownEditor,
  parameters: {
    stack: 'mock',
  },
  args: {
    open: true,
    ownerObjectType: mockEntityWikiPageKey.ownerObjectType,
    ownerObjectId: mockEntityWikiPageKey.ownerObjectId,
    wikiPage: {
      ...mockEntityWikiPage,
      markdown:
        'Place the cursor on ${reference?inlineWidget=true&text=Smith et al%2E 2019} to edit it.\n\n${toc}',
    },
    onCancel: fn(),
    onSave: fn(),
    insertMenu: <WikiWidgetInsertMenu />,
  },
} satisfies Meta<typeof WikiMarkdownEditor>

export default meta

type Story = StoryObj<typeof meta>

export const InsertMenu: Story = {}

export const WithUnreleasedWidgets: Story = {
  parameters: {
    msw: {
      handlers: {
        featureFlags: [
          getFeatureFlagsOverride({
            portalOrigin: MOCK_PORTAL_ORIGIN,
            overrides: { [FeatureFlagEnum.ADD_WIKI_WIDGETS]: true },
          }),
        ],
      },
    },
  },
}
