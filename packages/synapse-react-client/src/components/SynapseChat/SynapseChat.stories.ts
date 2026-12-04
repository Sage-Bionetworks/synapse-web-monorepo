import {
  getCurieChatProps,
  GRID_AGENT_ATTACHMENT_POLICY,
} from '@/components/DataGrid/components/GridAgentChat/GridAgentChat'
import { getChatbotHandlers } from '@/mocks/msw/handlers/chatHandlers'
import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import {
  MOCK_PORTAL_ORIGIN,
  MOCK_REPO_ORIGIN,
} from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { HttpHandler } from 'msw'
import SynapseChat from './SynapseChat'

const handlers: Record<string, HttpHandler[]> = {
  chatbot: getChatbotHandlers(MOCK_REPO_ORIGIN),
}

// The empty state's refreshed design is on while GRID_AGENT_SIDEBAR is on
const refreshedDesignHandlers: Record<string, HttpHandler[]> = {
  ...handlers,
  featureFlags: [
    getFeatureFlagsOverride({
      portalOrigin: MOCK_PORTAL_ORIGIN,
      overrides: { [FeatureFlagEnum.GRID_AGENT_SIDEBAR]: true },
    }),
  ],
}

const meta = {
  title: 'Synapse/Chat',
  component: SynapseChat,
  parameters: {
    requireLogin: true,
    chromatic: { viewports: [600, 1200] },
    stack: 'mock',
    msw: {
      handlers,
    },
  },
  argTypes: {
    isAuthenticated: {
      type: 'boolean',
    },
  },
  args: {
    isAuthenticated: true,
  },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const ChatWithSynapse: Story = {
  args: { initialMessage: 'hello' },
}

/**
 * Demonstrates attaching local files to a chat message. Use the "+" button to upload one or
 * more files, then send the message -- the mocked response reports the first attachment as
 * FAILED and the rest as STAGED (see chatHandlers.ts) so both outcomes can be exercised.
 */
export const WithAttachments: Story = {
  args: { allowAttachments: true },
}

/**
 * Curie's empty state in the grid: avatar, greeting, upload widget, orientation text and prompts.
 * Clicking a prompt sends it; the upload widget hides once the attachment limit is reached.
 */
export const CurieEmptyState: Story = {
  args: {
    chatbotName: 'Curie',
    allowAttachments: true,
    attachmentPolicy: GRID_AGENT_ATTACHMENT_POLICY,
    ...getCurieChatProps('Curie'),
  },
  parameters: { msw: { handlers: refreshedDesignHandlers } },
}

/** An empty state with no avatar, prompts or upload widget, for a chat that has no brand */
export const UnbrandedEmptyState: Story = {
  args: {
    emptyState: {
      greeting: 'How can I help you today?',
      orientationText:
        'Ask me questions about Synapse, or about the data you can access in it.',
    },
  },
  parameters: { msw: { handlers: refreshedDesignHandlers } },
}

/** The portals' Curie chat, which shows a greeting when it sets no empty state */
export const CurieVariant: Story = {
  args: { chatbotName: 'Curie', variant: 'curie' },
  parameters: { msw: { handlers: refreshedDesignHandlers } },
}
