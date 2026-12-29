import { mockAdministratorEvaluationPermissions } from '@/mocks/entity/mockEvaluationQueue'
import {
  getEvaluationAclHandler,
  getUserEvaluationPermissionsHandler,
} from '@/mocks/msw/handlers/evaluationHandlers'
import { server } from '@/mocks/msw/server'
import {
  MOCK_AUTHENTICATED_PRINCIPAL_ID,
  MOCK_PUBLIC_PRINCIPAL_ID,
} from '@/mocks/realm/mockRealmPrincipal'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_NAME,
  MOCK_USER_NAME_2,
} from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { AccessControlList } from '@sage-bionetworks/synapse-client'
import {
  ACCESS_TYPE,
  AccessControlList as AccessControlListJSON,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { vi } from 'vitest'
import { queryForAddUserCombobox } from '../AclEditor/AclEditor.test-utils'
import { REMOVE_BUTTON_LABEL } from '../AclEditor/ResourceAccessItem'
import {
  AUTHENTICATED_GROUP_DISPLAY_TEXT,
  PUBLIC_GROUP_DISPLAY_TEXT,
} from '../TeamBadge'
import { displayToast } from '../ToastMessage/ToastMessage'
import {
  CANNOT_MODIFY_OWN_PERMISSIONS_MESSAGE,
  EvaluationAclEditorDialog,
  getEvaluationSharingTitle,
  PERMISSIONS_SAVED_MESSAGE,
} from './EvaluationAclEditorDialog'

vi.mock(import('../ToastMessage/ToastMessage'), async importOriginal => ({
  ...(await importOriginal()),
  displayToast: vi.fn(),
}))

const EVALUATION = { id: '9614112', name: 'My Queue' }
const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ACL_URL = `${REPO}/repo/v1/evaluation/acl`
const CURRENT_USER_TEXT = `@${MOCK_USER_NAME}`
const OTHER_USER_TEXT = `@${MOCK_USER_NAME_2}`

const ACL: AccessControlList = {
  id: EVALUATION.id,
  etag: 'etag',
  resourceAccess: new Set([
    { principalId: MOCK_USER_ID, accessType: new Set([ACCESS_TYPE.READ]) },
    {
      principalId: MOCK_USER_ID_2,
      accessType: new Set([ACCESS_TYPE.READ, ACCESS_TYPE.SUBMIT]),
    },
    {
      principalId: MOCK_PUBLIC_PRINCIPAL_ID,
      accessType: new Set([ACCESS_TYPE.READ]),
    },
    {
      principalId: MOCK_AUTHENTICATED_PRINCIPAL_ID,
      accessType: new Set([ACCESS_TYPE.READ]),
    },
  ]),
}

/** The ACL the server returns; a test may change it to simulate an edit made elsewhere */
let serverAcl: AccessControlList

function registerHandlers(canChangePermissions: boolean) {
  serverAcl = ACL
  const onPut = vi.fn<(acl: AccessControlListJSON) => void>()
  server.use(
    getEvaluationAclHandler(REPO, () => serverAcl),
    getUserEvaluationPermissionsHandler(REPO, {
      ...mockAdministratorEvaluationPermissions,
      canChangePermissions,
    }),
    http.put(ACL_URL, async ({ request }) => {
      const body = (await request.json()) as AccessControlListJSON
      onPut(body)
      return HttpResponse.json(body)
    }),
  )
  return onPut
}

function renderDialog() {
  const onClose = vi.fn()
  const onSaved = vi.fn()
  const renderWithOpen = (open: boolean) => (
    <EvaluationAclEditorDialog
      open={open}
      evaluation={EVALUATION}
      onClose={onClose}
      onSaved={onSaved}
    />
  )
  const { rerender } = render(renderWithOpen(true), {
    wrapper: createWrapper(),
  })
  return {
    onClose,
    onSaved,
    setOpen: (open: boolean) => rerender(renderWithOpen(open)),
  }
}

async function findRow(principalText: string) {
  return (await screen.findByText(principalText)).closest<HTMLElement>(
    '[role="row"]',
  )!
}

function expectRowLocked(row: HTMLElement) {
  expect(within(row).queryByRole('combobox')).not.toBeInTheDocument()
  expect(
    within(row).queryByRole('button', { name: REMOVE_BUTTON_LABEL }),
  ).not.toBeInTheDocument()
}

describe('EvaluationAclEditorDialog', () => {
  beforeEach(() => {
    vi.mocked(displayToast).mockClear()
  })

  it('saves a changed ACL and reports success', async () => {
    const onPut = registerHandlers(true)
    const { onClose, onSaved } = renderDialog()

    screen.getByRole('heading', {
      name: getEvaluationSharingTitle(EVALUATION.name, EVALUATION.id),
    })
    const otherUserRow = await findRow(OTHER_USER_TEXT)
    const save = screen.getByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()

    await userEvent.click(
      within(otherUserRow).getByRole('button', { name: REMOVE_BUTTON_LABEL }),
    )
    await waitFor(() =>
      expect(screen.queryByText(OTHER_USER_TEXT)).not.toBeInTheDocument(),
    )
    await userEvent.click(save)

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(onClose).toHaveBeenCalled()
    expect(onPut).toHaveBeenCalledWith(
      expect.objectContaining({ id: EVALUATION.id, etag: ACL.etag }),
    )
    expect(
      onPut.mock.calls[0][0].resourceAccess.toSorted(
        (a, b) => a.principalId - b.principalId,
      ),
    ).toEqual([
      { principalId: MOCK_USER_ID, accessType: [ACCESS_TYPE.READ] },
      {
        principalId: MOCK_AUTHENTICATED_PRINCIPAL_ID,
        accessType: [ACCESS_TYPE.READ],
      },
      { principalId: MOCK_PUBLIC_PRINCIPAL_ID, accessType: [ACCESS_TYPE.READ] },
    ])
    expect(displayToast).toHaveBeenCalledWith(
      PERMISSIONS_SAVED_MESSAGE,
      'success',
      expect.objectContaining({ title: 'Success' }),
    )
  })

  it('shows the current ACL when reopened', async () => {
    registerHandlers(true)
    const { setOpen } = renderDialog()
    await findRow(OTHER_USER_TEXT)

    setOpen(false)
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    serverAcl = {
      ...ACL,
      etag: 'etag-changed-elsewhere',
      resourceAccess: new Set(
        [...ACL.resourceAccess!].filter(
          resourceAccess => resourceAccess.principalId !== MOCK_USER_ID_2,
        ),
      ),
    }
    setOpen(true)

    await findRow(CURRENT_USER_TEXT)
    expect(screen.queryByText(OTHER_USER_TEXT)).not.toBeInTheDocument()
  })

  it('does not let the user change or remove their own entry', async () => {
    registerHandlers(true)
    renderDialog()

    const otherUserRow = await findRow(OTHER_USER_TEXT)
    expect(within(otherUserRow).getByRole('combobox')).toBeVisible()
    expect(
      within(otherUserRow).getByRole('button', { name: REMOVE_BUTTON_LABEL }),
    ).toBeVisible()

    expectRowLocked(await findRow(CURRENT_USER_TEXT))
  })

  it('does not let the user add themselves', async () => {
    registerHandlers(true)
    renderDialog()
    await findRow(CURRENT_USER_TEXT)

    await userEvent.type(queryForAddUserCombobox()!, MOCK_USER_NAME)
    await userEvent.click(
      await screen.findByText(new RegExp(`\\(@${MOCK_USER_NAME}\\)`)),
    )

    expect(
      await screen.findByText(CANNOT_MODIFY_OWN_PERMISSIONS_MESSAGE),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it.each([PUBLIC_GROUP_DISPLAY_TEXT, AUTHENTICATED_GROUP_DISPLAY_TEXT])(
    'shows the "%s" entry read-only',
    async groupText => {
      registerHandlers(true)
      renderDialog()

      const groupRow = await findRow(groupText)
      expectRowLocked(groupRow)
      expect(within(groupRow).getByText('Can view')).toBeVisible()
    },
  )

  it('keeps the dialog open and shows the reason when saving fails', async () => {
    registerHandlers(true)
    const reason = 'Forbidden: you may not change this ACL'
    server.use(
      http.put(ACL_URL, () => HttpResponse.json({ reason }, { status: 403 })),
    )
    const { onClose, onSaved } = renderDialog()

    const otherUserRow = await findRow(OTHER_USER_TEXT)
    await userEvent.click(
      within(otherUserRow).getByRole('button', { name: REMOVE_BUTTON_LABEL }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText(reason)).toBeVisible()
    expect(onClose).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(displayToast).not.toHaveBeenCalled()
  })

  it('shows the reason and no Save when the ACL fails to load', async () => {
    registerHandlers(true)
    const reason = 'The ACL could not be loaded'
    server.use(
      http.get(`${REPO}/repo/v1/evaluation/:evalId/acl`, () =>
        HttpResponse.json({ reason }, { status: 500 }),
      ),
    )
    renderDialog()

    expect(await screen.findByText(reason)).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Save' }),
    ).not.toBeInTheDocument()
  })

  it('is read-only without permission to change it', async () => {
    registerHandlers(false)
    renderDialog()

    await screen.findByText(
      'You do not have sufficient privileges to modify the sharing settings.',
    )
    expect(
      screen.queryByRole('button', { name: REMOVE_BUTTON_LABEL }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Save' }),
    ).not.toBeInTheDocument()
  })
})
