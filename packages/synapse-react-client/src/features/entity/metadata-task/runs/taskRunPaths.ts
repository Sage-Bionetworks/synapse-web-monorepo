/**
 * Paths of a task's runs, absolute from the root of the routes that mount {@link getTaskRunRoutes}
 * (a project's Metadata Tasks and the Curator Dashboard).
 */
export const TASK_RUNS_ROUTE = 'runs/:taskId'
export const TASK_RUN_ROUTE = 'runs/:taskId/:runId'

export function getTaskRunsPath(taskId: number) {
  return `/runs/${taskId}`
}

export function getTaskRunPath(taskId: number, runId: number) {
  return `/runs/${taskId}/${runId}`
}
