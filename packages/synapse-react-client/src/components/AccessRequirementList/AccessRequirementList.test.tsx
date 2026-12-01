import {
  mockACTAccessRequirement,
  mockManagedACTAccessRequirement,
  mockSelfSignAccessRequirement,
  mockToUAccessRequirement,
} from '@/mocks/accessRequirement/mockAccessRequirements'
import mockFileEntityData from '@/mocks/entity/mockFileEntity'
import {
  mockEDucJsonSchemaAR,
  mockJsonSchemaAR1,
  mockJsonSchemaAR1WikiPage,
  mockJsonSchemaAR1WikiPageKey,
} from '@/mocks/accessRequirement/mockJsonSchemaAccessRequirements'
import { getRegisteredSchemaHandlers } from '@/mocks/msw/handlers/schemaHandlers'
import { mockGenomicsSchema } from '@/mocks/accessRequirement/mockJsonSchemas'
import { server } from '@/mocks/msw/server'
import {
  ACCESS_REQUIREMENT_STATUS,
  ACCESS_REQUIREMENT_WIKI_PAGE_KEY,
  WIKI_PAGE_ID,
} from '@/utils/APIConstants'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { http, HttpResponse } from 'msw'
import { JSONSchema7 } from 'json-schema'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { AccessRequirement } from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { displayToast } from '../ToastMessage/ToastMessage'
import AccessRequirementList, {
  AccessRequirementListProps,
} from './AccessRequirementList'
import * as AccessRequirementListUtils from './AccessRequirementListUtils'
import EDucPreviewStep from './ManagedACTAccessRequirementRequestFlow/EDucPreviewStep/EDucPreviewStep'
import SignatureStatusStep from './ManagedACTAccessRequirementRequestFlow/SignatureStatusStep/SignatureStatusStep'
import JsonSchemaRequestWizard from './JsonSchemaAccessRequirementRequestFlow/JsonSchemaRequestWizard'
import { RequestDataStep } from './RequestDataStep'
import type { RequestableAccessRequirement } from '@/utils/types/RequestableAccessRequirement'

type ComponentModule<T> = { default: T }

vi.mock('../ToastMessage/ToastMessage')
const mockedDisplayToast = vi.mocked(displayToast)

vi.mock(
  './ManagedACTAccessRequirementRequestFlow/EDucPreviewStep/EDucPreviewStep',
  () => ({
    __esModule: true,
    default: vi.fn(),
  }),
)
const MockEDucPreviewStep = vi.mocked(EDucPreviewStep)

// Real unless a test replaces them
vi.mock(
  './ManagedACTAccessRequirementRequestFlow/SignatureStatusStep/SignatureStatusStep',
  async importOriginal => {
    const actual =
      await importOriginal<ComponentModule<typeof SignatureStatusStep>>()
    return { ...actual, default: vi.fn(actual.default) }
  },
)
vi.mock(
  './JsonSchemaAccessRequirementRequestFlow/JsonSchemaRequestWizard',
  async importOriginal => {
    const actual =
      await importOriginal<ComponentModule<typeof JsonSchemaRequestWizard>>()
    return { ...actual, default: vi.fn(actual.default) }
  },
)
const MockSignatureStatusStep = vi.mocked(SignatureStatusStep)
const MockJsonSchemaRequestWizard = vi.mocked(JsonSchemaRequestWizard)

const MOCK_FILE_ENTITY_ID = mockFileEntityData.id

const sortAccessRequirementsByCompletionSpy = vi.spyOn(
  AccessRequirementListUtils,
  'sortAccessRequirementsByCompletion',
)

describe('AccessRequirementList tests', () => {
  async function init(props: AccessRequirementListProps) {
    // We must await asynchronous events for our assertions to pass
    // oxlint-disable-next-line @typescript-eslint/require-await
    await act(async () => {
      render(<AccessRequirementList {...props} />, {
        wrapper: createWrapper(),
      })
    })
  }

  const accessRequirements: Array<AccessRequirement> = [
    mockSelfSignAccessRequirement,
    mockToUAccessRequirement,
    mockManagedACTAccessRequirement,
    mockACTAccessRequirement,
  ]

  const props: AccessRequirementListProps = {
    entityId: MOCK_FILE_ENTITY_ID,
    accessRequirementFromProps: accessRequirements,
    onHide: vi.fn(),
  }

  it('Renders a Access Requirements List with valid props', async () => {
    await init(props)

    await waitFor(() =>
      expect(sortAccessRequirementsByCompletionSpy).toHaveBeenCalled(),
    )
    // There should be 8 distinct requirements shown

    // Must be logged in
    await screen.findByText('signed in', { exact: false })
    // Must be certified (since one or more of the ARs requires it)
    await screen.findByText(/You must first become a/)
    await screen.findAllByText(/certified user/) // may appear multiple times since we also display if the current user is a certified user
    // Must have a verified profile (since one or more of the ARs requires it)
    await screen.findByText('user profile validated', { exact: false })
    // Must have 2fa enabled (since one or more of the ARs requires it)
    await screen.findByText('2FA', { exact: false })

    // Plus one for each AR's own requirements, giving us a total of 8
    await waitFor(() =>
      expect(screen.getAllByTestId('RequirementItem')).toHaveLength(8),
    )
  })

  it('opens directly at the initialWizardEntry step (bypassing the AR list)', async () => {
    await init({
      ...props,
      initialWizardEntry: {
        step: RequestDataStep.SIGNATURE_STATUS,
        accessRequirement: {
          ...mockManagedACTAccessRequirement,
          eDucTemplateId: 'template-abc-123',
        },
      },
    })

    // Wizard is showing the signature-status step, not the AR list.
    await screen.findByRole('heading', {
      name: /Sign a Data Use Certificate/i,
    })
    expect(screen.queryAllByTestId('RequirementItem')).toHaveLength(0)
    // Back is available so the user can navigate to the research project step to modify.
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
  })

  it('shows an info toast and closes the wizard when send-for-signature succeeds', async () => {
    const onHide = vi.fn()
    MockEDucPreviewStep.mockImplementation(({ onSendForSignature }) => (
      <button onClick={onSendForSignature}>Mock send</button>
    ))

    await init({
      ...props,
      onHide,
      initialWizardEntry: {
        step: RequestDataStep.EDUC_PREVIEW,
        accessRequirement: {
          ...mockManagedACTAccessRequirement,
          eDucTemplateId: 'template-abc-123',
        },
      },
    })

    await userEvent.click(
      await screen.findByRole('button', { name: 'Mock send' }),
    )

    expect(mockedDisplayToast).toHaveBeenCalledWith(
      expect.stringContaining('emailed to your collaborators'),
      'info',
      expect.objectContaining({
        primaryButtonConfig: expect.objectContaining({
          text: 'View Request History',
          href: expect.stringMatching(/\/RequestHistory:default$/),
        }),
      }),
    )
    expect(onHide).toHaveBeenCalledTimes(1)
  })

  describe('JsonSchemaAccessRequirement', () => {
    const jsonSchemaAccessRequirement =
      mockJsonSchemaAR1 as unknown as AccessRequirement
    const WIKI_ERROR_REASON = 'The wiki could not be loaded'

    function useRegisteredSchema() {
      server.use(
        http.get(
          `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${ACCESS_REQUIREMENT_STATUS(jsonSchemaAccessRequirement.id)}`,
          () =>
            HttpResponse.json({
              accessRequirementId: String(mockJsonSchemaAR1.id),
              concreteType:
                'org.sagebionetworks.repo.model.dataaccess.ManagedACTAccessRequirementStatus',
              isApproved: false,
            }),
        ),
        ...getRegisteredSchemaHandlers(
          getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
          [mockGenomicsSchema as JSONSchema7],
        ),
      )
    }

    function useWikiKeyResponse(status: number) {
      const state = { requested: false }
      server.use(
        http.get(
          `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${ACCESS_REQUIREMENT_WIKI_PAGE_KEY(jsonSchemaAccessRequirement.id)}`,
          () => {
            state.requested = true
            return status === 200
              ? HttpResponse.json(mockJsonSchemaAR1WikiPageKey)
              : HttpResponse.json({ reason: WIKI_ERROR_REASON }, { status })
          },
        ),
      )
      return state
    }

    it('opens the request wizard, and does not show a missing wiki as an error', async () => {
      const wikiKey = useWikiKeyResponse(404)
      useRegisteredSchema()
      await init({
        ...props,
        accessRequirementFromProps: [jsonSchemaAccessRequirement],
      })

      const requestAccessButton = await screen.findByRole('button', {
        name: 'Request access',
      })
      await waitFor(() => expect(wikiKey.requested).toBe(true))
      await new Promise(resolve => setTimeout(resolve, 100))
      expect(
        screen.queryByText(WIKI_ERROR_REASON, { exact: false }),
      ).not.toBeInTheDocument()

      await userEvent.click(requestAccessButton)

      expect(await screen.findByText('Requester information')).toBeVisible()
    })

    it('shows the error when the wiki fails to load for a reason other than not existing', async () => {
      useWikiKeyResponse(500)
      useRegisteredSchema()
      await init({
        ...props,
        accessRequirementFromProps: [jsonSchemaAccessRequirement],
      })

      expect(
        await screen.findByText(WIKI_ERROR_REASON, { exact: false }),
      ).toBeVisible()
    })

    it('does not show the access requirement wiki in the request wizard', async () => {
      const WIKI_TEXT = 'Access to these genomics data is controlled.'
      useWikiKeyResponse(200)
      server.use(
        http.get(
          `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${WIKI_PAGE_ID(
            mockJsonSchemaAR1WikiPageKey.ownerObjectType,
            mockJsonSchemaAR1WikiPageKey.ownerObjectId,
            mockJsonSchemaAR1WikiPageKey.wikiPageId,
          )}`,
          () => HttpResponse.json(mockJsonSchemaAR1WikiPage),
        ),
      )
      useRegisteredSchema()
      await init({
        ...props,
        accessRequirementFromProps: [jsonSchemaAccessRequirement],
      })
      expect(await screen.findByText(WIKI_TEXT)).toBeVisible()

      await userEvent.click(
        await screen.findByRole('button', { name: 'Request access' }),
      )

      expect(await screen.findByText('Requester information')).toBeVisible()
      expect(screen.queryByText(WIKI_TEXT)).not.toBeInTheDocument()
    })
  })

  describe('reviewing answers from a step after the request wizard', () => {
    afterEach(async () => {
      const actualSignatureStatusStep = await vi.importActual<
        ComponentModule<typeof SignatureStatusStep>
      >(
        './ManagedACTAccessRequirementRequestFlow/SignatureStatusStep/SignatureStatusStep',
      )
      const actualWizard = await vi.importActual<
        ComponentModule<typeof JsonSchemaRequestWizard>
      >('./JsonSchemaAccessRequirementRequestFlow/JsonSchemaRequestWizard')
      MockSignatureStatusStep.mockImplementation(
        actualSignatureStatusStep.default,
      )
      MockJsonSchemaRequestWizard.mockImplementation(actualWizard.default)
    })

    it('opens the wizard for answers only, and returns the requester to the signature step once they continue, skipping the DUC steps', async () => {
      MockSignatureStatusStep.mockImplementation(({ onReviewAnswers }) => (
        <button onClick={onReviewAnswers}>Mock review answers</button>
      ))
      MockJsonSchemaRequestWizard.mockImplementation(
        ({ accessRequirement, onEDucContinue, answersOnly }) => (
          <button onClick={() => onEDucContinue(accessRequirement)}>
            {answersOnly ? 'Mock continue reviewing answers' : 'Mock continue'}
          </button>
        ),
      )
      await init({
        ...props,
        initialWizardEntry: {
          step: RequestDataStep.SIGNATURE_STATUS,
          accessRequirement:
            mockEDucJsonSchemaAR as unknown as RequestableAccessRequirement,
        },
      })

      await userEvent.click(
        await screen.findByRole('button', { name: 'Mock review answers' }),
      )
      // Only the answers can be changed
      await userEvent.click(
        await screen.findByRole('button', {
          name: 'Mock continue reviewing answers',
        }),
      )

      expect(
        await screen.findByRole('button', { name: 'Mock review answers' }),
      ).toBeVisible()
    })
  })
})
