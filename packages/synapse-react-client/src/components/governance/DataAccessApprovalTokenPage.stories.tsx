import { NRGR_SYNAPSE_GLUE_ENDPOINT } from '@/utils/SynapseConstants'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { userEvent, within } from 'storybook/test'
import DataAccessApprovalTokenPage, {
  SUBMIT_TEXT,
} from './DataAccessApprovalTokenPage'

const EXPIRED_TOKEN_REPLY = 'The token has expired.'

const meta = {
  title: 'Governance/DataAccessApprovalTokenPage',
  component: DataAccessApprovalTokenPage,
  parameters: {
    stack: 'mock',
    msw: {
      handlers: {
        nrgr: [
          http.post(NRGR_SYNAPSE_GLUE_ENDPOINT, () =>
            HttpResponse.text('You have been granted access to phs000001.', {
              status: 201,
            }),
          ),
        ],
      },
    },
  },
  args: {
    initialToken:
      '=============== SYNAPSE LINK TOKEN BOUNDARY ===============|AbcdEfgh|12345|6789|ZYXabcWVUdef123=|=============== SYNAPSE LINK TOKEN BOUNDARY ===============',
  },
} satisfies Meta<typeof DataAccessApprovalTokenPage>
export default meta
type Story = StoryObj<typeof meta>

/** Submit shows the service's reply */
export const Prefilled: Story = {}

/** The `default` place token leaves the field empty */
export const Empty: Story = {
  args: { initialToken: '' },
}

/** Submitting shows why the service refused the token */
export const RequestFails: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: SUBMIT_TEXT }),
    )
    await canvas.findByText(EXPIRED_TOKEN_REPLY)
  },
  parameters: {
    msw: {
      handlers: {
        nrgr: [
          http.post(NRGR_SYNAPSE_GLUE_ENDPOINT, () =>
            HttpResponse.text(EXPIRED_TOKEN_REPLY, { status: 400 }),
          ),
        ],
      },
    },
  },
}
