import { Meta, StoryObj } from '@storybook/react-vite'
import EntityTreeTable from './EntityTreeTable'
import { EntityType } from '@sage-bionetworks/synapse-client'

const meta: Meta<typeof EntityTreeTable> = {
  title: 'Synapse/EntityTreeTable',
  component: EntityTreeTable,
  parameters: {
    layout: 'fullscreen',
  },
}
export default meta

type Story = StoryObj<typeof EntityTreeTable>

export const ProjectRootHiddenAndExpanded: Story = {
  args: {
    rootId: 'syn27229419',
    showRootNode: false,
    expandRootByDefault: true,
    enableSorting: true,
  },
}

export const EmptyRoot: Story = {
  args: {
    rootId: 'syn26064082', // Use a Synapse ID that will return no children for demonstration
    enableSorting: true,
  },
}

export const ProjectRootCollapsed: Story = {
  args: {
    rootId: 'syn27229419',
    showRootNode: true,
    expandRootByDefault: false,
    enableSorting: true,
  },
}

export const ProjectRootVisibleAndExpanded: Story = {
  args: {
    rootId: 'syn27229419',
    showRootNode: true,
    expandRootByDefault: true,
    enableSorting: true,
  },
}

export const CustomEntityIdClickHandler: Story = {
  args: {
    rootId: 'syn27229419',
    showRootNode: false,
    expandRootByDefault: true,
    enableSorting: false,
    onEntityIdClicked: (entityId: string) =>
      alert(`Clicked entityId: ${entityId}`),
  },
}

export const SortingDisabled: Story = {
  args: {
    rootId: 'syn27229419',
    showRootNode: true,
    expandRootByDefault: true,
    enableSorting: false,
  },
}

export const TableList: Story = {
  args: {
    rootId: 'syn27229419',
    showRootNode: false,
    includeTypes: [
      EntityType.table,
      EntityType.entityview,
      EntityType.submissionview,
      EntityType.materializedview,
      EntityType.virtualtable,
      EntityType.searchindex,
    ],
    columnSet: 'tables',
  },
}

export const DatasetList: Story = {
  args: {
    rootId: 'syn27229419',
    showRootNode: false,
    includeTypes: [EntityType.dataset, EntityType.datasetcollection],
    columnSet: 'datasets',
    emptyContent: 'This project has no datasets.',
  },
}
