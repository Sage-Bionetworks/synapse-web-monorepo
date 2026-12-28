import SynapseGridLayout from '@/components/DataGrid/components/SynapseGridLayout'
import { GRID_CELL_LIMIT } from '@/components/DataGrid/utils/gridCellUsage'
import { mockWideTableAgentChatResponse } from '@/mocks/chat/mockChat'
import { getChatbotHandlers } from '@/mocks/msw/handlers/chatHandlers'
import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import {
  MOCK_PORTAL_ORIGIN,
  MOCK_REPO_ORIGIN,
} from '@/utils/functions/getEndpoint'
import { Box, Button, Typography } from '@mui/material'
import { Meta, StoryObj } from '@storybook/react-vite'
import { HttpHandler } from 'msw'
import { useState } from 'react'
import GridAgentChat, { GridAgentChatProps } from './GridAgentChat'

// The grid shows the sidebar only while GRID_AGENT_SIDEBAR is on, which also switches the chat's design
const handlers: Record<string, HttpHandler[]> = {
  chatbot: getChatbotHandlers(MOCK_REPO_ORIGIN),
  featureFlags: [
    getFeatureFlagsOverride({
      portalOrigin: MOCK_PORTAL_ORIGIN,
      overrides: { [FeatureFlagEnum.GRID_AGENT_SIDEBAR]: true },
    }),
  ],
}

type GridAgentChatDemoProps = Pick<
  GridAgentChatProps,
  'variant' | 'gridSize'
> & {
  /** Height of the stand-in for the grid, in pixels */
  gridHeight: number
}

function GridAgentChatDemo({
  variant,
  gridSize,
  gridHeight,
}: GridAgentChatDemoProps) {
  const [open, setOpen] = useState(true)
  const chatProps = {
    gridSessionId: 'mock-grid-session',
    usersReplicaId: 1,
    gridSize,
    chatbotName: 'Curie',
    open,
    onClose: () => setOpen(false),
  }
  const isSidebar = variant === 'sidebar'
  return (
    <SynapseGridLayout
      header={
        <Typography variant="headline2" component="h1" sx={{ p: 2 }}>
          Grid content
        </Typography>
      }
      sidebar={
        isSidebar && (
          <GridAgentChat
            {...chatProps}
            variant="sidebar"
            onOpen={() => setOpen(true)}
          />
        )
      }
    >
      <Box sx={{ px: 2 }}>
        {!isSidebar && (
          <Button variant="outlined" onClick={() => setOpen(true)}>
            Open Curie
          </Button>
        )}
        <Box sx={{ height: gridHeight, mt: 2, bgcolor: 'grey.100' }}>
          The grid
        </Box>
        {!isSidebar && <GridAgentChat {...chatProps} />}
      </Box>
    </SynapseGridLayout>
  )
}

const meta = {
  title: 'Components/SynapseGrid/GridAgentChat',
  component: GridAgentChatDemo,
  parameters: {
    layout: 'fullscreen',
    requireLogin: true,
    stack: 'mock',
    msw: {
      handlers,
    },
  },
  args: {
    variant: 'sidebar',
    gridSize: { rowCount: 100, columnCount: 9 },
    gridHeight: 1200,
  },
} satisfies Meta<typeof GridAgentChatDemo>

export default meta

type Story = StoryObj<typeof meta>

/** Docked in the AI Assistant sidebar, used when the GRID_AGENT_SIDEBAR feature flag is on */
export const Sidebar: Story = {}

/** A grid at the cell limit, so the Add files dialog warns about any CSV or TSV file */
export const AtCellLimit: Story = {
  args: {
    gridSize: { rowCount: GRID_CELL_LIMIT, columnCount: 1 },
  },
}

/** The agent replies with a table wider than the sidebar */
export const WideResponse: Story = {
  parameters: {
    msw: {
      handlers: {
        ...handlers,
        chatbot: getChatbotHandlers(
          MOCK_REPO_ORIGIN,
          mockWideTableAgentChatResponse,
        ),
      },
    },
  },
}

/** In a dialog opened from the toolbar, used when the GRID_AGENT_SIDEBAR feature flag is off */
export const Dialog: Story = {
  args: {
    variant: 'dialog',
    gridHeight: 400,
  },
  parameters: {
    msw: {
      handlers: {
        ...handlers,
        featureFlags: [
          getFeatureFlagsOverride({ portalOrigin: MOCK_PORTAL_ORIGIN }),
        ],
      },
    },
  },
}
