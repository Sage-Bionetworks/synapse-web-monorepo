# Metadata Task Feature

Data curation task management for Synapse. Enables two user types to collaborate on data quality:

- **Data managers** — Create tasks and assign them to contributors
- **Data contributors** — Accept assignments and curate metadata

## Architecture Overview

**Core responsibility**: Display curation tasks for both roles. Data managers can assign/reassign tasks; data contributors can view assignments and open tasks for editing.

**Key abstraction**: A **grid session** is a spreadsheet-like editing context. When a contributor opens a task, a grid session is created for the task's source data. The same grid session is shared among all team members assigned to that task, enabling collaborative editing. Grid sessions are also reused across multiple tasks for the same data source to avoid duplicate API calls.

**Scope note**: This feature manages grid session _creation and lifecycle_ only. The actual grid session UI (where data editing happens) is implemented elsewhere and typically opens in SWC (Synapse Web Client).

## File Organization

- **`components/`** — UI components
  - `MetadataTasksPage` — Main page displaying the task table with "View only assigned to me" filter. Users with `canAddChild` permission on the project also see a **New Task** button that opens `CreateOrUpdateCurationTaskDialog` in create mode.
  - `MetadataTaskTableActionCell` — Task row actions. Data managers (`canEdit`) see an **Edit** button (opens `CreateOrUpdateCurationTaskDialog` in edit mode). All users see the **Open** (curator) button to launch the grid session.
  - `MetadataTasksTableAssigneeCell` — Shows current assignee; **editable by managers only** to reassign tasks
  - `CreateOrUpdateCurationTaskDialog` — Multi-step dialog for creating or editing curation tasks. In **create mode**: 3-step wizard — (1) choose task type (`FileBasedMetadataTaskProperties` or `RecordBasedMetadataTaskProperties`), (2) fill type-specific fields (entity IDs), (3) fill common mutable fields (task name, instructions, assignee, authorization mode, collaborators). In **edit mode**: opens directly at step 3 (common mutable fields only). Shows a warning when `suggestedAuthorizationMode` is changed in edit mode, since doing so clears the active linked grid session.
- **`hooks/`** — Data fetching and state management
  - `useMetadataTaskTable` — TanStack Table instance with columns and data fetching
  - `useGetOrCreateGridSessionForSource` — Gets or creates a grid session for a task's data source
  - `useGridSessionForCurationTask_legacy` — Used when a task has no `suggestedAuthorizationMode` set. Gets or creates a grid session owned by the calling user. Does not link the session to the task. Deprecated long-term (enables a data-loss scenario when multiple users create parallel sessions).
  - `useGridSessionForCurationTask` — Task-linked variant. Used by tasks that have `suggestedAuthorizationMode` set. Reads `suggestedAuthorizationMode` from `taskProperties` and uses it as the `authorizationMode` when creating a grid session. For `SESSION_OWNER` mode, sets `ownerPrincipalId` to the task's assignee. Throws if `suggestedAuthorizationMode` is absent.
  - `useMarkCurationTaskInProgress` — Advances a task's `TaskStatus` from `NOT_STARTED` to `IN_PROGRESS`. Re-reads the status before writing: `TaskStatus.etag` is shared with the `CurationTask` and is bumped when a grid session is linked to the task, so a caller's copy is routinely stale. No-op for any other state.
- **`utils/`** — Helper functions
  - `getGridSourceIdForTask` — Determines the entity ID to open for editing
  - `getLatestGridSessionForSource` — Finds the most recent grid session for a data source
  - `getCreateGridRequestForMetadataTask` — Builds the grid session creation payload
  - `taskHasAssignee` — Boolean check for assignment state
  - `constants.ts` — String constants for UI labels, tooltips, and error/warning messages

## Key Pattern: Grid Session Lifecycle

The path taken when a user clicks **Open** depends on whether the task has `suggestedAuthorizationMode` set in `taskProperties`:

- **`suggestedAuthorizationMode` is set** → `useGridSessionForCurationTask` (task-linked path). The mode is passed directly as `authorizationMode` on the `CreateGridRequest`. For `SESSION_OWNER` mode, `ownerPrincipalId` is set to the task's assignee, scoping the session to that user. For `SOURCE_BENEFACTOR` mode, no owner is set.
- **`suggestedAuthorizationMode` is absent** → `useGridSessionForCurationTask_legacy` (legacy path). Creates a session owned by the calling user; session is not linked to the task.

The action cell gates the **Open** button on READ access to the source entity, but various other permission scenarios may block the user from accessing a grid session, depending on the session's authorization mode.

Once the session is open, `useOpenCuratorButton` records that work has begun via `useMarkCurationTaskInProgress`. Unlike a Compute task — where the server drives `EXECUTING`/`COMPLETED` — nothing else advances a Curate task out of `NOT_STARTED`. This write is deliberately best-effort and runs _after_ the window opens: it must not delay the popup, hold the button in a pending state, or report a failure to open Curator.

## Executor-run tasks (Upload, External Execution)

A registered executor runs these tasks as the task's run-as user, so saving one records that user's consent for each executor it names.

- `create-task/UploadTaskForm` creates and edits an Upload Task. `useUploadTypeFields` owns its fields and the consent; `utils/buildUploadTaskPayload` holds its validity rules and payload. Saving makes the current user the run-as user, and any change to the consent text (an executor, its scopes, the next task) withdraws the consent.
- An executor's scopes are its OAuth client's exchange policy's `maxScopes`, which any signed-in user can read. The consent text names them, and can't be given while an executor's client has no policy, since Synapse neither records the consent nor invokes the executor until ACT sets one. The executor and policy lookups behind the consent text are never served from the cache, so the text names the executor's current scopes.
- A run of an Upload Task creates an External Execution task for its next task. `EditCurationTaskPage` shows such a task read-only, since saving it would record its run-as user's consent again without showing it.
- The Upload Data card and the `upload` route show only while the `CURATION_TASK_EXECUTORS` feature flag is on.
- A run, not the task's status, holds an executor task's state. `runs/` holds a task's run list, a run's detail and their routes (`getTaskRunRoutes`), mounted by a project's Metadata Tasks, the Curator Dashboard and the Data Access Management dashboard, and ACT's `TaskRunQueue` of every task's runs. The two lists build their tables with `taskRunTable`. `useGetCurationTaskRun` and the lists poll at `getTaskRunPollInterval`: often while a run is active, rarely once it has stopped changing, never once it is done. A list decides from its first page alone, except that ACT's queue always polls at least rarely, since runs move into a state on their own.
- A run's events are keyed under the run. The detail remounts its event timeline when the run's `modifiedOn` changes, since a run that leaves PENDING or RUNNING stops the timeline's own poll.

## Testing

Follow the standard synapse-react-client pattern:

- API calls mocked via MSW handlers in `src/mocks/msw/handlers/`
- Use `createWrapper()` from `src/testutils/TestingLibraryUtils.tsx` for test setup

## Related Code

- Synapse API: `ListCurationTaskRequest`, `TaskBundle` (from `@sage-bionetworks/synapse-client`)
- Grid session API: `CreateGridRequest`, `GridSession`
- Queries defined in `src/synapse-queries/curation/task/` (task list, grid session ops)
