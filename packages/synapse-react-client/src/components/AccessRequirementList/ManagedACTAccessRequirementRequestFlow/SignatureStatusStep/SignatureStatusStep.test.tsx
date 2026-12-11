import { CLOSE_BUTTON_LABEL } from '@/components/DialogBase'
import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { MOCK_DATA_ACCESS_REQUEST } from '@/mocks/dataaccess/MockDataAccessRequest'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID, mockUserData } from '@/mocks/user/mock_user_profile'
import SynapseClient from '@/synapse-client'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { mockJsonSchemaAR2 } from '@/mocks/accessRequirement/mockJsonSchemaAccessRequirements'
import {
  ACCESS_REQUIREMENT_BY_ID,
  DATA_ACCESS_REQUEST,
  DATA_ACCESS_REQUEST_SIGNATURE_FILEHANDLE_ID,
  DATA_ACCESS_REQUEST_SIGNATURE_PRECHECK,
  DATA_ACCESS_REQUEST_SIGNATURE_STATUS,
  DATA_ACCESS_REQUEST_SUBMISSION,
} from '@/utils/APIConstants'
import { EDucSignatureStatus } from '@sage-bionetworks/synapse-client'
import {
  JsonSchemaAccessRequirement,
  RestrictableObjectType,
} from '@sage-bionetworks/synapse-types'
import { formatDate } from '@/utils/functions/DateFormatter'
import { render, screen, waitFor } from '@testing-library/react'
import dayjs from 'dayjs'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import SignatureStatusStep, {
  ANSWERS_CHANGED_AFTER_SIGNING_TITLE,
  SignatureStatusStepProps,
} from './SignatureStatusStep'
import { REVIEW_ANSWERS_BUTTON_TEXT } from '../../AnswersNeedReviewAlert'
import { ACCESS_REQUIREMENT_CHANGED_ON_SUBMIT_MESSAGE } from '../../accessRequirementOutOfDate'
import { CURRENT_FORM_UNAVAILABLE_TITLE } from '../../CurrentFormUnavailableAlert'
import {
  getUpdatedClinicalFormHandlers,
  mockUpdatedJsonSchemaAR2,
  REMOVED_DATA_USE_PURPOSE,
} from '@/mocks/accessRequirement/mockUpdatedClinicalForm'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { SUBMISSION_CONTEXT_PROPERTY } from '@/utils/jsonschema/submissionContext'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const OUT_OF_DATE_SERVER_REASON =
  'This request was last saved against version 1 of the access requirement, which is now on version 2.'
// The mock is typed with the generated client; the step is typed with the legacy access requirement types
const updatedJsonSchemaAccessRequirement =
  mockUpdatedJsonSchemaAR2 as unknown as JsonSchemaAccessRequirement

vi.spyOn(SynapseClient, 'getUserProfileById').mockImplementation(id => {
  return Promise.resolve(
    mockUserData.find(user => String(user.id) === String(id))!.userProfile!,
  )
})

const mockGetDataRequestForUpdate = vi.spyOn(
  SynapseClient,
  'getDataAccessRequestForUpdate',
)

const mockOnHide = vi.fn()
const mockOnBackClicked = vi.fn()
const mockOnSubmissionCreated = vi.fn()

const defaultProps: SignatureStatusStepProps = {
  managedACTAccessRequirement: {
    ...mockManagedACTAccessRequirement,
    eDucTemplateId: 'educ-template-123',
  },
  subjectId: '9876543',
  subjectType: RestrictableObjectType.ENTITY,
  onHide: mockOnHide,
  onBackClicked: mockOnBackClicked,
  onSubmissionCreated: mockOnSubmissionCreated,
}

function renderComponent(
  props: Partial<SignatureStatusStepProps> = {},
  wrapper = createWrapper({ withErrorBoundary: true }),
) {
  const user = userEvent.setup()
  const component = render(
    <SignatureStatusStep {...defaultProps} {...props} />,
    { wrapper },
  )
  return { user, component }
}

const statusEndpoint = `*${DATA_ACCESS_REQUEST_SIGNATURE_STATUS(
  MOCK_DATA_ACCESS_REQUEST.id,
)}`
const signedFileHandleEndpoint = `*${DATA_ACCESS_REQUEST_SIGNATURE_FILEHANDLE_ID(
  MOCK_DATA_ACCESS_REQUEST.id,
)}`
const precheckEndpoint = `*${DATA_ACCESS_REQUEST_SIGNATURE_PRECHECK(
  MOCK_DATA_ACCESS_REQUEST.id,
)}`
const updateEndpoint = `*${DATA_ACCESS_REQUEST}`
const submissionEndpoint = `*${DATA_ACCESS_REQUEST_SUBMISSION(
  MOCK_DATA_ACCESS_REQUEST.id,
)}`

const DECLINED_REASON =
  'The intended data use statement does not match what we discussed.'
const DECLINED_ON = '2026-03-15T14:30:00.000Z'

const partiallySignedStatus: EDucSignatureStatus = {
  ducStatus: 'sent',
  includesRequestChanges: true,
  signerStatus: [
    { name: 'Alice Accessor', userId: String(MOCK_USER_ID), status: 'done' },
    { name: 'Bob Collaborator', userId: '3388889', status: 'pending' },
    { name: 'Cara Officer', status: 'pending' },
    {
      name: 'Dan Declined',
      status: 'declined',
      declinedReason: DECLINED_REASON,
      declinedOn: DECLINED_ON,
    },
  ],
}

/** Answers the precheck in the `{ result }` shape the deployed service uses. */
function precheckHandler(canUpdate: boolean) {
  return http.get(precheckEndpoint, () =>
    HttpResponse.json({ result: canUpdate }, { status: 200 }),
  )
}

const fullySignedStatus: EDucSignatureStatus = {
  ducStatus: 'completed',
  includesRequestChanges: true,
  signerStatus: [
    { name: 'Alice Accessor', userId: String(MOCK_USER_ID), status: 'done' },
    { name: 'Bob Collaborator', userId: '3388889', status: 'done' },
    { name: 'Cara Officer', status: 'done' },
  ],
}

describe('SignatureStatusStep', () => {
  beforeEach(() => {
    mockOnHide.mockReset()
    mockOnBackClicked.mockReset()
    mockOnSubmissionCreated.mockReset()
    mockGetDataRequestForUpdate.mockResolvedValue({
      ...MOCK_DATA_ACCESS_REQUEST,
      eDucSignatureEnvelopeId: 'docusign-envelope-xyz',
    })
  })

  it('renders the heading and instructional copy', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
    )
    renderComponent()

    await screen.findByRole('heading', {
      name: /Sign a Data Use Certificate/i,
    })
    expect(
      screen.getByText(/Your DUC has been emailed to your Collaborators/i),
    ).toBeInTheDocument()
  })

  it('shows the count of collected signatures and lists outstanding signers', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
    )
    renderComponent()

    await screen.findByText(/1 out of 4 signatures collected/i)
    await screen.findByText(/still waiting for signatures from/i)

    // Signer with a userId is linked to their Synapse profile in a new tab.
    const bobLink = screen.getByRole('link', { name: 'Bob Collaborator' })
    expect(bobLink).toHaveAttribute('target', '_blank')
    expect(bobLink).toHaveAttribute(
      'href',
      expect.stringMatching(/Profile:3388889$/),
    )

    // Signer without a userId is rendered as plain text (no link).
    expect(screen.getByText('Cara Officer').tagName).not.toBe('A')

    // Signers whose status is neither 'pending' nor 'done' show a status label.
    expect(screen.getByText(/Dan Declined/)).toBeInTheDocument()

    // The already-signed accessor is not listed as outstanding.
    expect(screen.queryByText('Alice Accessor')).not.toBeInTheDocument()
  })

  it('dates the decline and quotes the reason the signer gave', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
    )
    renderComponent()

    // Formatted through the shared date helper so the assertion follows the user's timezone
    // preference rather than pinning a rendering of the timestamp.
    await screen.findByText(`(declined ${formatDate(dayjs(DECLINED_ON))})`, {
      exact: false,
    })

    const reason = screen.getByText(DECLINED_REASON)
    expect(reason.tagName).toBe('BLOCKQUOTE')
  })

  it('omits the decline details for signers who have not declined', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(
          {
            ...partiallySignedStatus,
            signerStatus: partiallySignedStatus.signerStatus!.filter(
              signer => signer.status !== 'declined',
            ),
          } satisfies EDucSignatureStatus,
          { status: 200 },
        ),
      ),
    )
    renderComponent()

    await screen.findByText(/still waiting for signatures from/i)
    expect(screen.queryByText(DECLINED_REASON)).not.toBeInTheDocument()
    expect(screen.queryByText(/\(declined/)).not.toBeInTheDocument()
  })

  it('shows the "All signatures collected" message when every signer is done', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(fullySignedStatus, { status: 200 }),
      ),
    )
    renderComponent()

    await screen.findByText(/All signatures collected/i)
    expect(
      screen.queryByText(/still waiting for signatures from/i),
    ).not.toBeInTheDocument()
  })

  it('disables Submit until all signatures are collected', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
    )
    renderComponent()

    const submit = await screen.findByRole('button', { name: 'Submit' })
    await waitFor(() => expect(submit).toBeDisabled())
  })

  it('enables Submit once all signatures are collected and the signed file handle loads', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(fullySignedStatus, { status: 200 }),
      ),
      http.get(signedFileHandleEndpoint, () =>
        HttpResponse.json(
          { fileHandleId: 'signed-duc-file-handle' },
          { status: 200 },
        ),
      ),
    )
    renderComponent()

    const submit = await screen.findByRole('button', { name: 'Submit' })
    await waitFor(() => expect(submit).toBeEnabled())
  })

  it('invokes onBackClicked when Back is clicked', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
    )
    const { user } = renderComponent()
    await user.click(await screen.findByRole('button', { name: 'Back' }))
    expect(mockOnBackClicked).toHaveBeenCalledTimes(1)
  })

  it('tells the user that Back can be used to update collaborators mid-signature', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
      precheckHandler(true),
    )
    renderComponent()

    await screen.findByText(/update the list of Collaborators by pressing/i)
    expect(
      screen.getByText(/already signed will not need to sign again/i),
    ).toBeInTheDocument()
  })

  it('omits the update-collaborators copy when the precheck says the envelope is not updatable', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
      precheckHandler(false),
    )
    renderComponent()

    // Only the server knows why an envelope can't be corrected -- cancelled, declined, completed.
    await screen.findByText(/1 out of 4 signatures collected/i)
    expect(
      screen.queryByText(/update the list of Collaborators by pressing/i),
    ).not.toBeInTheDocument()
  })

  it('omits the update-collaborators copy when the precheck request fails', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
      http.get(precheckEndpoint, () =>
        HttpResponse.json({ reason: 'precheck unavailable' }, { status: 500 }),
      ),
    )
    renderComponent()

    // The copy is advisory, so a precheck outage withholds the guidance rather than guessing.
    await screen.findByText(/1 out of 4 signatures collected/i)
    expect(
      screen.queryByText(/update the list of Collaborators by pressing/i),
    ).not.toBeInTheDocument()
  })

  it('omits the update-collaborators copy once every signature is collected', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(fullySignedStatus, { status: 200 }),
      ),
    )
    renderComponent()

    await screen.findByText(/All signatures collected/i)
    expect(
      screen.queryByText(/update the list of Collaborators by pressing/i),
    ).not.toBeInTheDocument()
  })

  it('omits the update-collaborators copy when there is no step to go back to', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
      precheckHandler(true),
    )
    renderComponent({ onBackClicked: undefined })

    await screen.findByText(/1 out of 4 signatures collected/i)
    expect(
      screen.queryByText(/update the list of Collaborators by pressing/i),
    ).not.toBeInTheDocument()
  })

  it('hides the Back button when onBackClicked is not provided', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
    )
    renderComponent({ onBackClicked: undefined })
    await screen.findByRole('button', { name: 'Submit' })
    expect(
      screen.queryByRole('button', { name: 'Back' }),
    ).not.toBeInTheDocument()
  })

  it('invokes onHide when the close icon is clicked', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
    )
    const { user } = renderComponent()
    await user.click(
      await screen.findByRole('button', { name: CLOSE_BUTTON_LABEL }),
    )
    expect(mockOnHide).toHaveBeenCalledTimes(1)
  })

  it('refetches the status when the Refresh button is clicked', async () => {
    let callCount = 0
    server.use(
      http.get(statusEndpoint, () => {
        callCount += 1
        return HttpResponse.json(partiallySignedStatus, { status: 200 })
      }),
    )
    const { user } = renderComponent()
    await screen.findByText(/1 out of 4 signatures collected/i)
    const initialCount = callCount
    await user.click(screen.getByRole('button', { name: /Refresh/i }))
    await waitFor(() => expect(callCount).toBeGreaterThan(initialCount))
  })

  it('renders the View DUC link using viewDucHrefOverride when provided', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(partiallySignedStatus, { status: 200 }),
      ),
    )
    renderComponent({
      viewDucHrefOverride: 'https://example.com/mock-duc.pdf',
    })
    const viewDucLink = await screen.findByRole('link', { name: /View DUC/i })
    expect(viewDucLink).toHaveAttribute(
      'href',
      'https://example.com/mock-duc.pdf',
    )
    expect(viewDucLink).toHaveAttribute('target', '_blank')
  })

  it('shows an error alert when the status query fails', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json({ reason: 'status failed' }, { status: 500 }),
      ),
    )
    renderComponent()

    await screen.findByText(/couldn't load the current signature status/i)
    expect(screen.getByText('status failed')).toBeInTheDocument()
  })

  it('submits the request with the signed DUC file handle attached', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(fullySignedStatus, { status: 200 }),
      ),
      http.get(signedFileHandleEndpoint, () =>
        HttpResponse.json(
          { fileHandleId: 'signed-duc-file-handle' },
          { status: 200 },
        ),
      ),
    )
    let updatedBody: { ducFileHandleId?: string } | undefined
    let submitCallCount = 0
    server.use(
      http.post(updateEndpoint, async ({ request }) => {
        const body = (await request.json()) as {
          id: string
          etag: string
          ducFileHandleId?: string
        }
        updatedBody = body
        return HttpResponse.json({ ...body, etag: 'new-etag' }, { status: 201 })
      }),
      http.post(submissionEndpoint, () => {
        submitCallCount += 1
        return HttpResponse.json({ submissionId: 'sub-99' }, { status: 201 })
      }),
    )

    const { user } = renderComponent()
    const submit = await screen.findByRole('button', { name: 'Submit' })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    await waitFor(() =>
      expect(mockOnSubmissionCreated).toHaveBeenCalledWith('sub-99'),
    )
    expect(updatedBody?.ducFileHandleId).toBe('signed-duc-file-handle')
    expect(submitCallCount).toBe(1)
  })

  it('shows the save-error alert when the pre-submit DAR persist fails', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(fullySignedStatus, { status: 200 }),
      ),
      http.get(signedFileHandleEndpoint, () =>
        HttpResponse.json(
          { fileHandleId: 'signed-duc-file-handle' },
          { status: 200 },
        ),
      ),
      http.post(updateEndpoint, () =>
        HttpResponse.json({ reason: 'Server error' }, { status: 500 }),
      ),
    )
    const { user } = renderComponent()
    const submit = await screen.findByRole('button', { name: 'Submit' })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    await screen.findByText(/couldn't save your change/i)
    expect(screen.getByText('Server error')).toBeInTheDocument()
    expect(mockOnSubmissionCreated).not.toHaveBeenCalled()
  })

  it('shows the submit-error alert when the submission call fails', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(fullySignedStatus, { status: 200 }),
      ),
      http.get(signedFileHandleEndpoint, () =>
        HttpResponse.json(
          { fileHandleId: 'signed-duc-file-handle' },
          { status: 200 },
        ),
      ),
      http.post(updateEndpoint, async ({ request }) => {
        const body = (await request.json()) as { id: string; etag: string }
        return HttpResponse.json({ ...body, etag: 'new-etag' }, { status: 201 })
      }),
      http.post(submissionEndpoint, () =>
        HttpResponse.json({ reason: 'Something went wrong' }, { status: 500 }),
      ),
    )
    const { user } = renderComponent()
    const submit = await screen.findByRole('button', { name: 'Submit' })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    await screen.findByText(/couldn't submit your request/i)
    expect(screen.getByText('Something went wrong')).toBeInTheDocument()
    expect(mockOnSubmissionCreated).not.toHaveBeenCalled()
  })

  it('shows plain-language copy when the submission is rejected because the access requirement changed', async () => {
    server.use(
      http.get(statusEndpoint, () =>
        HttpResponse.json(fullySignedStatus, { status: 200 }),
      ),
      http.get(signedFileHandleEndpoint, () =>
        HttpResponse.json(
          { fileHandleId: 'signed-duc-file-handle' },
          { status: 200 },
        ),
      ),
      http.post(updateEndpoint, async ({ request }) => {
        const body = (await request.json()) as { id: string; etag: string }
        return HttpResponse.json({ ...body, etag: 'new-etag' }, { status: 201 })
      }),
      http.post(submissionEndpoint, () =>
        HttpResponse.json(
          {
            reason: OUT_OF_DATE_SERVER_REASON,
            errorCode: 'ACCESS_REQUIREMENT_VERSION_OUT_OF_DATE',
          },
          { status: 400 },
        ),
      ),
    )
    const { user } = renderComponent()
    const submit = await screen.findByRole('button', { name: 'Submit' })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    expect(
      await screen.findByText(ACCESS_REQUIREMENT_CHANGED_ON_SUBMIT_MESSAGE),
    ).toBeVisible()
    expect(
      screen.queryByText(OUT_OF_DATE_SERVER_REASON),
    ).not.toBeInTheDocument()
  })

  describe('for a JsonSchemaAccessRequirement', () => {
    const onReviewAnswers = vi.fn()
    const props: Partial<SignatureStatusStepProps> = {
      managedACTAccessRequirement: {
        ...updatedJsonSchemaAccessRequirement,
        eDucTemplateId: 'educ-template-123',
      },
      onReviewAnswers,
    }

    function serveFullySignedRequest(schemaData: Record<string, unknown>) {
      mockGetDataRequestForUpdate.mockResolvedValue({
        ...MOCK_DATA_ACCESS_REQUEST,
        accessRequirementId: String(updatedJsonSchemaAccessRequirement.id),
        eDucSignatureEnvelopeId: 'docusign-envelope-xyz',
        schemaData,
      })
      server.use(
        ...getUpdatedClinicalFormHandlers(REPO_ENDPOINT),
        http.get(
          `${REPO_ENDPOINT}${ACCESS_REQUIREMENT_BY_ID(updatedJsonSchemaAccessRequirement.id)}`,
          () => HttpResponse.json(updatedJsonSchemaAccessRequirement),
        ),
        http.get(statusEndpoint, () =>
          HttpResponse.json(fullySignedStatus, { status: 200 }),
        ),
        http.get(signedFileHandleEndpoint, () =>
          HttpResponse.json(
            { fileHandleId: 'signed-duc-file-handle' },
            { status: 200 },
          ),
        ),
      )
    }

    it('blocks Submit and offers to review the answers when the current form no longer accepts them', async () => {
      serveFullySignedRequest({
        projectTitle: 'Trial',
        dataUsePurpose: REMOVED_DATA_USE_PURPOSE,
        signedDataUseAgreement: 123,
      })
      const { user } = renderComponent(props)

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(ANSWERS_CHANGED_AFTER_SIGNING_TITLE)
      expect(alert).toHaveTextContent(
        'does not affect the signatures already collected',
      )
      // Disabled although the same setup enables Submit when the form accepts the answers (below)
      expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled()

      await user.click(
        screen.getByRole('button', { name: REVIEW_ANSWERS_BUTTON_TEXT }),
      )
      expect(onReviewAnswers).toHaveBeenCalled()
    })

    it('tells the requester to review the answers from their request when this step cannot take them there', async () => {
      serveFullySignedRequest({
        projectTitle: 'Trial',
        dataUsePurpose: REMOVED_DATA_USE_PURPOSE,
        signedDataUseAgreement: 123,
      })
      renderComponent({ ...props, onReviewAnswers: undefined })

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Review them from your data access request before you submit.',
      )
      expect(
        screen.queryByRole('button', { name: REVIEW_ANSWERS_BUTTON_TEXT }),
      ).not.toBeInTheDocument()
    })

    it('checks the answers against the access requirement as it is on the server, not a copy cached before the step opened', async () => {
      serveFullySignedRequest({
        projectTitle: 'Trial',
        dataUsePurpose: REMOVED_DATA_USE_PURPOSE,
        signedDataUseAgreement: 123,
      })
      // The earlier form, which still offers the answer
      const cachedAccessRequirement =
        mockJsonSchemaAR2 as unknown as JsonSchemaAccessRequirement
      const { wrapperFn, queryClient } = createWrapperAndQueryClient({
        withErrorBoundary: true,
      })
      queryClient.setQueryData(
        MOCK_CONTEXT_VALUE.keyFactory.getAccessRequirementQueryKey(
          String(cachedAccessRequirement.id),
        ),
        cachedAccessRequirement,
      )
      renderComponent(
        {
          ...props,
          managedACTAccessRequirement: {
            ...cachedAccessRequirement,
            eDucTemplateId: 'educ-template-123',
          },
        },
        wrapperFn,
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        ANSWERS_CHANGED_AFTER_SIGNING_TITLE,
      )
      expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled()
    })

    it('blocks Submit when the current form requires a question the answers leave unanswered', async () => {
      serveFullySignedRequest({
        dataUsePurpose: 'Research',
        signedDataUseAgreement: 123,
      })
      renderComponent(props)

      expect(await screen.findByRole('alert')).toHaveTextContent(
        ANSWERS_CHANGED_AFTER_SIGNING_TITLE,
      )
      expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled()
    })

    it('enables Submit when the current form accepts the answers', async () => {
      serveFullySignedRequest({
        projectTitle: 'Trial',
        dataUsePurpose: 'Research',
        signedDataUseAgreement: 123,
      })
      renderComponent(props)

      const submit = await screen.findByRole('button', { name: 'Submit' })
      await waitFor(() => expect(submit).toBeEnabled())
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('submits without answers to questions the current form no longer asks', async () => {
      serveFullySignedRequest({
        projectTitle: 'Trial',
        dataUsePurpose: 'Research',
        signedDataUseAgreement: 123,
        retiredQuestion: 'An earlier answer',
      })
      const savedRequests: Array<{
        schemaData?: unknown
        attachments?: string[]
        ducFileHandleId?: string
      }> = []
      server.use(
        http.post(updateEndpoint, async ({ request }) => {
          const body = (await request.json()) as (typeof savedRequests)[number]
          savedRequests.push(body)
          return HttpResponse.json(
            { ...body, etag: 'new-etag' },
            { status: 201 },
          )
        }),
        http.post(submissionEndpoint, () =>
          HttpResponse.json({ submissionId: 'sub-1' }, { status: 201 }),
        ),
      )
      const { user } = renderComponent(props)
      const submit = await screen.findByRole('button', { name: 'Submit' })
      await waitFor(() => expect(submit).toBeEnabled())
      await user.click(submit)

      await waitFor(() =>
        expect(mockOnSubmissionCreated).toHaveBeenCalledWith('sub-1'),
      )
      expect(savedRequests.at(-1)?.schemaData).toEqual({
        projectTitle: 'Trial',
        dataUsePurpose: 'Research',
        signedDataUseAgreement: 123,
        [SUBMISSION_CONTEXT_PROPERTY]: 'REQUEST',
      })
      // The attachments are the files the remaining answers give, and the signed DUC is kept
      expect(savedRequests.at(-1)?.attachments).toEqual(['123'])
      expect(savedRequests.at(-1)?.ducFileHandleId).toBe(
        'signed-duc-file-handle',
      )
    })

    function serveSubmissions() {
      const submissions: unknown[] = []
      server.use(
        http.post(updateEndpoint, async ({ request }) =>
          HttpResponse.json(
            { ...((await request.json()) as object), etag: 'new-etag' },
            { status: 201 },
          ),
        ),
        http.post(submissionEndpoint, async ({ request }) => {
          submissions.push(await request.json())
          return HttpResponse.json({ submissionId: 'sub-1' }, { status: 201 })
        }),
      )
      return submissions
    }

    it('does not submit when the access requirement cannot be fetched again on submit, and submits once Retry finds it', async () => {
      serveFullySignedRequest({
        projectTitle: 'Trial',
        dataUsePurpose: 'Research',
        signedDataUseAgreement: 123,
      })
      const submissions = serveSubmissions()
      const { user } = renderComponent(props)
      const submit = await screen.findByRole('button', { name: 'Submit' })
      await waitFor(() => expect(submit).toBeEnabled())
      // The copy fetched as the step opened is not evidence that the form is still current
      server.use(
        http.get(
          `${REPO_ENDPOINT}${ACCESS_REQUIREMENT_BY_ID(updatedJsonSchemaAccessRequirement.id)}`,
          () =>
            HttpResponse.json(
              { reason: 'The access requirement is unavailable' },
              { status: 400 },
            ),
          { once: true },
        ),
      )
      await user.click(submit)

      expect(
        await screen.findByText(CURRENT_FORM_UNAVAILABLE_TITLE),
      ).toBeVisible()
      expect(submissions).toHaveLength(0)

      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() =>
        expect(mockOnSubmissionCreated).toHaveBeenCalledWith('sub-1'),
      )
      expect(submissions).toHaveLength(1)
    })

    it('does not submit when the form changed after the step opened to reject the answers', async () => {
      serveFullySignedRequest({
        projectTitle: 'Trial',
        dataUsePurpose: REMOVED_DATA_USE_PURPOSE,
        signedDataUseAgreement: 123,
      })
      // The earlier form, which still offers the answer, until the requester submits
      server.use(
        http.get(
          `${REPO_ENDPOINT}${ACCESS_REQUIREMENT_BY_ID(updatedJsonSchemaAccessRequirement.id)}`,
          () => HttpResponse.json(mockJsonSchemaAR2),
          { once: true },
        ),
      )
      const submissions = serveSubmissions()
      const { user } = renderComponent(props)
      const submit = await screen.findByRole('button', { name: 'Submit' })
      await waitFor(() => expect(submit).toBeEnabled())

      await user.click(submit)

      expect(await screen.findByRole('alert')).toHaveTextContent(
        ANSWERS_CHANGED_AFTER_SIGNING_TITLE,
      )
      expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled()
      expect(submissions).toHaveLength(0)
    })
  })
})
