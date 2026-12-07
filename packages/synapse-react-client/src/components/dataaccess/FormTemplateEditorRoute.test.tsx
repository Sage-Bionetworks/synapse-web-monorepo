import { mockGenomicsTemplate } from '@/mocks/accessRequirement/mockFormTemplates'
import { FormTemplate } from '@sage-bionetworks/synapse-client'
import { server } from '@/mocks/msw/server'
import {
  createIsEditingStore,
  IsEditingStore,
} from '@/utils/context/GlobalIsEditingContext'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { GwtHostedRoutes, LOCATION_CHANGE_EVENT } from '@/swc/GwtRouter'
import { FormTemplateEditorRoute } from './FormTemplateEditorRoute'
import {
  FORM_TEMPLATE_ROUTE,
  FORM_TEMPLATES_PATH,
  FORM_TEMPLATES_ROUTE,
  getFormTemplatePath,
  NEW_FORM_TEMPLATE_PATH,
  NEW_FORM_TEMPLATE_ROUTE,
} from './FormTemplateTable'
import { getFormTemplateHandlers } from '@/mocks/msw/handlers/formTemplateHandlers'
import { getRegisteredSchemaHandlers } from '@/mocks/msw/handlers/schemaHandlers'
import { mockGenomicsSchema } from '@/mocks/accessRequirement/mockJsonSchemas'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const FORM_TEMPLATE_URL = `${REPO_ORIGIN}/repo/v1/accessRequirement/formTemplate/:id`
const BASE_PATH = '/DataAccessManagement:default'

function serveGenomicsTemplate() {
  server.use(
    ...getFormTemplateHandlers(REPO_ORIGIN),
    ...getRegisteredSchemaHandlers(REPO_ORIGIN, [mockGenomicsSchema]),
  )
}

/**
 * Stands in for SWC: a push is a GWT place change, and GWT's `mayStop` asks (window.confirm) before it while the
 * editing store reports changes.
 */
function installGwt(isEditingStore: IsEditingStore) {
  window.SWC = {
    navigate: (path, replace) => {
      if (
        !replace &&
        isEditingStore.getSnapshot() &&
        !window.confirm('Leave?')
      ) {
        return
      }
      if (replace) {
        window.history.replaceState(null, '', path)
      } else {
        window.history.pushState(null, '', path)
      }
      window.dispatchEvent(
        new CustomEvent(LOCATION_CHANGE_EVENT, { detail: { replace } }),
      )
    },
  }
}

/** The dashboard's form template routes, mounted where SWC shows them. */
function renderAt(path: string) {
  const isEditingStore = createIsEditingStore()
  installGwt(isEditingStore)
  window.history.replaceState(null, '', `${BASE_PATH}${path}`)
  const { unmount } = render(
    <GwtHostedRoutes
      basePath={BASE_PATH}
      routes={[
        { path: FORM_TEMPLATES_ROUTE, element: <div>Template list</div> },
        { path: NEW_FORM_TEMPLATE_ROUTE, element: <FormTemplateEditorRoute /> },
        { path: FORM_TEMPLATE_ROUTE, element: <FormTemplateEditorRoute /> },
      ]}
    />,
    { wrapper: createWrapper(undefined, isEditingStore) },
  )
  return { isEditingStore, unmount }
}

async function editName(user: UserEvent) {
  await user.type(
    await screen.findByRole('textbox', { name: 'Internal Name' }),
    'Unsaved name',
  )
}

describe('FormTemplateEditorRoute', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    delete window.SWC
  })

  it('opens an empty editor for /new', async () => {
    renderAt(NEW_FORM_TEMPLATE_PATH)
    await screen.findByText('Create Form Template')
  })

  it('loads the template for /:templateId', async () => {
    serveGenomicsTemplate()
    renderAt(getFormTemplatePath(mockGenomicsTemplate.id!))
    await screen.findByText('Edit Form Template')
  })

  it.each([
    ['a new template', NEW_FORM_TEMPLATE_PATH, 'Create Form Template'],
    [
      'an opened template',
      getFormTemplatePath(mockGenomicsTemplate.id!),
      'Edit Form Template',
    ],
  ])(
    'returns to the list on cancel without asking when %s was not edited',
    async (_template, path, heading) => {
      const user = userEvent.setup()
      serveGenomicsTemplate()
      const confirm = vi.spyOn(window, 'confirm')
      renderAt(path)
      await screen.findByText(heading)

      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      await screen.findByText('Template list')
      expect(confirm).not.toHaveBeenCalled()
      expect(window.location.pathname).toBe(
        `${BASE_PATH}${FORM_TEMPLATES_PATH}`,
      )
    },
  )

  it.each([
    ['Cancel', () => screen.getByRole('button', { name: 'Cancel' })],
    [
      'the Form Templates link',
      () => screen.getByRole('link', { name: 'Form Templates' }),
    ],
  ])(
    'asks before leaving with unsaved changes by %s, and stays when the user declines',
    async (_exit, getExit) => {
      const user = userEvent.setup()
      const { isEditingStore } = renderAt(NEW_FORM_TEMPLATE_PATH)
      await editName(user)

      const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
      await user.click(getExit())
      expect(confirm).toHaveBeenCalledTimes(1)
      expect(
        screen.getByRole('textbox', { name: 'Internal Name' }),
      ).toHaveValue('Unsaved name')

      confirm.mockReturnValueOnce(true)
      await user.click(getExit())
      await screen.findByText('Template list')
      expect(confirm).toHaveBeenCalledTimes(2)
      expect(isEditingStore.getSnapshot()).toBe(false)
    },
  )

  it('reports unsaved changes to the host, and none once they are reverted', async () => {
    const user = userEvent.setup()
    const { isEditingStore } = renderAt(NEW_FORM_TEMPLATE_PATH)
    await screen.findByText('Create Form Template')
    expect(isEditingStore.getSnapshot()).toBe(false)

    await editName(user)
    expect(isEditingStore.getSnapshot()).toBe(true)

    await user.clear(screen.getByRole('textbox', { name: 'Internal Name' }))
    expect(isEditingStore.getSnapshot()).toBe(false)
  })

  it('stops reporting unsaved changes once the host removes the editor', async () => {
    const user = userEvent.setup()
    const { isEditingStore, unmount } = renderAt(NEW_FORM_TEMPLATE_PATH)
    await editName(user)
    expect(isEditingStore.getSnapshot()).toBe(true)

    unmount()

    expect(isEditingStore.getSnapshot()).toBe(false)
  })

  it('returns to the list without asking after a successful save', async () => {
    const user = userEvent.setup()
    serveGenomicsTemplate()
    const confirm = vi.spyOn(window, 'confirm')
    const { isEditingStore } = renderAt(
      getFormTemplatePath(mockGenomicsTemplate.id!),
    )
    await editName(user)

    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await screen.findByText('Template list')
    expect(isEditingStore.getSnapshot()).toBe(false)
    expect(confirm).not.toHaveBeenCalled()
  })

  it('still asks before leaving after a save when the draft changed while it was saving', async () => {
    const user = userEvent.setup()
    serveGenomicsTemplate()
    const saveGate = Promise.withResolvers<void>()
    server.use(
      http.post(FORM_TEMPLATE_URL, async ({ request }) => {
        const body = (await request.json()) as FormTemplate
        await saveGate.promise
        return HttpResponse.json(body)
      }),
    )
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderAt(getFormTemplatePath(mockGenomicsTemplate.id!))
    await editName(user)

    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await screen.findByRole('button', { name: 'Saving…' })
    await user.type(
      screen.getByRole('textbox', { name: 'Internal Name' }),
      ' and more',
    )
    saveGate.resolve()

    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1))
    expect(screen.queryByText('Template list')).not.toBeInTheDocument()
  })

  it('keeps asking before leaving when a save fails', async () => {
    const user = userEvent.setup()
    serveGenomicsTemplate()
    const saveRequested = vi.fn()
    server.use(
      http.post(FORM_TEMPLATE_URL, () => {
        saveRequested()
        return HttpResponse.json({ reason: 'Server error' }, { status: 500 })
      }),
    )
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { isEditingStore } = renderAt(
      getFormTemplatePath(mockGenomicsTemplate.id!),
    )
    await editName(user)

    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(saveRequested).toHaveBeenCalled())
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled(),
    )

    expect(isEditingStore.getSnapshot()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Template list')).not.toBeInTheDocument()
  })

  it('shows an error when the template cannot be loaded', async () => {
    server.use(
      http.get(FORM_TEMPLATE_URL, () =>
        HttpResponse.json({ reason: 'not found' }, { status: 404 }),
      ),
    )
    renderAt(getFormTemplatePath('missing'))
    await screen.findByText(/Could not load the form template/)
  })
})
