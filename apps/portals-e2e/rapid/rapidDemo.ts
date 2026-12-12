import { BrowserContext, Page, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** Storybook, which the recording drives. */
export const STORYBOOK_ORIGIN = 'http://localhost:6060'
const SYNAPSE = 'http://localhost:8080/services-repository-develop-SNAPSHOT'
const LOCALSTACK = 'http://localhost:4566'

type DemoUser = { id: string; username: string; token: string }
type DemoExecutor = {
  executorId: string
  description: string
  endpointUrl?: string
  launch?: { launchUrl: string }
}

/** The part of rapid-infra's local state that the specs read. */
export type DemoState = {
  users: Record<'dm' | 'contributor' | 'act', DemoUser>
  executors: Record<'intake' | 'cirro', DemoExecutor>
  projectId: string
  folders: Record<'data' | 'submissions' | 'reports' | 'sts', string>
  sidecarSchemaId: string
  uploadTaskId: number
}

const LOGIN_COOKIE = 'org.sagebionetworks.security.user.login.token'
const EXPERIMENTAL_FEATURES_COOKIE = 'SynapseExperimentalFeatures'
// The executor screens, and the New Task button that opens the create-task flow
const FEATURE_FLAGS = [
  'CURATION_TASK_EXECUTORS',
  'CURATION_TASK_PAGE_SHOW_NEW_TASK_BUTTON',
]

function getStatePath() {
  const statePath = process.env.RAPID_DEMO_STATE
  if (!statePath) {
    throw new Error(
      "Set RAPID_DEMO_STATE to rapid-infra's .local/state.json, which its `python tools/local_stack.py up` writes",
    )
  }
  return statePath
}

/**
 * Reads the state that rapid-infra's `tools/local_stack.py up` writes for its `local` stack, from the
 * file `RAPID_DEMO_STATE` names. It holds the users' tokens: never log it.
 */
export function readDemoState(): DemoState {
  return JSON.parse(fs.readFileSync(getStatePath(), 'utf8')) as DemoState
}

/** GETs a path of the local Synapse as the user. */
export async function getFromSynapse<T>(
  user: DemoUser,
  synapsePath: string,
): Promise<T> {
  const response = await fetch(`${SYNAPSE}${synapsePath}`, {
    headers: { Authorization: `Bearer ${user.token}` },
  })
  if (!response.ok) {
    throw new Error(`GET ${synapsePath} answered ${response.status}`)
  }
  return (await response.json()) as T
}

type StsCredentials = {
  accessKeyId: string
  secretAccessKey: string
  sessionToken: string
}

/**
 * Writes a new batch with rapid-infra's `tools/make_fixtures.py` and uploads its files, but not its
 * sidecar, to the contributor's bucket with the STS folder's read-write credentials, as a
 * contributor does before submitting. Returns the batch's ID and its sidecar, for the contributor to
 * submit. Runs rapid-infra's tools with `RAPID_PYTHON` (`python3` when unset), in the rapid-infra
 * checkout that holds the state file, and uploads with the AWS CLI.
 */
export async function prepareBatch(state: DemoState) {
  // rapid-infra's `tools/contribute.py` uploads a batch and submits its sidecar in one step, and
  // here the contributor submits through the UI, so the files go up as its manual uploads do.
  const python = process.env.RAPID_PYTHON ?? 'python3'
  const rapidInfra = path.resolve(path.dirname(getStatePath()), '..')
  const bucket = JSON.parse(
    execFileSync(
      python,
      [
        '-c',
        'import json, yaml; print(json.dumps(yaml.safe_load(open("config/aws/local.yaml"))["BUCKETS"][0]))',
      ],
      { cwd: rapidInfra, encoding: 'utf8' },
    ),
  ) as { bucket_name: string; source_id: string; contributor_id: string }
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'rapid-demo-'))
  execFileSync(
    python,
    [
      'tools/make_fixtures.py',
      '--bucket',
      bucket.bucket_name,
      '--source-id',
      bucket.source_id,
      '--contributor-id',
      bucket.contributor_id,
      '--out',
      `${out}/fixtures`,
      '--batch-id',
      `ui-${Date.now()}`,
    ],
    { cwd: rapidInfra, stdio: 'ignore' },
  )
  const batchDir = `${out}/fixtures/good`
  const sidecarPath = path.join(batchDir, '_sidecar.json')
  const { url, batchId } = JSON.parse(fs.readFileSync(sidecarPath, 'utf8')) as {
    url: string
    batchId: string
  }

  const credentials = await getFromSynapse<StsCredentials>(
    state.users.contributor,
    `/repo/v1/entity/${state.folders.sts}/sts?permission=read_write`,
  )
  execFileSync(
    'aws',
    [
      's3',
      'cp',
      '--recursive',
      '--exclude',
      '_sidecar.json*',
      '--acl',
      'bucket-owner-full-control',
      '--no-overwrite',
      batchDir,
      url,
    ],
    {
      stdio: 'ignore',
      env: {
        ...process.env,
        AWS_ACCESS_KEY_ID: credentials.accessKeyId,
        AWS_SECRET_ACCESS_KEY: credentials.secretAccessKey,
        AWS_SESSION_TOKEN: credentials.sessionToken,
        AWS_REGION: 'us-east-1',
        AWS_ENDPOINT_URL: LOCALSTACK,
      },
    },
  )
  return { batchId, sidecarPath }
}

/**
 * Signs the context in as the user, the way the browser keeps a token outside synapse.org, and turns
 * on the feature flags of the executor screens.
 */
export async function signIn(context: BrowserContext, user: DemoUser) {
  await context.addCookies([
    { name: LOGIN_COOKIE, value: user.token, url: STORYBOOK_ORIGIN },
    {
      name: EXPERIMENTAL_FEATURES_COOKIE,
      value: FEATURE_FLAGS.join(','),
      url: STORYBOOK_ORIGIN,
    },
  ])
}

/** The URL of a story on the local Synapse, with the given story args. */
export function storyUrl(
  storyId: string,
  args: Record<string, string | number> = {},
) {
  const argsParam = Object.entries(args)
    .map(([key, value]) => `${key}:${value}`)
    .join(';')
  return `/iframe.html?id=${storyId}&viewMode=story&globals=stack:local${
    argsParam ? `&args=${argsParam}` : ''
  }`
}

/** Saves a full-page screenshot in the test's output directory. */
export async function capture(page: Page, name: string) {
  await page.screenshot({
    path: test.info().outputPath(`${name}.png`),
    fullPage: true,
    animations: 'disabled',
  })
}
