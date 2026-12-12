import { expect, Page, test } from '@playwright/test'
import {
  capture,
  getFromSynapse,
  prepareBatch,
  readDemoState,
  signIn,
  storyUrl,
} from './rapidDemo'

/**
 * The RAPID executor flow on a local Synapse, through the synapse.org UI: the ACT member reviews the
 * registered executors, the data manager creates an Upload Task, the contributor submits a batch,
 * and its run and the run of the task it chains to complete, and the data manager starts that
 * task's run again. Start rapid-infra's `local` stack first (`python tools/local_stack.py up`, which
 * registers the executors and writes the state file), so the real rapid-intake on LocalStack Lambda
 * runs each batch. It drives the screens' Storybook stories, so it checks the synapse-react-client
 * screens, not their mounting in SynapseWebClient.
 */
const state = readDemoState()
const stamp = Date.now()
const uploadTaskName = `RAPID upload ${stamp}`

test.describe.configure({ mode: 'serial' })

function field(page: Page, label: string) {
  return page.getByRole('textbox', { name: new RegExp(`^${label}`) })
}

function card(page: Page, taskName: string) {
  return page.locator('.MuiCard-root', { hasText: taskName })
}

let taskId: number
let batchId: string

test('a. the ACT member reviews the registered executors', async ({
  page,
  context,
}) => {
  await signIn(context, state.users.act)
  await page.goto(storyUrl('governance-reviewerdashboard--task-executors'))
  const { intake, cirro } = state.executors

  await expect(
    page.getByRole('link', { name: intake.executorId }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: cirro.executorId })).toBeVisible()
  await expect(page.getByText(intake.endpointUrl!)).toBeVisible()
  await expect(page.getByText(cirro.launch!.launchUrl)).toBeVisible()
  await capture(page, 'a-executors-registered')

  await page.getByRole('link', { name: intake.executorId }).click()
  await expect(field(page, 'Description')).toHaveValue(intake.description)
  await capture(page, 'a-intake-registration')
})

test('b. the data manager creates the Upload Task', async ({
  page,
  context,
}) => {
  // The task the local stack made for the project holds its source and storage location
  const { taskProperties } = await getFromSynapse<{
    taskProperties: { sourceId: string; dataStorageLocationId: number }
  }>(state.users.dm, `/repo/v1/curation/task/${state.uploadTaskId}`)
  await signIn(context, state.users.dm)
  await page.goto(
    storyUrl('synapse-entity-metadatatasktable--demo', {
      projectId: state.projectId,
    }),
  )
  const { intake, cirro } = state.executors

  await page.getByRole('button', { name: /New Task/ }).click()
  await expect(page.getByRole('button', { name: /Upload Data/ })).toBeVisible()
  await capture(page, 'b-task-category-picker')
  await page.getByRole('button', { name: /Upload Data/ }).click()

  await field(page, 'Task Name').fill(uploadTaskName)
  await field(page, 'Instructions').fill(
    'Upload a batch with STS credentials, then submit its sidecar.',
  )
  await page
    .locator('#create-task-assignee')
    .fill(state.users.contributor.username)
  await page
    .getByRole('option', { name: new RegExp(state.users.contributor.username) })
    .click()
  await field(page, 'Source ID').fill(taskProperties.sourceId)
  await field(page, 'Data Storage Location ID').fill(
    String(taskProperties.dataStorageLocationId),
  )
  await field(page, 'Data Folder').fill(state.folders.data)
  await field(page, 'Submissions Folder').fill(state.folders.submissions)
  await field(page, 'Report Folder').fill(state.folders.reports)
  await field(page, 'Sidecar Schema').fill(state.sidecarSchemaId)
  await field(page, 'Executor ID').fill(intake.executorId)
  await expect(
    page.getByText(intake.description, { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('checkbox', {
      name: 'Create a next task each time a run succeeds',
    })
    .check()
  await field(page, 'Next Task Name').fill('qc:${sourceId}:${batchId}')
  await field(page, 'Next Task Executor ID').fill(cirro.executorId)
  await expect(page.getByText(cirro.description, { exact: true })).toBeVisible()
  await page.getByRole('checkbox', { name: /^I consent to/ }).check()
  const createButton = page.getByRole('button', { name: 'Create', exact: true })
  await expect(createButton).toBeEnabled()
  await capture(page, 'b-upload-task-form')

  await createButton.click()
  const taskIdText = await page.getByText(/^Task ID: \d+$/).textContent()
  taskId = Number(/\d+/.exec(taskIdText!)![0])
  await capture(page, 'b-upload-task-created')
})

test('c, d. the contributor submits a batch and follows its run', async ({
  page,
  context,
}) => {
  const batch = await prepareBatch(state)
  batchId = batch.batchId
  await signIn(context, state.users.contributor)
  await page.goto(storyUrl('curator-dashboard--dashboard'))
  const runState = page.getByTestId('task-run-state')
  const runOutcome = page.getByTestId('task-run-outcome')

  await test.step('c. submit the sidecar of a batch whose files are uploaded', async () => {
    await expect(card(page, uploadTaskName)).toBeVisible()
    await capture(page, 'c-curator-dashboard')
    await card(page, uploadTaskName)
      .getByRole('button', { name: 'Submit a Batch' })
      .click()

    await page.locator('#filesToUpload').setInputFiles(batch.sidecarPath)
    await expect(page.getByText('_sidecar.json').first()).toBeVisible()
    await page.getByRole('checkbox', { name: /^I attest/ }).check()
    await capture(page, 'c-sidecar-attested')
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page.getByRole('heading', { name: /^Run \d+$/ })).toBeVisible()
  })

  await test.step('d. the run goes PENDING, RUNNING, COMPLETED SUCCEEDED', async () => {
    await expect(runState).toHaveText('Pending')
    await capture(page, 'd-run-pending')
    await expect(runState).toHaveText('Running', { timeout: 2 * 60 * 1000 })
    await capture(page, 'd-run-running')
    await expect(runState).toHaveText('Completed', { timeout: 5 * 60 * 1000 })
    await expect(runOutcome).toHaveText('Succeeded')
    await capture(page, 'd-run-succeeded')
  })
})

test('e. the data manager sees the chained qc task, its run completes, and starts it again', async ({
  page,
  context,
}) => {
  const { taskProperties } = await getFromSynapse<{
    taskProperties: { sourceId: string }
  }>(state.users.dm, `/repo/v1/curation/task/${taskId}`)
  const qcTaskName = `qc:${taskProperties.sourceId}:${batchId}`
  await signIn(context, state.users.dm)
  await page.goto(
    storyUrl('synapse-entity-metadatatasktable--demo', {
      projectId: state.projectId,
    }),
  )
  const runState = page.getByTestId('task-run-state')
  const runOutcome = page.getByTestId('task-run-outcome')

  await test.step('e. the chained qc task and its run history', async () => {
    await expect(card(page, qcTaskName)).toBeVisible({ timeout: 60 * 1000 })
    await expect(card(page, uploadTaskName)).toBeVisible()
    await capture(page, 'e-task-list-with-qc-task')

    await card(page, qcTaskName)
      .getByRole('button', { name: 'View Runs' })
      .click()
    // The header row and the run its input's run started
    await expect(page.getByRole('row')).toHaveCount(2)
    await capture(page, 'e-qc-run-history')
  })

  await test.step('e. the qc run completes SUCCEEDED', async () => {
    await page.getByRole('row').nth(1).getByRole('link').click()
    await expect(runState).toHaveText('Completed', { timeout: 5 * 60 * 1000 })
    await expect(runOutcome).toHaveText('Succeeded')
    await expect(
      page.getByRole('link', { name: `Task ${taskId}` }),
    ).toBeVisible()
    await capture(page, 'e-qc-run-succeeded')
  })

  await test.step('f. the data manager, its run-as user, starts the qc task again', async () => {
    await page.getByRole('button', { name: 'Back to Runs' }).click()
    await capture(page, 'f-qc-runs-before-start')
    await page.getByRole('button', { name: 'Start Run', exact: true }).click()
    await expect(page.getByText('Started manually')).toBeVisible()
    await expect(runState).toHaveText('Completed', { timeout: 5 * 60 * 1000 })
    await expect(runOutcome).toHaveText('Succeeded')
    await capture(page, 'f-qc-manual-run-succeeded')
  })
})
