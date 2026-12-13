/**
 * Paths of a task's runs and of submitting a batch to it, absolute from the root of the routes that
 * mount {@link getTaskRunRoutes} (a project's Metadata Tasks, the Curator Dashboard and the Data
 * Access Management dashboard).
 */
export const TASK_RUNS_ROUTE = 'runs/:taskId'
export const TASK_RUN_ROUTE = 'runs/:taskId/:runId'
export const SUBMIT_TO_TASK_ROUTE = 'submit/:taskId'

export function getTaskRunsPath(taskId: number) {
  return `/runs/${taskId}`
}

export function getTaskRunPath(taskId: number, runId: number) {
  return `/runs/${taskId}/${runId}`
}

export function getSubmitToTaskPath(taskId: number) {
  return `/submit/${taskId}`
}
