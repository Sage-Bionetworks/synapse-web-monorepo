import { V2WikiHeader } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import WikiPageTree from './WikiPageTree'
import { buildWikiTree } from './wikiTree'

const ENTITY_ID = 'syn123'

const headers: V2WikiHeader[] = [
  { id: '1', title: '' },
  { id: '2', title: 'Getting started', parentId: '1' },
  { id: '3', title: 'Data', parentId: '1' },
  { id: '4', title: '', parentId: '1' },
  { id: '5', title: 'Raw data', parentId: '3' },
  { id: '6', title: 'Sequencing', parentId: '5' },
  { id: '7', title: 'Processed data', parentId: '3' },
  { id: '8', title: 'Publications', parentId: '1' },
]

const meta: Meta<typeof WikiPageTree> = {
  title: 'Synapse/WikiPageTree',
  component: WikiPageTree,
  parameters: { withRouter: true },
  args: {
    root: buildWikiTree(headers)!,
    rootTitle: 'My Project',
    getWikiPagePath: wikiPageId => `/Synapse:${ENTITY_ID}/wiki/${wikiPageId}`,
  },
  decorators: [
    Story => (
      <div style={{ width: 280 }}>
        <Story />
      </div>
    ),
  ],
}
export default meta

type Story = StoryObj<typeof meta>

export const RootPage: Story = {}

export const Subpage: Story = {
  args: { currentWikiPageId: '6' },
}
