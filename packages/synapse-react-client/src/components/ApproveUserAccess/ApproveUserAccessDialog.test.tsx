import {
  mockACTAccessRequirement,
  mockManagedACTAccessRequirement,
  mockManagedAccessRequirementWithNoACL,
  mockToUAccessRequirement,
} from '@/mocks/accessRequirement/mockAccessRequirements'
import { getAccessRequirementEntityBindingHandlers } from '@/mocks/msw/handlers/accessRequirementHandlers'
import { registerTableQueryResult } from '@/mocks/msw/handlers/tableQueryService'
import { server } from '@/mocks/msw/server'
import { http, HttpResponse } from 'msw'
import { MOCK_USER_ID, MOCK_USER_NAME } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { FILE, REPO } from '@/utils/APIConstants'
import { sanitize } from '@/utils/functions/SanitizeHtmlUtils'
import { createHash } from 'node:crypto'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  AccessApproval,
  ApprovalState,
  MessageToUser,
  MultipartUploadRequest,
  QueryResultBundle,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { displayToast } from '../ToastMessage/ToastMessage'
import ApproveUserAccessDialog, {
  ACCESS_REQUIREMENT_LABEL,
  APPROVE_BUT_FAIL_TO_EMAIL,
  APPROVE_BUTTON_TEXT,
  APPROVED_USER,
  ApproveUserAccessDialogProps,
  EMAIL_MESSAGE_LABEL,
  EMAIL_PREVIEW_BUTTON_TEXT,
  EMAIL_PREVIEW_DIALOG_TITLE,
  EMAIL_SENT,
  EMAIL_SUBJECT,
  MESSAGE_BLANK,
  NO_COMPATIBLE_ARS_MESSAGE,
  NO_USER_SELECTED,
  REVOKE_BUTTON_TEXT,
  REVOKED_USER,
  USER_LABEL,
} from './ApproveUserAccessDialog'
import {
  ACT_APPROVAL_EMAIL_TABLE_ID,
  getApprovalEmailTemplateSql,
} from './useApprovalEmailTemplate'

vi.mock(import('../ToastMessage/ToastMessage'), async importOriginal => ({
  ...(await importOriginal()),
  displayToast: vi.fn(),
}))
const mockDisplayToast = vi.mocked(displayToast)

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ENTITY_ID = 'syn123'
const ENTITY_NAME = 'My Dataset'
const EMAIL_TEMPLATE = 'You have been approved for <b>My Dataset</b>'

function emailTemplateResult(emailBody?: string): QueryResultBundle {
  return {
    concreteType: 'org.sagebionetworks.repo.model.table.QueryResultBundle',
    queryResult: {
      concreteType: 'org.sagebionetworks.repo.model.table.QueryResult',
      queryResults: {
        concreteType: 'org.sagebionetworks.repo.model.table.RowSet',
        tableId: ACT_APPROVAL_EMAIL_TABLE_ID,
        etag: 'etag',
        headers: [{ name: 'Email Body', columnType: 'LARGETEXT', id: '1' }],
        rows:
          emailBody === undefined
            ? []
            : [{ rowId: 1, versionNumber: 1, values: [emailBody] }],
      },
    },
  }
}

function registerEmailTemplate(emailBody?: string) {
  registerTableQueryResult(
    { sql: getApprovalEmailTemplateSql(ENTITY_ID) },
    emailTemplateResult(emailBody),
  )
}

function captureRequests() {
  const approvals: AccessApproval[] = []
  const messages: MessageToUser[] = []
  const revocations: URLSearchParams[] = []
  // The message body is uploaded as a file before the message is sent
  const uploadedBodies: MultipartUploadRequest[] = []
  server.use(
    http.post(`${REPO_ORIGIN}${FILE}/file/multipart`, async ({ request }) => {
      uploadedBodies.push(
        (await request.clone().json()) as MultipartUploadRequest,
      )
      return undefined
    }),
    http.post(`${REPO_ORIGIN}${REPO}/accessApproval`, async ({ request }) => {
      const approval = (await request.json()) as AccessApproval
      approvals.push(approval)
      return HttpResponse.json({ ...approval, id: 1 }, { status: 201 })
    }),
    http.post(`${REPO_ORIGIN}${REPO}/message`, async ({ request }) => {
      const message = (await request.json()) as MessageToUser
      messages.push(message)
      return HttpResponse.json(message, { status: 201 })
    }),
    http.delete(`${REPO_ORIGIN}${REPO}/accessApproval`, ({ request }) => {
      revocations.push(new URL(request.url).searchParams)
      return new HttpResponse(null, { status: 200 })
    }),
  )
  return { approvals, messages, revocations, uploadedBodies }
}

function renderDialog(props?: Partial<ApproveUserAccessDialogProps>) {
  const onClose = vi.fn()
  const onSuccess = vi.fn()
  render(
    <ApproveUserAccessDialog
      open
      onClose={onClose}
      onSuccess={onSuccess}
      entityId={ENTITY_ID}
      entityName={ENTITY_NAME}
      {...props}
    />,
    { wrapper: createWrapper() },
  )
  return { onClose, onSuccess, user: userEvent.setup() }
}

async function selectUser(user: UserEvent) {
  await user.type(
    screen.getByRole('combobox', { name: USER_LABEL }),
    MOCK_USER_NAME.substring(0, 3),
  )
  await user.click(
    await screen.findByRole(
      'option',
      { name: new RegExp('@' + MOCK_USER_NAME) },
      { timeout: 5000 },
    ),
  )
}

async function waitForForm() {
  return screen.findByRole('combobox', { name: ACCESS_REQUIREMENT_LABEL })
}

describe('ApproveUserAccessDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    registerEmailTemplate(EMAIL_TEMPLATE)
  })

  it('offers only the requirements approved directly, starting with the first, and its terms', async () => {
    const { user } = renderDialog()

    const select = await waitForForm()
    expect(select).toHaveTextContent(String(mockToUAccessRequirement.id))
    expect(
      await screen.findByText(/These are the termsOfUse/),
    ).toBeInTheDocument()
    expect(screen.getByText(ENTITY_NAME)).toBeInTheDocument()

    await user.click(select)
    const options = within(screen.getByRole('listbox'))
      .getAllByRole('option')
      .map(option => option.textContent)
    expect(options).toContain(String(mockACTAccessRequirement.id))
    expect(options).not.toContain(String(mockManagedACTAccessRequirement.id))
    expect(options).not.toContain(
      String(mockManagedAccessRequirementWithNoACL.id),
    )
  })

  it('starts the message from the dataset email template', async () => {
    renderDialog()
    expect(
      await screen.findByRole('textbox', { name: EMAIL_MESSAGE_LABEL }),
    ).toHaveValue(EMAIL_TEMPLATE)
  })

  it('requires a user before approving or revoking', async () => {
    const { approvals, revocations } = captureRequests()
    const { user, onClose } = renderDialog()
    await waitForForm()

    await user.click(screen.getByRole('button', { name: APPROVE_BUTTON_TEXT }))
    expect(await screen.findByText(NO_USER_SELECTED)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: REVOKE_BUTTON_TEXT }))
    expect(screen.getByText(NO_USER_SELECTED)).toBeInTheDocument()

    expect(approvals).toHaveLength(0)
    expect(revocations).toHaveLength(0)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('requires an email message before approving', async () => {
    registerEmailTemplate()
    const { approvals } = captureRequests()
    const { user } = renderDialog()
    expect(
      await screen.findByRole('textbox', { name: EMAIL_MESSAGE_LABEL }),
    ).toHaveValue('')
    await selectUser(user)

    await user.click(screen.getByRole('button', { name: APPROVE_BUTTON_TEXT }))

    expect(await screen.findByText(MESSAGE_BLANK)).toBeInTheDocument()
    expect(approvals).toHaveLength(0)
  })

  it('approves the user for the chosen requirement and emails them the message', async () => {
    const { approvals, messages, uploadedBodies } = captureRequests()
    const { user, onClose, onSuccess } = renderDialog()
    await user.click(await waitForForm())
    await user.click(
      screen.getByRole('option', { name: String(mockACTAccessRequirement.id) }),
    )
    await selectUser(user)
    const messageField = screen.getByRole('textbox', {
      name: EMAIL_MESSAGE_LABEL,
    })
    await user.type(messageField, ' Welcome!')

    await user.click(screen.getByRole('button', { name: APPROVE_BUTTON_TEXT }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(approvals).toEqual([
      {
        requirementId: mockACTAccessRequirement.id,
        accessorId: String(MOCK_USER_ID),
        submitterId: String(MOCK_USER_ID),
        state: ApprovalState.APPROVED,
      },
    ])
    expect(messages).toHaveLength(1)
    expect(messages[0]).toMatchObject({
      recipients: [String(MOCK_USER_ID)],
      subject: EMAIL_SUBJECT,
    })
    const expectedBody = sanitize(EMAIL_TEMPLATE + ' Welcome!')
    expect(uploadedBodies).toEqual([
      expect.objectContaining({
        contentMD5Hex: createHash('md5').update(expectedBody).digest('hex'),
        fileSizeBytes: Buffer.byteLength(expectedBody),
      }),
    ])
    expect(mockDisplayToast).toHaveBeenCalledWith(
      APPROVED_USER + EMAIL_SENT,
      'success',
    )
    expect(onSuccess).toHaveBeenCalled()
  })

  it('reports an approval whose email could not be sent, and only resends the email on retry', async () => {
    const { approvals, messages } = captureRequests()
    server.use(
      http.post(
        `${REPO_ORIGIN}${REPO}/message`,
        () =>
          HttpResponse.json(
            {
              concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
              reason: 'Mail is down',
            },
            { status: 500 },
          ),
        { once: true },
      ),
    )
    const { user, onClose, onSuccess } = renderDialog()
    await screen.findByRole('textbox', { name: EMAIL_MESSAGE_LABEL })
    await selectUser(user)

    await user.click(screen.getByRole('button', { name: APPROVE_BUTTON_TEXT }))

    expect(
      await screen.findByText(APPROVE_BUT_FAIL_TO_EMAIL + 'Mail is down'),
    ).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(onSuccess).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: APPROVE_BUTTON_TEXT }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(approvals).toHaveLength(1)
    expect(messages).toHaveLength(1)
    expect(onSuccess).toHaveBeenCalledTimes(1)
  })

  it('shows why the user could not be approved', async () => {
    const { messages } = captureRequests()
    const reason = 'Only the ACT may approve access'
    server.use(
      http.post(`${REPO_ORIGIN}${REPO}/accessApproval`, () =>
        HttpResponse.json({ reason }, { status: 403 }),
      ),
    )
    const { user, onClose, onSuccess } = renderDialog()
    await screen.findByRole('textbox', { name: EMAIL_MESSAGE_LABEL })
    await selectUser(user)

    await user.click(screen.getByRole('button', { name: APPROVE_BUTTON_TEXT }))

    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(messages).toHaveLength(0)
    expect(onClose).not.toHaveBeenCalled()
    expect(onSuccess).not.toHaveBeenCalled()
  })

  it("shows why the user's approvals could not be revoked", async () => {
    captureRequests()
    const reason = 'Only the ACT may revoke access'
    server.use(
      http.delete(`${REPO_ORIGIN}${REPO}/accessApproval`, () =>
        HttpResponse.json({ reason }, { status: 403 }),
      ),
    )
    const { user, onClose, onSuccess } = renderDialog()
    await waitForForm()
    await selectUser(user)

    await user.click(screen.getByRole('button', { name: REVOKE_BUTTON_TEXT }))

    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(onSuccess).not.toHaveBeenCalled()
  })

  it("revokes the user's approvals for the chosen requirement", async () => {
    const { revocations, approvals } = captureRequests()
    const { user, onClose, onSuccess } = renderDialog()
    await waitForForm()
    await selectUser(user)

    await user.click(screen.getByRole('button', { name: REVOKE_BUTTON_TEXT }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(revocations).toHaveLength(1)
    expect(revocations[0].get('requirementId')).toBe(
      String(mockToUAccessRequirement.id),
    )
    expect(revocations[0].get('accessorId')).toBe(String(MOCK_USER_ID))
    expect(approvals).toHaveLength(0)
    expect(mockDisplayToast).toHaveBeenCalledWith(REVOKED_USER, 'success')
    expect(onSuccess).toHaveBeenCalled()
  })

  it('says so when the entity has no requirement that can be approved directly', async () => {
    server.use(
      ...getAccessRequirementEntityBindingHandlers(REPO_ORIGIN, ENTITY_ID, [
        mockManagedACTAccessRequirement,
      ]),
    )
    renderDialog()

    expect(
      await screen.findByText(NO_COMPATIBLE_ARS_MESSAGE),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: APPROVE_BUTTON_TEXT }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: REVOKE_BUTTON_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('previews the message as HTML', async () => {
    const { user } = renderDialog()
    await screen.findByRole('textbox', { name: EMAIL_MESSAGE_LABEL })

    await user.click(
      screen.getByRole('button', { name: EMAIL_PREVIEW_BUTTON_TEXT }),
    )

    const preview = await screen.findByRole('dialog', {
      name: EMAIL_PREVIEW_DIALOG_TITLE,
    })
    expect(within(preview).getByText(ENTITY_NAME).tagName).toBe('B')
  })

  it('renders nothing while closed', () => {
    renderDialog({ open: false })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
