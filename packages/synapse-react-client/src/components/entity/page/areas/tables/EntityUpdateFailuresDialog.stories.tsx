import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import EntityUpdateFailuresDialog from './EntityUpdateFailuresDialog'

const meta = {
  title: 'Synapse/Entity/Tables/EntityUpdateFailuresDialog',
  component: EntityUpdateFailuresDialog,
  args: {
    failures: [
      {
        entityId: 'syn30000',
        failureCode: 'CONCURRENT_UPDATE',
        failureMessage: 'The entity was changed since it was queried.',
      },
      {
        entityId: 'syn30001',
        failureCode: 'UNAUTHORIZED',
        failureMessage: 'You lack UPDATE permission on this entity.',
      },
    ],
    onClose: fn(),
  },
} satisfies Meta<typeof EntityUpdateFailuresDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Failures: Story = {}
