import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import ViewDefiningSqlDialog from './ViewDefiningSqlDialog'

const meta = {
  title: 'Synapse/Entity/Actions/ViewDefiningSqlDialog',
  component: ViewDefiningSqlDialog,
  args: {
    open: true,
    onClose: fn(),
    definingSQL:
      'SELECT f.id, f.name, a.assay FROM syn123 f JOIN syn456 a ON (f.specimenId = a.specimenId)',
  },
} satisfies Meta<typeof ViewDefiningSqlDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {}
