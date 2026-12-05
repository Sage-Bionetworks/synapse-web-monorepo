import { CLOSE_BUTTON_LABEL } from '@/components/DialogBase'
import {
  mockManagedACTAccessRequirement,
  mockManagedACTAccessRequirementWikiPageKey,
} from '@/mocks/accessRequirement/mockAccessRequirements'
import { MOCK_DATA_ACCESS_REQUEST } from '@/mocks/dataaccess/MockDataAccessRequest'
import { server } from '@/mocks/msw/server'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  mockUserData,
} from '@/mocks/user/mock_user_profile'
import SynapseClient from '@/synapse-client'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  ACCESS_REQUIREMENT_BY_ID,
  DATA_ACCESS_REQUEST,
  DATA_ACCESS_REQUEST_PREVIEW,
  DATA_ACCESS_REQUEST_SIGNATURE,
  DATA_ACCESS_REQUEST_SUBMISSION,
} from '@/utils/APIConstants'
import {
  AccessType,
  JsonSchemaAccessRequirement,
  RestrictableObjectType,
  UploadCallbackResp,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import MarkdownSynapse from '../../../Markdown/MarkdownSynapse'
import * as AccessRequirementListUtils from '../../AccessRequirementListUtils'
import ManualUploadDucStep, {
  ANSWERS_CHANGED_AFTER_ANSWERING_TITLE,
  ManualUploadDucStepProps,
} from './ManualUploadDucStep'
import { REVIEW_ANSWERS_BUTTON_TEXT } from '../../AnswersNeedReviewAlert'
import { ACCESS_REQUIREMENT_CHANGED_ON_SUBMIT_MESSAGE } from '../../accessRequirementOutOfDate'
import {
  getUpdatedClinicalFormHandlers,
  mockUpdatedJsonSchemaAR2,
  REMOVED_DATA_USE_PURPOSE,
} from '@/mocks/accessRequirement/mockUpdatedClinicalForm'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { SUBMISSION_CONTEXT_PROPERTY } from '@/utils/jsonschema/submissionContext'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

// Controls what response the mock upload button fires; reset to success in beforeEach.
let mockUploadResponse: UploadCallbackResp = {
  success: true,
  resp: { fileHandleId: 'new-file-123', fileName: 'signed-duc.pdf' },
}

vi.mock('../UploadDocumentField', () => ({
  UploadDocumentField: vi.fn(
    (props: {
      uploadCallback: (resp: UploadCallbackResp) => void
      documentName: string
    }) => (
      <button onClick={() => props.uploadCallback(mockUploadResponse)}>
        Upload {props.documentName}
      </button>
    ),
  ),
}))

vi.mock('../../../Markdown/MarkdownSynapse', () => ({
  __esModule: true,
  default: vi.fn(),
}))
const mockMarkdownSynapse = vi.mocked(MarkdownSynapse)
mockMarkdownSynapse.mockImplementation(() => (
  <div data-testid={'MarkdownSynapseContent'}></div>
))

vi.spyOn(SynapseClient, 'getUserProfileById').mockImplementation(id => {
  return Promise.resolve(
    mockUserData.find(user => String(user.id) === String(id))!.userProfile!,
  )
})
vi.spyOn(SynapseClient, 'getUserBundle').mockImplementation(id => {
  return Promise.resolve(
    mockUserData.find(user => String(user.id) === String(id))!.userBundle!,
  )
})

const mockGetDataRequestForUpdate = vi.spyOn(
  SynapseClient,
  'getDataAccessRequestForUpdate',
)

vi.spyOn(SynapseClient, 'getWikiPageKeyForAccessRequirement').mockResolvedValue(
  mockManagedACTAccessRequirementWikiPageKey,
)
vi.spyOn(
  AccessRequirementListUtils,
  'useShowAccessRequirementWikiInWizard',
).mockReturnValue(true)

const mockOnHide = vi.fn()
const mockOnBackClicked = vi.fn()
const mockOnSubmissionCreated = vi.fn()

const defaultProps: ManualUploadDucStepProps = {
  managedACTAccessRequirement: {
    ...mockManagedACTAccessRequirement,
    eDucTemplateId: 'educ-template-123',
  },
  subjectId: '9876543',
  subjectType: RestrictableObjectType.ENTITY,
  onHide: mockOnHide,
  onBackClicked: mockOnBackClicked,
  onSubmissionCreated: mockOnSubmissionCreated,
  downloadHrefOverride: 'https://example.com/mock-duc.pdf',
}

function renderComponent(props: Partial<ManualUploadDucStepProps> = {}) {
  const user = userEvent.setup()
  const component = render(
    <ManualUploadDucStep {...defaultProps} {...props} />,
    { wrapper: createWrapper({ withErrorBoundary: true }) },
  )
  return { user, component }
}

const previewEndpoint = `*${DATA_ACCESS_REQUEST_PREVIEW(MOCK_DATA_ACCESS_REQUEST.id)}`
const updateEndpoint = `*${DATA_ACCESS_REQUEST}`
const signatureEndpoint = `*${DATA_ACCESS_REQUEST_SIGNATURE(MOCK_DATA_ACCESS_REQUEST.id)}`
const submissionEndpoint = `*${DATA_ACCESS_REQUEST_SUBMISSION(
  MOCK_DATA_ACCESS_REQUEST.id,
)}`

describe('ManualUploadDucStep', () => {
  beforeEach(() => {
    mockOnHide.mockReset()
    mockOnBackClicked.mockReset()
    mockOnSubmissionCreated.mockReset()
    mockUploadResponse = {
      success: true,
      resp: { fileHandleId: 'new-file-123', fileName: 'signed-duc.pdf' },
    }
    mockGetDataRequestForUpdate.mockResolvedValue({
      ...MOCK_DATA_ACCESS_REQUEST,
      ducFileHandleId: undefined,
      accessorChanges: [
        { userId: String(MOCK_USER_ID), type: AccessType.GAIN_ACCESS },
        { userId: String(MOCK_USER_ID_2), type: AccessType.GAIN_ACCESS },
      ],
    })
  })

  it('renders the "Submit a signed PDF" heading and instructional text', async () => {
    renderComponent()

    await screen.findByRole('heading', {
      name: /Submit a signed PDF instead of e-signatures/i,
    })
    expect(
      screen.getByText(
        /Instead of signing the Data Use Certificate \(DUC\) using DocuSign/i,
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/we recommend using e-signatures/i),
    ).toBeInTheDocument()
  })

  it('renders a collapsed collaborators & signing official panel by default', async () => {
    renderComponent()
    const summary = await screen.findByRole('button', {
      name: /Review your collaborators & signing official/i,
    })
    expect(summary).toHaveAttribute('aria-expanded', 'false')
  })

  it('expands the collaborators panel and lists accessors', async () => {
    const { user } = renderComponent()
    const summary = await screen.findByRole('button', {
      name: /Review your collaborators & signing official/i,
    })
    await user.click(summary)
    await waitFor(() =>
      expect(summary).toHaveAttribute('aria-expanded', 'true'),
    )
    // Each accessor renders a UserBadge — verify the profile lookup was invoked for both.
    await waitFor(() => {
      expect(SynapseClient.getUserBundle).toHaveBeenCalledWith(
        String(MOCK_USER_ID),
        expect.anything(),
        expect.anything(),
      )
    })
  })

  it('renders the Download DUC anchor with the override href', async () => {
    renderComponent()
    const downloadLink = await screen.findByRole('link', {
      name: /Download DUC for Signatures/i,
    })
    expect(downloadLink).toHaveAttribute(
      'href',
      'https://example.com/mock-duc.pdf',
    )
  })

  it('shows an error alert when the preview query fails and no override is provided', async () => {
    server.use(
      http.get(previewEndpoint, () =>
        HttpResponse.json({ reason: 'preview failed' }, { status: 500 }),
      ),
    )
    renderComponent({ downloadHrefOverride: undefined })

    await screen.findByText(/couldn't prepare your DUC for download/i)
    expect(screen.getByText('preview failed')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /Download DUC for Signatures/i }),
    ).not.toBeInTheDocument()
  })

  it('disables the Submit Request button when no signed DUC has been uploaded', async () => {
    renderComponent()
    const submit = await screen.findByRole('button', {
      name: 'Submit Request',
    })
    expect(submit).toBeDisabled()
  })

  it('enables Submit Request when the DAR already has a ducFileHandleId', async () => {
    mockGetDataRequestForUpdate.mockResolvedValue({
      ...MOCK_DATA_ACCESS_REQUEST,
      ducFileHandleId: 'signed-duc-987',
    })
    renderComponent()
    const submit = await screen.findByRole('button', {
      name: 'Submit Request',
    })
    await waitFor(() => expect(submit).toBeEnabled())
  })

  it('invokes onBackClicked when Back is clicked', async () => {
    const { user } = renderComponent()
    const backButton = await screen.findByRole('button', { name: 'Back' })
    await user.click(backButton)
    expect(mockOnBackClicked).toHaveBeenCalledTimes(1)
  })

  it('invokes onHide when the close icon is clicked', async () => {
    const { user } = renderComponent()
    await user.click(
      await screen.findByRole('button', { name: CLOSE_BUTTON_LABEL }),
    )
    expect(mockOnHide).toHaveBeenCalledTimes(1)
  })

  it('submits the DAR and invokes onSubmissionCreated on success', async () => {
    mockGetDataRequestForUpdate.mockResolvedValue({
      ...MOCK_DATA_ACCESS_REQUEST,
      ducFileHandleId: 'signed-duc-987',
    })
    let updateCallCount = 0
    let submitCallCount = 0
    server.use(
      http.post(updateEndpoint, async ({ request }) => {
        updateCallCount += 1
        const body = (await request.json()) as { id: string; etag: string }
        return HttpResponse.json({ ...body, etag: 'new-etag' }, { status: 201 })
      }),
      http.post(submissionEndpoint, () => {
        submitCallCount += 1
        return HttpResponse.json({ submissionId: 'sub-42' }, { status: 201 })
      }),
    )

    const { user } = renderComponent()
    const submit = await screen.findByRole('button', {
      name: 'Submit Request',
    })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    await waitFor(() =>
      expect(mockOnSubmissionCreated).toHaveBeenCalledWith('sub-42'),
    )
    expect(updateCallCount).toBe(1)
    expect(submitCallCount).toBe(1)
  })

  it('shows an error alert when the submission call fails', async () => {
    mockGetDataRequestForUpdate.mockResolvedValue({
      ...MOCK_DATA_ACCESS_REQUEST,
      ducFileHandleId: 'signed-duc-987',
    })
    server.use(
      http.post(updateEndpoint, async ({ request }) => {
        const body = (await request.json()) as { id: string; etag: string }
        return HttpResponse.json({ ...body, etag: 'new-etag' }, { status: 201 })
      }),
      http.post(submissionEndpoint, () =>
        HttpResponse.json({ reason: 'Something went wrong' }, { status: 500 }),
      ),
    )

    const { user } = renderComponent()
    const submit = await screen.findByRole('button', {
      name: 'Submit Request',
    })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    await screen.findByText(/couldn't submit your request/i)
    expect(screen.getByText('Something went wrong')).toBeInTheDocument()
    expect(mockOnSubmissionCreated).not.toHaveBeenCalled()
  })

  it('shows plain-language copy when the submission is rejected because the access requirement changed', async () => {
    const serverReason =
      'This request was last saved against version 1 of the access requirement, which is now on version 2.'
    mockGetDataRequestForUpdate.mockResolvedValue({
      ...MOCK_DATA_ACCESS_REQUEST,
      ducFileHandleId: 'signed-duc-987',
    })
    server.use(
      http.post(updateEndpoint, async ({ request }) => {
        const body = (await request.json()) as { id: string; etag: string }
        return HttpResponse.json({ ...body, etag: 'new-etag' }, { status: 201 })
      }),
      http.post(submissionEndpoint, () =>
        HttpResponse.json(
          {
            reason: serverReason,
            errorCode: 'ACCESS_REQUIREMENT_VERSION_OUT_OF_DATE',
          },
          { status: 400 },
        ),
      ),
    )

    const { user } = renderComponent()
    const submit = await screen.findByRole('button', {
      name: 'Submit Request',
    })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    expect(
      await screen.findByText(ACCESS_REQUIREMENT_CHANGED_ON_SUBMIT_MESSAGE),
    ).toBeVisible()
    expect(screen.queryByText(serverReason)).not.toBeInTheDocument()
  })

  it('shows the save-error alert when the upload callback signals a failure', async () => {
    mockUploadResponse = {
      success: false,
      error: { reason: 'File upload failed' },
    }
    const { user } = renderComponent()
    await user.click(
      await screen.findByRole('button', { name: /Upload Signed DUC/i }),
    )
    await screen.findByText(/couldn't save your change/i)
    expect(screen.getByText('File upload failed')).toBeInTheDocument()
  })

  it('shows the save-error alert when the pre-submit DAR persist fails', async () => {
    mockGetDataRequestForUpdate.mockResolvedValue({
      ...MOCK_DATA_ACCESS_REQUEST,
      ducFileHandleId: 'signed-duc-987',
    })
    server.use(
      http.post(updateEndpoint, () =>
        HttpResponse.json({ reason: 'Server error' }, { status: 500 }),
      ),
    )
    const { user } = renderComponent()
    const submit = await screen.findByRole('button', { name: 'Submit Request' })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)
    await screen.findByText(/couldn't save your change/i)
    expect(screen.getByText('Server error')).toBeInTheDocument()
    expect(mockOnSubmissionCreated).not.toHaveBeenCalled()
  })

  describe('voiding a prior signature routing on upload', () => {
    /**
     * Counts the calls the upload path can make, so each test can assert on whether the void
     * fired rather than only on the update that follows it.
     */
    function trackUploadCalls() {
      const calls = { void: 0, update: 0, preview: 0 }
      return {
        calls,
        handlers: [
          http.get(previewEndpoint, () => {
            calls.preview += 1
            return HttpResponse.json(
              { fileHandleId: 'preview-file-1' },
              { status: 200 },
            )
          }),
          http.delete(signatureEndpoint, () => {
            calls.void += 1
            return new HttpResponse(null, { status: 200 })
          }),
          http.post(updateEndpoint, async ({ request }) => {
            calls.update += 1
            const body = (await request.json()) as { id: string; etag: string }
            return HttpResponse.json(
              { ...body, etag: 'new-etag' },
              { status: 201 },
            )
          }),
        ],
      }
    }

    it('voids the envelope before saving the signed DUC when a routing is in flight', async () => {
      mockGetDataRequestForUpdate.mockResolvedValue({
        ...MOCK_DATA_ACCESS_REQUEST,
        eDucSignatureEnvelopeId: 'envelope-abc',
      })
      const { calls, handlers } = trackUploadCalls()
      server.use(...handlers)

      // Clear the href override so the preview is actually fetched and can be counted.
      const { user } = renderComponent({ downloadHrefOverride: undefined })
      await waitFor(() => expect(calls.preview).toBe(1))
      await user.click(
        await screen.findByRole('button', { name: /Upload Signed DUC/i }),
      )

      // The server rejects a manually-uploaded DUC while a routing is live, so the void has to
      // land before the update is attempted.
      await waitFor(() => expect(calls.void).toBe(1))
      await waitFor(() => expect(calls.update).toBe(1))
      // Regenerating the preview costs a server-side PDF render, and neither voiding nor saving
      // changes what it would contain, so nothing in this sequence may invalidate it.
      expect(calls.preview).toBe(1)
    })

    it('saves the signed DUC without voiding when the user only previewed the DUC', async () => {
      // Generating a preview leaves the request untouched, so a user who reached this step
      // without sending for signature has no envelope and must not be charged a void.
      mockGetDataRequestForUpdate.mockResolvedValue({
        ...MOCK_DATA_ACCESS_REQUEST,
        eDucSignatureEnvelopeId: undefined,
      })
      const { calls, handlers } = trackUploadCalls()
      server.use(...handlers)

      const { user } = renderComponent()
      await user.click(
        await screen.findByRole('button', { name: /Upload Signed DUC/i }),
      )

      await waitFor(() => expect(calls.update).toBe(1))
      expect(calls.void).toBe(0)
    })
  })

  describe('for a JsonSchemaAccessRequirement', () => {
    const accessRequirement =
      mockUpdatedJsonSchemaAR2 as unknown as JsonSchemaAccessRequirement

    function serveRequest(schemaData: Record<string, unknown>) {
      mockGetDataRequestForUpdate.mockResolvedValue({
        ...MOCK_DATA_ACCESS_REQUEST,
        accessRequirementId: String(accessRequirement.id),
        ducFileHandleId: 'signed-duc-987',
        schemaData,
      })
      const savedRequests: Array<{
        schemaData?: unknown
        attachments?: string[]
        ducFileHandleId?: string
      }> = []
      server.use(
        ...getUpdatedClinicalFormHandlers(REPO_ENDPOINT),
        http.get(
          `${REPO_ENDPOINT}${ACCESS_REQUIREMENT_BY_ID(accessRequirement.id)}`,
          () => HttpResponse.json(accessRequirement),
        ),
        http.post(updateEndpoint, async ({ request }) => {
          const body = (await request.json()) as (typeof savedRequests)[number]
          savedRequests.push(body)
          return HttpResponse.json(
            { ...body, etag: 'new-etag' },
            { status: 201 },
          )
        }),
        http.post(submissionEndpoint, () =>
          HttpResponse.json({ submissionId: 'sub-42' }, { status: 201 }),
        ),
      )
      return savedRequests
    }

    it('blocks Submit Request and offers to review the answers when the current form no longer accepts them', async () => {
      serveRequest({
        projectTitle: 'Trial',
        dataUsePurpose: REMOVED_DATA_USE_PURPOSE,
        signedDataUseAgreement: 123,
      })
      const onReviewAnswers = vi.fn()
      const { user } = renderComponent({
        managedACTAccessRequirement: accessRequirement,
        onReviewAnswers,
      })

      expect(
        await screen.findByText(ANSWERS_CHANGED_AFTER_ANSWERING_TITLE),
      ).toBeVisible()
      expect(
        screen.getByRole('button', { name: 'Submit Request' }),
      ).toBeDisabled()
      await user.click(
        screen.getByRole('button', { name: REVIEW_ANSWERS_BUTTON_TEXT }),
      )
      expect(onReviewAnswers).toHaveBeenCalled()
    })

    it('submits without answers to questions the current form no longer asks', async () => {
      const savedRequests = serveRequest({
        projectTitle: 'Trial',
        dataUsePurpose: 'Research',
        signedDataUseAgreement: 123,
        retiredQuestion: 'An earlier answer',
      })
      const { user } = renderComponent({
        managedACTAccessRequirement: accessRequirement,
      })
      const submit = await screen.findByRole('button', {
        name: 'Submit Request',
      })
      await waitFor(() => expect(submit).toBeEnabled())
      await user.click(submit)

      await waitFor(() =>
        expect(mockOnSubmissionCreated).toHaveBeenCalledWith('sub-42'),
      )
      expect(savedRequests.at(-1)?.schemaData).toEqual({
        projectTitle: 'Trial',
        dataUsePurpose: 'Research',
        signedDataUseAgreement: 123,
        [SUBMISSION_CONTEXT_PROPERTY]: 'REQUEST',
      })
      // The attachments are the files the remaining answers give, and the signed DUC is kept
      expect(savedRequests.at(-1)?.attachments).toEqual(['123'])
      expect(savedRequests.at(-1)?.ducFileHandleId).toBe('signed-duc-987')
    })
  })
})
