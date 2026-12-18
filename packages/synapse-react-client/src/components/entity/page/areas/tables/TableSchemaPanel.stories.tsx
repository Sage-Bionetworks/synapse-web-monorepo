import { syn17328596 as mockTableQueryData } from '@/mocks/query/syn17328596'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import TableSchemaPanel from './TableSchemaPanel'

const meta = {
  title: 'Synapse/Entity/Tables/TableSchemaPanel',
  component: TableSchemaPanel,
  args: {
    columnModels: mockTableQueryData.columnModels!,
    onEditSchema: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof TableSchemaPanel>
export default meta
type Story = StoryObj<typeof meta>

export const Editable: Story = {}

export const ReadOnly: Story = {
  args: { onEditSchema: undefined },
}

export const NoColumns: Story = {
  args: { columnModels: [] },
}
