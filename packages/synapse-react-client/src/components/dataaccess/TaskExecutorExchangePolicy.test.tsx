import { createMockOAuthClientTokenExchangePolicy } from '@/mocks/curation/mockCurationTask'
import { getOAuthClientExchangePolicyHandlers } from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import { createIsEditingStore } from '@/utils/context/GlobalIsEditingContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  OAuthClientTokenExchangePolicy,
  OAuthScope,
} from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import escapeRegExp from 'lodash-es/escapeRegExp'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import {
  EXCHANGE_POLICY_LIFETIMES,
  LifetimeField,
  NEW_POLICY_LIFETIMES,
} from './exchangePolicyDraft'
import {
  ALLOW_EXECUTION_CONSENT_LABEL,
  ALLOW_REFRESH_LABEL,
  CREATE_EXCHANGE_POLICY_LABEL,
  DELETE_EXCHANGE_POLICY_LABEL,
  EXCHANGE_POLICY_CONFLICT_MESSAGE,
  getExchangePolicyTitle,
  MAX_SCOPES_LABEL,
  NO_EXCHANGE_POLICY_MESSAGE,
  RELOAD_EXCHANGE_POLICY_LABEL,
  TaskExecutorExchangePolicy,
  TaskExecutorExchangePolicyRoute,
} from './TaskExecutorExchangePolicy'
import {
  getTaskExecutorExchangePolicyPath,
  TASK_EXECUTOR_EXCHANGE_POLICY_ROUTE,
  TASK_EXECUTORS_PATH,
} from './TaskExecutorTable'

const POLICY_URL = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/auth/v1/oauth2/client/:id/exchangePolicy`
const policy = createMockOAuthClientTokenExchangePolicy()
const clientId = policy.clientId!
const onUpdate =
  vi.fn<(policy: OAuthClientTokenExchangePolicy, clientId: string) => void>()
const onDelete = vi.fn()

function renderPolicy(policies = [policy]) {
  server.use(
    ...getOAuthClientExchangePolicyHandlers({ policies, onUpdate, onDelete }),
  )
  const router = createMemoryRouter(
    [
      {
        path: `/${TASK_EXECUTOR_EXCHANGE_POLICY_ROUTE}`,
        element: <TaskExecutorExchangePolicyRoute />,
      },
      { path: TASK_EXECUTORS_PATH, element: <div>Executor list</div> },
    ],
    { initialEntries: [getTaskExecutorExchangePolicyPath(clientId)] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return userEvent.setup()
}

function getLifetimeField(field: LifetimeField) {
  return screen.getByRole('spinbutton', {
    name: new RegExp(
      `^${escapeRegExp(EXCHANGE_POLICY_LIFETIMES[field].label)}`,
    ),
  })
}

async function pickScopes(user: UserEvent, scopes: string[]) {
  await user.click(
    screen.getByRole('combobox', { name: new RegExp(`^${MAX_SCOPES_LABEL}`) }),
  )
  for (const scope of scopes) {
    await user.click(screen.getByRole('option', { name: scope }))
  }
  await user.keyboard('{Escape}')
}

async function openNewPolicy(user: UserEvent) {
  await screen.findByText(NO_EXCHANGE_POLICY_MESSAGE)
  await user.click(
    screen.getByRole('button', { name: CREATE_EXCHANGE_POLICY_LABEL }),
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('TaskExecutorExchangePolicy', () => {
  it("loads the OAuth client's policy", async () => {
    // call under test
    renderPolicy()

    await screen.findByRole('heading', {
      name: getExchangePolicyTitle(clientId),
    })
    expect(getLifetimeField('subjectTokenLifetimeSeconds')).toHaveValue(300)
    expect(getLifetimeField('accessTokenLifetimeSeconds')).toHaveValue(3600)
    expect(getLifetimeField('maxDelegationLifetimeSeconds')).toHaveValue(86400)
    expect(
      screen.getByRole('checkbox', { name: ALLOW_REFRESH_LABEL }),
    ).toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: ALLOW_EXECUTION_CONSENT_LABEL }),
    ).toBeChecked()
    for (const scope of policy.maxScopes!) {
      screen.getByText(scope)
    }
  })

  it('saves the edited policy with its etag, then returns to the executor list', async () => {
    const user = renderPolicy()
    const accessTokenLifetime = await waitFor(() =>
      getLifetimeField('accessTokenLifetimeSeconds'),
    )
    await user.clear(accessTokenLifetime)
    await user.type(accessTokenLifetime, '900')
    await user.click(
      screen.getByRole('checkbox', { name: ALLOW_REFRESH_LABEL }),
    )
    await pickScopes(user, [OAuthScope.modify])

    // call under test
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await screen.findByText('Executor list')
    expect(onUpdate).toHaveBeenCalledWith(
      {
        ...policy,
        maxScopes: [OAuthScope.view, OAuthScope.download],
        accessTokenLifetimeSeconds: 900,
        allowRefresh: false,
      },
      clientId,
    )
    expect(onUpdate.mock.lastCall![0].etag).toBe(policy.etag)
  })

  it.each<[string, LifetimeField, string, string]>([
    [
      'a subject token lifetime over an hour',
      'subjectTokenLifetimeSeconds',
      '3601',
      'Must be a whole number from 1 to 3600',
    ],
    [
      'an access token lifetime under a minute',
      'accessTokenLifetimeSeconds',
      '59',
      'Must be a whole number from 60 to 259200',
    ],
    [
      'a delegation shorter than an access token',
      'maxDelegationLifetimeSeconds',
      '3599',
      'Must be a whole number of at least 3600',
    ],
  ])('blocks saving %s', async (_, field, value, message) => {
    const user = renderPolicy()
    const input = await waitFor(() => getLifetimeField(field))

    // call under test
    await user.clear(input)
    await user.type(input, value)

    screen.getByText(message)
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()
  })

  it('blocks saving a policy with no scope', async () => {
    const user = renderPolicy()
    await screen.findByText(policy.maxScopes![0])

    // call under test
    await pickScopes(user, policy.maxScopes!)

    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()
  })

  it('says that someone changed the policy meanwhile, and reloads it', async () => {
    const changed = { ...policy, etag: 'changed-etag', allowRefresh: false }
    const user = renderPolicy()
    await user.click(
      await screen.findByRole('checkbox', {
        name: ALLOW_EXECUTION_CONSENT_LABEL,
      }),
    )
    server.use(
      http.put(POLICY_URL, () =>
        HttpResponse.json(
          { reason: 'The policy was changed since it was read.' },
          { status: 409 },
        ),
      ),
      http.get(POLICY_URL, () => HttpResponse.json(changed)),
    )
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await screen.findByText(EXCHANGE_POLICY_CONFLICT_MESSAGE)
    expect(screen.queryByText('Executor list')).not.toBeInTheDocument()

    // call under test
    await user.click(
      screen.getByRole('button', { name: RELOAD_EXCHANGE_POLICY_LABEL }),
    )

    await waitFor(() =>
      expect(
        screen.getByRole('checkbox', { name: ALLOW_REFRESH_LABEL }),
      ).not.toBeChecked(),
    )
    expect(
      screen.getByRole('checkbox', { name: ALLOW_EXECUTION_CONSENT_LABEL }),
    ).toBeChecked()
    expect(
      screen.queryByText(EXCHANGE_POLICY_CONFLICT_MESSAGE),
    ).not.toBeInTheDocument()
  })

  it('shows the reason the server refused the policy', async () => {
    const reason =
      "The policy's maxScopes may include only view, download and modify."
    const user = renderPolicy()
    server.use(
      http.put(POLICY_URL, () =>
        HttpResponse.json({ reason }, { status: 400 }),
      ),
    )
    await user.click(
      await screen.findByRole('checkbox', { name: ALLOW_REFRESH_LABEL }),
    )

    // call under test
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await screen.findByText(reason)
    expect(screen.queryByText('Executor list')).not.toBeInTheDocument()
  })

  it('says that a client with no policy takes part in nothing, and creates one with the scopes chosen', async () => {
    const user = renderPolicy([])
    await openNewPolicy(user)
    expect(
      screen.getByRole('checkbox', { name: ALLOW_EXECUTION_CONSENT_LABEL }),
    ).toBeChecked()
    expect(
      screen.getByRole('button', { name: CREATE_EXCHANGE_POLICY_LABEL }),
    ).toBeDisabled()
    await pickScopes(user, [OAuthScope.view])

    // call under test
    await user.click(
      screen.getByRole('button', { name: CREATE_EXCHANGE_POLICY_LABEL }),
    )

    await screen.findByText('Executor list')
    expect(onUpdate).toHaveBeenCalledWith(
      {
        clientId,
        maxScopes: [OAuthScope.view],
        ...NEW_POLICY_LIFETIMES,
        allowRefresh: false,
        allowExecutionConsent: true,
      },
      clientId,
    )
  })

  it('deletes the policy once the deletion is confirmed', async () => {
    const user = renderPolicy()
    await user.click(
      await screen.findByRole('button', { name: DELETE_EXCHANGE_POLICY_LABEL }),
    )
    const dialog = await screen.findByRole('dialog')

    // call under test
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await screen.findByText(NO_EXCHANGE_POLICY_MESSAGE)
    expect(onDelete).toHaveBeenCalledWith(clientId)
  })

  describe('unsaved changes', () => {
    function renderTrackingEdits(policies: OAuthClientTokenExchangePolicy[]) {
      server.use(...getOAuthClientExchangePolicyHandlers({ policies }))
      const isEditingStore = createIsEditingStore()
      const isEditingWhenSaved = vi.fn<(isEditing: boolean) => void>()
      const { wrapperFn } = createWrapperAndQueryClient(
        undefined,
        isEditingStore,
      )
      render(
        <TaskExecutorExchangePolicy
          clientId={clientId}
          onSaved={() => isEditingWhenSaved(isEditingStore.getSnapshot())}
          onCancel={vi.fn()}
        />,
        { wrapper: wrapperFn },
      )
      return { user: userEvent.setup(), isEditingStore, isEditingWhenSaved }
    }

    it('reports unsaved changes until they are saved', async () => {
      const { user, isEditingStore, isEditingWhenSaved } = renderTrackingEdits([
        policy,
      ])
      const refresh = await screen.findByRole('checkbox', {
        name: ALLOW_REFRESH_LABEL,
      })
      expect(isEditingStore.getSnapshot()).toBe(false)

      await user.click(refresh)
      expect(isEditingStore.getSnapshot()).toBe(true)

      // call under test
      await user.click(screen.getByRole('button', { name: 'Save Changes' }))

      await waitFor(() =>
        expect(isEditingWhenSaved).toHaveBeenCalledWith(false),
      )
    })

    it('reports a new policy as unsaved until it is created', async () => {
      const { user, isEditingStore, isEditingWhenSaved } = renderTrackingEdits(
        [],
      )
      await openNewPolicy(user)
      expect(isEditingStore.getSnapshot()).toBe(true)
      await pickScopes(user, [OAuthScope.view])

      // call under test
      await user.click(
        screen.getByRole('button', { name: CREATE_EXCHANGE_POLICY_LABEL }),
      )

      await waitFor(() =>
        expect(isEditingWhenSaved).toHaveBeenCalledWith(false),
      )
    })
  })
})
