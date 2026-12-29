import {
  getEntityEvaluationsHandler,
  getUserEvaluationPermissionsHandler,
} from '@/mocks/msw/handlers/evaluationHandlers'
import { server } from '@/mocks/msw/server'
import { useGetShareableEvaluations } from '@/synapse-queries/entity/useGetShareableEvaluations'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { EVALUATION_BY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { UserEvaluationPermissions } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  EvaluationCard,
  EvaluationCardProps,
  ExistingEvaluation,
} from './EvaluationCard'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

describe('test Evaluation Card', () => {
  let permissions: UserEvaluationPermissions
  let evaluation: ExistingEvaluation
  let props: EvaluationCardProps

  const deleteRequests = vi.fn()

  let mockOnEdit = vi.fn()
  let mockOnModifyAccess = vi.fn()
  let mockOnSubmit = vi.fn()
  let mockOnDeleteSuccess = vi.fn()

  let user: ReturnType<(typeof userEvent)['setup']>

  beforeAll(() => {
    user = userEvent.setup({
      pointerEventsCheck: PointerEventsCheckLevel.Never,
    })
  })
  beforeEach(() => {
    evaluation = {
      id: '1234',
      etag: 'eeeeeeeeeeeeeeeee',
      name: 'E V A L U A T I O N',
      description: 'This is an awesome queue',
      ownerId: '1231231321',
      createdOn: '2020-09-18T09:44:04.939Z',
      contentSource: 'syn1111111',
      submissionInstructionsMessage: "no you can't just make a submission",
      submissionReceiptMessage: 'haha submission go brrrrrrrr',
    }

    permissions = {
      canChangePermissions: true,
      canDeleteSubmissions: true,
      canEditSubmissionStatuses: true,
      canParticipate: true,
      canPublicRead: true,
      canView: true,
      canViewPrivateSubmissionStatusAnnotations: true,
      ownerPrincipalId: 12345,
      canEdit: true,
      canSubmit: true,
      canDelete: true,
    }

    mockOnEdit = vi.fn()
    mockOnModifyAccess = vi.fn()
    mockOnSubmit = vi.fn()
    mockOnDeleteSuccess = vi.fn()

    props = {
      evaluation: evaluation,
      onEdit: mockOnEdit,
      onModifyAccess: mockOnModifyAccess,
      onSubmit: mockOnSubmit,
      onDeleteSuccess: mockOnDeleteSuccess,
    }

    server.use(
      getUserEvaluationPermissionsHandler(REPO, permissions),
      http.delete(
        `${REPO}${EVALUATION_BY_ID(':evaluationId')}`,
        ({ params }) => {
          deleteRequests(params.evaluationId)
          return new HttpResponse(null, { status: 200 })
        },
      ),
    )
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  test('retrieve evaluation permissions - failure', async () => {
    server.use(
      http.get(`${REPO}/repo/v1/evaluation/:evalId/permissions`, () =>
        HttpResponse.json(
          { reason: "OOPS! It's a error getting EvaluationPermission" },
          { status: 403 },
        ),
      ),
    )

    render(<EvaluationCard {...props} />, {
      wrapper: createWrapper(),
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "OOPS! It's a error getting EvaluationPermission",
    )
  })

  test('all retrieve calls happy case', async () => {
    render(<EvaluationCard {...props} />, {
      wrapper: createWrapper(),
    })

    await screen.findByRole('heading', { name: 'E V A L U A T I O N (1234)' })
    screen.getByText("no you can't just make a submission")
    screen.getByText('This is an awesome queue')
    screen.getByText(/Created on .+ by/)
    screen.getByRole('button', { name: 'Submit' })

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('submit button not shown when user does not have permission', async () => {
    permissions.canSubmit = false

    render(<EvaluationCard {...props} />, {
      wrapper: createWrapper(),
    })

    await screen.findByRole('heading', { name: 'E V A L U A T I O N (1234)' })
    expect(
      screen.queryByRole('button', { name: 'Submit' }),
    ).not.toBeInTheDocument()
  })

  test('no permissions for any dropdown option - no dropdown shown', async () => {
    permissions.canEdit = false
    permissions.canChangePermissions = false
    permissions.canDelete = false

    render(<EvaluationCard {...props} />, {
      wrapper: createWrapper(),
    })

    await screen.findByRole('heading', { name: 'E V A L U A T I O N (1234)' })
    expect(
      screen.queryByRole('button', { name: 'Options' }),
    ).not.toBeInTheDocument()
  })

  test('no permissions for edit dropdown option - hide option', async () => {
    permissions.canEdit = false

    render(<EvaluationCard {...props} />, {
      wrapper: createWrapper(),
    })

    // Open the dropdown menu
    const dropdown = await screen.findByRole('button', { name: 'Options' })
    await user.click(dropdown)

    const dropdownItems = screen.getAllByRole('menuitem')
    expect(dropdownItems).toHaveLength(2)

    // Click "Modify Access"
    const modifyAccessOption = dropdownItems[0]
    within(modifyAccessOption).getByText('Modify Access')
    await user.click(modifyAccessOption)
    expect(mockOnModifyAccess).toHaveBeenCalled()

    // Click "Delete"
    const deleteOption = dropdownItems[1]
    within(deleteOption).getByText('Delete')
    await user.click(deleteOption)

    // Confirm delete
    const modal = screen.getByRole('dialog')
    await user.click(within(modal).getByRole('checkbox'))
    const deleteButton = within(modal).getByRole('button', { name: 'Delete' })
    await userEvent.click(deleteButton)

    await waitFor(() => expect(mockOnDeleteSuccess).toHaveBeenCalled())
    expect(deleteRequests).toHaveBeenCalledWith(evaluation.id)
  })

  test('no permissions for modify access dropdown option - hide option', async () => {
    permissions.canChangePermissions = false

    render(<EvaluationCard {...props} />, {
      wrapper: createWrapper(),
    })

    // Open the dropdown menu
    const dropdown = await screen.findByRole('button', { name: 'Options' })
    await user.click(dropdown)

    const dropdownItems = screen.getAllByRole('menuitem')
    expect(dropdownItems).toHaveLength(2)

    // Click "Edit"
    const editOption = dropdownItems[0]
    within(editOption).getByText('Edit')
    await user.click(editOption)
    expect(mockOnEdit).toHaveBeenCalled()

    // Click "Delete"
    const deleteOption = dropdownItems[1]
    within(deleteOption).getByText('Delete')
    await user.click(deleteOption)

    // Confirm delete
    const modal = screen.getByRole('dialog')
    await user.click(within(modal).getByRole('checkbox'))
    const deleteButton = within(modal).getByRole('button', { name: 'Delete' })
    await user.click(deleteButton)

    await waitFor(() => expect(mockOnDeleteSuccess).toHaveBeenCalled())
    expect(deleteRequests).toHaveBeenCalledWith(evaluation.id)
  })

  test('no permissions for delete dropdown option - hide option', async () => {
    permissions.canDelete = false

    render(<EvaluationCard {...props} />, {
      wrapper: createWrapper(),
    })

    // Open the dropdown menu
    const dropdown = await screen.findByRole('button', { name: 'Options' })
    await user.click(dropdown)

    const dropdownItems = screen.getAllByRole('menuitem')
    expect(dropdownItems).toHaveLength(2)

    // Click "Edit"
    const editOption = dropdownItems[0]
    within(editOption).getByText('Edit')
    await user.click(editOption)
    expect(mockOnEdit).toHaveBeenCalled()

    // Click "Modify Access"
    const modifyAccessOption = dropdownItems[1]
    within(modifyAccessOption).getByText('Modify Access')
    await user.click(modifyAccessOption)
    expect(mockOnModifyAccess).toHaveBeenCalled()
  })

  test('permissions for all dropdown options', async () => {
    render(<EvaluationCard {...props} />, {
      wrapper: createWrapper(),
    })

    // Open the dropdown menu
    const dropdown = await screen.findByRole('button', { name: 'Options' })
    await user.click(dropdown)

    const dropdownItems = screen.getAllByRole('menuitem')
    expect(dropdownItems).toHaveLength(3)

    // Click "Edit"
    const editOption = dropdownItems[0]
    within(editOption).getByText('Edit')
    await user.click(editOption)
    expect(mockOnEdit).toHaveBeenCalled()

    // Click "Modify Access"
    const modifyAccessOption = dropdownItems[1]
    within(modifyAccessOption).getByText('Modify Access')
    await user.click(modifyAccessOption)
    expect(mockOnModifyAccess).toHaveBeenCalled()

    // Click "Delete"
    const deleteOption = dropdownItems[2]
    within(deleteOption).getByText('Delete')
    await user.click(deleteOption)

    // Confirm delete
    const modal = screen.getByRole('dialog')
    await user.click(within(modal).getByRole('checkbox'))
    const deleteButton = within(modal).getByRole('button', { name: 'Delete' })
    await user.click(deleteButton)

    await waitFor(() => expect(mockOnDeleteSuccess).toHaveBeenCalled())
    expect(deleteRequests).toHaveBeenCalledWith(evaluation.id)
  })

  test('Delete options API call failure - onDeleteSuccess callback not called', async () => {
    server.use(
      http.delete(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${EVALUATION_BY_ID(':evaluationId')}`,
        () =>
          HttpResponse.json(
            { reason: "OOPS! It's a error Deleting" },
            { status: 403 },
          ),
      ),
    )

    render(<EvaluationCard {...props} />, {
      wrapper: createWrapper(),
    })

    // Open the dropdown menu
    const dropdown = await screen.findByRole('button', { name: 'Options' })
    await user.click(dropdown)

    const dropdownItems = screen.getAllByRole('menuitem')
    expect(dropdownItems).toHaveLength(3)

    // Click "Delete"
    const deleteOption = dropdownItems[2]
    within(deleteOption).getByText('Delete')
    await user.click(deleteOption)

    // Confirm delete
    const modal = screen.getByRole('dialog')
    await user.click(within(modal).getByRole('checkbox'))
    const deleteButton = within(modal).getByRole('button', { name: 'Delete' })
    await user.click(deleteButton)

    within(await screen.findByRole('alert')).getByText(
      "OOPS! It's a error Deleting",
    )
    expect(mockOnDeleteSuccess).not.toHaveBeenCalled()
  })

  test("deleting refreshes the queue's project's shareable queues", async () => {
    function ShareableQueueIds() {
      const { data } = useGetShareableEvaluations(evaluation.contentSource)
      return <p>Shareable: {data?.map(({ id }) => id).join(',')}</p>
    }
    server.use(getEntityEvaluationsHandler(REPO, [evaluation]))
    render(
      <>
        <EvaluationCard {...props} />
        <ShareableQueueIds />
      </>,
      { wrapper: createWrapper() },
    )
    await screen.findByText(`Shareable: ${evaluation.id}`)

    server.use(getEntityEvaluationsHandler(REPO, []))
    await user.click(await screen.findByRole('button', { name: 'Options' }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }))
    const modal = screen.getByRole('dialog')
    await user.click(within(modal).getByRole('checkbox'))
    await user.click(within(modal).getByRole('button', { name: 'Delete' }))

    await screen.findByText('Shareable:')
    expect(mockOnDeleteSuccess).toHaveBeenCalled()
  })
})
