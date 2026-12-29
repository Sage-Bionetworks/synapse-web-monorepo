import { Typography } from '@mui/material'
import { Meta, StoryObj } from '@storybook/react-vite'
import ExpandableSection from './ExpandableSection'

const meta = {
  title: 'Synapse/Entity/ExpandableSection',
  component: ExpandableSection,
  args: {
    title: 'File Provenance',
    children: expanded => (
      <Typography>
        {expanded ? 'Shown full screen' : 'Shown in the tab'}
      </Typography>
    ),
  },
} satisfies Meta<typeof ExpandableSection>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
