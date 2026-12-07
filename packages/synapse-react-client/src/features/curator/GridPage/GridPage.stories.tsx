import { Meta, StoryObj } from '@storybook/react-vite'
import { UpdateGridPageSearchParamsForm } from './components/UpdateGridPageSearchParamsForm'
import GridPage from './GridPage'

/** The grid page, with a form to set the search params it reads from the URL. */
function GridPageStory() {
  return (
    <>
      <UpdateGridPageSearchParamsForm />
      <GridPage />
    </>
  )
}

const meta = {
  title: 'Components/SynapseGrid/Page',
  component: GridPageStory,
  parameters: {
    withRouter: true,
    stack: 'staging',
    requireLogin: true,
  },
} satisfies Meta<typeof GridPageStory>
export default meta

type Story = StoryObj<typeof meta>

export const Page = {} satisfies Story
