import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import {
  getAccessRequirementEntityBindingHandlers,
  getAllAccessRequirementHandlers,
} from '@/mocks/msw/handlers/accessRequirementHandlers'
import { registerTableQueryResult } from '@/mocks/msw/handlers/tableQueryService'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { QueryResultBundle } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import ApproveUserAccessDialog from './ApproveUserAccessDialog'
import {
  ACT_APPROVAL_EMAIL_TABLE_ID,
  getApprovalEmailTemplateSql,
} from './useApprovalEmailTemplate'

const ENTITY_ID = 'syn12345'

const emailTemplateResult: QueryResultBundle = {
  concreteType: 'org.sagebionetworks.repo.model.table.QueryResultBundle',
  queryResult: {
    concreteType: 'org.sagebionetworks.repo.model.table.QueryResult',
    queryResults: {
      concreteType: 'org.sagebionetworks.repo.model.table.RowSet',
      tableId: ACT_APPROVAL_EMAIL_TABLE_ID,
      etag: 'etag',
      headers: [{ name: 'Email Body', columnType: 'LARGETEXT', id: '1' }],
      rows: [
        {
          rowId: 1,
          versionNumber: 1,
          values: [
            '<p>Your request for access to <b>My Dataset</b> has been approved.</p>',
          ],
        },
      ],
    },
  },
}

const meta = {
  title: 'Governance/ApproveUserAccessDialog',
  component: ApproveUserAccessDialog,
  parameters: { stack: 'mock' },
  args: {
    open: true,
    onClose: fn(),
    onSuccess: fn(),
    entityId: ENTITY_ID,
    entityName: 'My Dataset',
  },
  loaders: [
    () =>
      registerTableQueryResult(
        { sql: getApprovalEmailTemplateSql(ENTITY_ID) },
        emailTemplateResult,
      ),
  ],
} satisfies Meta<typeof ApproveUserAccessDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {}

export const NoCompatibleAccessRequirements: Story = {
  parameters: {
    msw: {
      handlers: {
        accessRequirement: [
          ...getAccessRequirementEntityBindingHandlers(
            MOCK_REPO_ORIGIN,
            ENTITY_ID,
            [mockManagedACTAccessRequirement],
          ),
          ...getAllAccessRequirementHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}
