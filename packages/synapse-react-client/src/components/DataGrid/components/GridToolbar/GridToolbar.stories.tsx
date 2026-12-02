import GridAgentSidebar from '@/components/DataGrid/components/GridAgentSidebar/GridAgentSidebar'
import GridMenuButton from '@/components/DataGrid/components/GridMenuButton/GridMenuButton'
import SynapseGridLayout from '@/components/DataGrid/components/SynapseGridLayout'
import {
  EXPORT_CSV_LABEL,
  REDO_LABEL,
  UNDO_LABEL,
} from '@/components/DataGrid/components/SynapseGridToolbar'
import { UPLOAD_BUTTON_LABEL } from '@/components/DataGrid/components/UploadToGridButton/UploadToGridButton'
import { REORDER_COLUMNS_LABEL } from '@/components/DataGrid/hooks/useReorderColumnsAction'
import { SYNC_CHANGES_LABEL } from '@/components/DataGrid/SyncGridWithSourceButton'
import CloudSyncTwoTone from '@mui/icons-material/CloudSyncTwoTone'
import DownloadTwoTone from '@mui/icons-material/DownloadTwoTone'
import RedoIcon from '@mui/icons-material/Redo'
import SwapHoriz from '@mui/icons-material/SwapHoriz'
import UndoIcon from '@mui/icons-material/Undo'
import UploadTwoTone from '@mui/icons-material/UploadTwoTone'
import { Box, Typography } from '@mui/material'
import { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { fn } from 'storybook/test'
import { GridToolbar } from './GridToolbar'
import { GridToolbarAction } from './GridToolbarAction'

type GridToolbarStoryProps = {
  isSyncing: boolean
  /** Shows Export CSV in progress */
  isExporting: boolean
  /** Docks the AI Assistant sidebar beside the toolbar. Drag its left edge to resize the toolbar. */
  withSidebar: boolean
}

// The grid's actions as SynapseGridToolbar shows them, without the data behind them
function getSecondaryActions(isExporting: boolean): GridToolbarAction[] {
  return [
    {
      id: 'undo',
      label: UNDO_LABEL,
      icon: <UndoIcon />,
      onClick: fn(),
    },
    {
      id: 'redo',
      label: REDO_LABEL,
      icon: <RedoIcon />,
      onClick: fn(),
      disabled: true,
    },
    {
      id: 'reorderColumns',
      label: REORDER_COLUMNS_LABEL,
      icon: <SwapHoriz />,
      onClick: fn(),
    },
    {
      id: 'exportCsv',
      label: EXPORT_CSV_LABEL,
      icon: <DownloadTwoTone />,
      onClick: fn(),
      loading: isExporting,
    },
  ]
}

const primaryActions = (
  <>
    <GridMenuButton variant="outlined" startIcon={<UploadTwoTone />}>
      {UPLOAD_BUTTON_LABEL}
    </GridMenuButton>
    <GridMenuButton variant="contained" startIcon={<CloudSyncTwoTone />}>
      {SYNC_CHANGES_LABEL}
    </GridMenuButton>
  </>
)

function GridToolbarStory({
  isSyncing,
  isExporting,
  withSidebar,
}: GridToolbarStoryProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const toolbar = (
    <GridToolbar
      isSyncing={isSyncing}
      secondaryActions={getSecondaryActions(isExporting)}
      primaryActions={primaryActions}
    />
  )

  if (!withSidebar) {
    return (
      // Drag the bottom-right corner to resize the toolbar
      <Box
        sx={{
          resize: 'horizontal',
          overflow: 'auto',
          width: 1100,
          minWidth: 200,
          maxWidth: '100%',
          p: 2,
          border: 1,
          borderColor: 'divider',
        }}
      >
        {toolbar}
      </Box>
    )
  }

  return (
    <SynapseGridLayout
      sidebar={
        <GridAgentSidebar
          open={isSidebarOpen}
          onOpen={() => setIsSidebarOpen(true)}
          onClose={() => setIsSidebarOpen(false)}
        >
          <Typography>Chat content</Typography>
        </GridAgentSidebar>
      }
    >
      <Box sx={{ p: 2 }}>{toolbar}</Box>
    </SynapseGridLayout>
  )
}

const meta = {
  title: 'Components/SynapseGrid/GridToolbar',
  component: GridToolbarStory,
  parameters: {
    layout: 'fullscreen',
  },
  args: {
    isSyncing: false,
    isExporting: false,
    withSidebar: false,
  },
} satisfies Meta<typeof GridToolbarStory>

export default meta

type Story = StoryObj<typeof meta>

/** Resize the box to collapse and expand the toolbar */
export const Resizable: Story = {}

/** Drag the sidebar's left edge to collapse and expand the toolbar */
export const BesideSidebar: Story = {
  args: {
    withSidebar: true,
  },
}
