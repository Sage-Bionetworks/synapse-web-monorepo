import { server } from '@/mocks/msw/server'
import { getActivityHandlers } from '@/mocks/msw/handlers/activityHandlers'
import { MOCK_FILE_ENTITY_ID } from '@/mocks/entity/mockFileEntity'
import { MOCK_TABLE_ENTITY_ID } from '@/mocks/entity/mockTableEntity'
import { mockActivity } from '@/mocks/provenance/mockActivity'
import type { EntityFinderModalProps } from '@/components/EntityFinder/EntityFinderModal'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { REPO } from '@/utils/APIConstants'
import { createIsEditingStore } from '@/utils/context/GlobalIsEditingContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { Activity, Reference } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ADD_URL_BUTTON_TEXT,
  EMPTY_URL_ERROR,
  MALFORMED_URL_ERROR,
  URL_LABEL,
  URL_NAME_LABEL,
} from './AddProvenanceUrlDialog'
import ProvenanceEditorDialog, {
  ACTIVITY_DESCRIPTION_LABEL,
  ACTIVITY_NAME_LABEL,
  PROVENANCE_EDITOR_TITLE,
  ProvenanceEditorDialogProps,
  SAVE_BUTTON_TEXT,
} from './ProvenanceEditorDialog'
import {
  ADD_SYNAPSE_REFERENCE_TEXT,
  ADD_URL_REFERENCE_TEXT,
  CURRENT_VERSION_TEXT,
  ENTITY_FINDER_COPY,
  ENTITY_FINDER_TITLE,
} from './ProvenanceReferenceList'

const fakeFinder = vi.hoisted(() => ({
  selection: [] as Reference[],
  props: undefined as EntityFinderModalProps | undefined,
}))

const FAKE_FINDER_CONFIRM = 'Confirm fake selection'

// The real finder browses Synapse; this one confirms `fakeFinder.selection`.
vi.mock(
  import('@/components/EntityFinder/EntityFinderModal'),
  async importOriginal => ({
    ...(await importOriginal()),
    EntityFinderModal: (props: EntityFinderModalProps) => {
      fakeFinder.props = props
      return props.show ? (
        <dialog open aria-label={props.title}>
          <button onClick={() => props.onConfirm(fakeFinder.selection)}>
            {FAKE_FINDER_CONFIRM}
          </button>
        </dialog>
      ) : null
    },
  }),
)

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function renderDialog(
  props: Partial<ProvenanceEditorDialogProps> = {},
  isEditingStore = createIsEditingStore(),
) {
  const onClose = vi.fn()
  const onEntityUpdated = vi.fn()
  const dialog = (overrides: Partial<ProvenanceEditorDialogProps>) => (
    <ProvenanceEditorDialog
      open
      entityId={MOCK_FILE_ENTITY_ID}
      onClose={onClose}
      onEntityUpdated={onEntityUpdated}
      {...props}
      {...overrides}
    />
  )
  const { rerender } = render(dialog({}), {
    wrapper: createWrapper(undefined, isEditingStore),
  })
  return {
    onClose,
    onEntityUpdated,
    user: userEvent.setup(),
    rerender: (overrides: Partial<ProvenanceEditorDialogProps>) =>
      rerender(dialog(overrides)),
  }
}

function getSection(heading: string) {
  return screen.getByRole('heading', { name: heading }).parentElement!
}

describe('ProvenanceEditorDialog', () => {
  let activitiesByEntityId: Map<string, Activity>

  beforeEach(() => {
    fakeFinder.selection = []
    fakeFinder.props = undefined
    activitiesByEntityId = new Map([[MOCK_FILE_ENTITY_ID, mockActivity]])
    server.use(...getActivityHandlers(REPO_ORIGIN, activitiesByEntityId))
  })

  it('shows the activity that generated the entity', async () => {
    renderDialog()
    const name = await screen.findByRole('textbox', {
      name: ACTIVITY_NAME_LABEL,
    })
    expect(
      screen.getByRole('dialog', { name: PROVENANCE_EDITOR_TITLE }),
    ).toBeVisible()
    expect(name).toHaveValue(mockActivity.name)
    expect(
      screen.getByRole('textbox', { name: ACTIVITY_DESCRIPTION_LABEL }),
    ).toHaveValue(mockActivity.description)

    const used = screen.getByRole('table', { name: 'Used references' })
    expect(
      within(used).getByRole('link', { name: MOCK_TABLE_ENTITY_ID }),
    ).toBeVisible()
    expect(within(used).getByText(CURRENT_VERSION_TEXT)).toBeVisible()

    const executed = screen.getByRole('table', { name: 'Executed references' })
    expect(within(executed).getByText('process.R')).toBeVisible()
  })

  it('shows the activity of a given version', async () => {
    const versionName = 'v3 activity'
    server.use(
      http.get(`${REPO_ORIGIN}${REPO}/entity/:id/version/3/generatedBy`, () =>
        HttpResponse.json({ ...mockActivity, name: versionName }),
      ),
    )
    renderDialog({ versionNumber: 3 })
    expect(
      await screen.findByRole('textbox', { name: ACTIVITY_NAME_LABEL }),
    ).toHaveValue(versionName)
  })

  it('shows the activity as it is now when reopened', async () => {
    const { rerender } = renderDialog()
    expect(
      await screen.findByRole('textbox', { name: ACTIVITY_NAME_LABEL }),
    ).toHaveValue(mockActivity.name)
    rerender({ open: false })
    activitiesByEntityId.set(MOCK_FILE_ENTITY_ID, {
      ...mockActivity,
      id: 'changed-activity',
      name: 'Changed activity',
    })

    rerender({ open: true })
    expect(
      await screen.findByRole('textbox', { name: ACTIVITY_NAME_LABEL }),
    ).toHaveValue('Changed activity')
  })

  it('links the activity it already created when the link is retried', async () => {
    activitiesByEntityId.clear()
    let createdCount = 0
    let failLink = true
    server.use(
      http.post(`${REPO_ORIGIN}${REPO}/activity`, () => {
        createdCount++
        return undefined
      }),
      http.put(`${REPO_ORIGIN}${REPO}/entity/:id/generatedBy`, () => {
        if (failLink) {
          failLink = false
          return HttpResponse.json({ reason: 'Conflict' }, { status: 409 })
        }
        return undefined
      }),
    )
    const { user, onEntityUpdated } = renderDialog()
    const name = await screen.findByRole('textbox', {
      name: ACTIVITY_NAME_LABEL,
    })
    await user.type(name, 'Analysis')
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))
    expect(await screen.findByText('Conflict')).toBeVisible()

    await user.type(name, ' 2')
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))
    await waitFor(() =>
      expect(onEntityUpdated).toHaveBeenCalledWith(MOCK_FILE_ENTITY_ID),
    )
    expect(createdCount).toBe(1)
    expect(activitiesByEntityId.get(MOCK_FILE_ENTITY_ID)).toMatchObject({
      name: 'Analysis 2',
    })
  })

  it('updates the activity with the edited name and references', async () => {
    fakeFinder.selection = [{ targetId: 'syn5', targetVersionNumber: 3 }]
    const isEditingStore = createIsEditingStore()
    const { user, onClose, onEntityUpdated } = renderDialog({}, isEditingStore)
    const name = await screen.findByRole('textbox', {
      name: ACTIVITY_NAME_LABEL,
    })
    await user.clear(name)
    await user.type(name, 'New name')
    expect(isEditingStore.getSnapshot()).toBe(true)

    await user.click(
      screen.getByRole('button', { name: `Remove ${MOCK_TABLE_ENTITY_ID}` }),
    )
    expect(
      screen.queryByRole('table', { name: 'Used references' }),
    ).not.toBeInTheDocument()

    await user.click(
      within(getSection('Used')).getByRole('button', {
        name: ADD_URL_REFERENCE_TEXT,
      }),
    )
    const urlDialog = screen.getByRole('dialog', { name: 'Add Provenance URL' })
    const addUrl = within(urlDialog).getByRole('button', {
      name: ADD_URL_BUTTON_TEXT,
    })
    await user.click(addUrl)
    expect(within(urlDialog).getByText(EMPTY_URL_ERROR)).toBeVisible()
    const urlField = within(urlDialog).getByRole('textbox', { name: URL_LABEL })
    await user.type(urlField, 'not a url')
    await user.click(addUrl)
    expect(within(urlDialog).getByText(MALFORMED_URL_ERROR)).toBeVisible()
    await user.clear(urlField)
    await user.type(urlField, 'https://example.org/data.csv')
    await user.type(
      within(urlDialog).getByRole('textbox', { name: URL_NAME_LABEL }),
      'Data',
    )
    await user.click(addUrl)
    await waitFor(() => expect(urlDialog).not.toBeInTheDocument())
    expect(
      within(screen.getByRole('table', { name: 'Used references' })).getByRole(
        'link',
        { name: 'https://example.org/data.csv' },
      ),
    ).toBeVisible()

    await user.click(
      within(getSection('Executed')).getByRole('button', {
        name: ADD_SYNAPSE_REFERENCE_TEXT,
      }),
    )
    expect(fakeFinder.props).toMatchObject({
      title: ENTITY_FINDER_TITLE,
      promptCopy: ENTITY_FINDER_COPY.executed.prompt,
      configuration: { selectMultiple: true },
    })
    await user.click(screen.getByRole('button', { name: FAKE_FINDER_CONFIRM }))
    expect(
      within(
        screen.getByRole('table', { name: 'Executed references' }),
      ).getByRole('link', { name: 'syn5' }),
    ).toBeVisible()

    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onEntityUpdated).toHaveBeenCalledWith(MOCK_FILE_ENTITY_ID)
    expect(isEditingStore.getSnapshot()).toBe(false)

    const saved = activitiesByEntityId.get(MOCK_FILE_ENTITY_ID)!
    expect(saved.id).toBe(mockActivity.id)
    expect(saved.name).toBe('New name')
    expect(saved.used).toEqual([
      {
        concreteType: 'org.sagebionetworks.repo.model.provenance.UsedURL',
        wasExecuted: false,
        name: 'Data',
        url: 'https://example.org/data.csv',
      },
      mockActivity.used![1],
      {
        concreteType: 'org.sagebionetworks.repo.model.provenance.UsedEntity',
        wasExecuted: true,
        reference: { targetId: 'syn5', targetVersionNumber: 3 },
      },
    ])
  })

  it('creates an activity and links it to an entity that has none', async () => {
    activitiesByEntityId.clear()
    const { user, onEntityUpdated } = renderDialog()
    const name = await screen.findByRole('textbox', {
      name: ACTIVITY_NAME_LABEL,
    })
    expect(name).toHaveValue('')
    await user.type(name, 'Analysis')
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

    await waitFor(() =>
      expect(onEntityUpdated).toHaveBeenCalledWith(MOCK_FILE_ENTITY_ID),
    )
    expect(activitiesByEntityId.get(MOCK_FILE_ENTITY_ID)).toMatchObject({
      name: 'Analysis',
      used: [],
    })
  })

  it('shows why the activity could not be saved', async () => {
    const reason = 'The activity could not be updated'
    server.use(
      http.put(`${REPO_ORIGIN}${REPO}/activity/:id`, () =>
        HttpResponse.json({ reason }, { status: 400 }),
      ),
    )
    const { user, onClose } = renderDialog()
    await screen.findByRole('textbox', { name: ACTIVITY_NAME_LABEL })
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

    expect(await screen.findByText(reason)).toBeVisible()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows why the activity could not be loaded', async () => {
    const reason = 'Something went wrong'
    server.use(
      http.get(`${REPO_ORIGIN}${REPO}/entity/:id/generatedBy`, () =>
        HttpResponse.json({ reason }, { status: 500 }),
      ),
    )
    renderDialog()
    expect(await screen.findByText(reason)).toBeVisible()
    expect(
      screen.queryByRole('button', { name: SAVE_BUTTON_TEXT }),
    ).not.toBeInTheDocument()
  })
})
