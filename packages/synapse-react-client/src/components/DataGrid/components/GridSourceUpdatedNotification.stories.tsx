import { Box } from '@mui/material'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import GridSourceUpdatedNotification from './GridSourceUpdatedNotification'

const meta = {
  title: 'Components/DataGrid/GridSourceUpdatedNotification',
  component: GridSourceUpdatedNotification,
  decorators: [
    Story => (
      // The banner attaches to the nearest positioned ancestor, which in the grid is the grid's container
      <Box sx={{ position: 'relative', height: 400, border: '1px dashed' }}>
        <Story />
      </Box>
    ),
  ],
  args: {
    changes: ['JSON_SCHEMA', 'DATA'],
    isPending: false,
    onImport: fn(),
    onDismiss: fn(),
  },
} satisfies Meta<typeof GridSourceUpdatedNotification>
export default meta

type Story = StoryObj<typeof meta>

export const Dialog: Story = {
  args: { prompt: 'dialog' },
}

export const Banner: Story = {
  args: { prompt: 'banner' },
}

export const Importing: Story = {
  args: { prompt: 'banner', isPending: true },
}

export const UnverifiedBaseline: Story = {
  args: { prompt: 'dialog', changes: ['NO_BASELINE'] },
}
