# DataGrid

A spreadsheet-style editor for Synapse curation data. Many people can edit the same grid at the same time. The shared data lives in a CRDT (a data structure that merges edits from many users without conflicts). Each client keeps its own copy of the CRDT and syncs it with the server over a websocket.

Entry point: `SynapseGrid`. It opens a grid session, connects the websocket, and renders the grid with `@sage-bionetworks/react-datasheet-grid` (called "DSG" below). This is the in-repo fork of react-datasheet-grid, so it can be changed in this repository.

## How data flows

1. The user edits a cell or row in DSG. DSG calls `onChange` with the new rows and a list of operations (create, update, delete).
2. `mapOperationsToModelChanges` turns these into `ModelChange` objects.
3. `applyModelChange` writes each change into the local CRDT model. The model notifies its subscribers, so the grid re-renders now, without waiting for the server.
4. `DataGridWebSocket.sendPatch` collects the pending CRDT edits into a patch and sends it to the server. Sending is throttled (250 ms).
5. When another user edits, the server sends a `new-patch` notification. `DataGridWebSocket` replies with `synchronize-clock`, receives the missing patches, and applies them to the local model. The model notifies its subscribers again.
6. On every model change, local or remote, `useCRDTModelView` takes a snapshot, `useGridRows` turns it into plain row objects, and React re-renders DSG.

The CRDT model is the source of truth. React state is a read-only view of it. Never edit `rowValues` directly; write a `ModelChange`.

## The CRDT model

The shape is defined by `gridSchema` in `DataGridTypes`:

- `columnNames`: a vector of column names. A column's index in this vector never changes.
- `columnOrder`: an array of indices into `columnNames`. It sets the display order. Reordering columns replaces the whole array. `columnNames` and row `data` are not touched.
- `rows`: an array of rows. Each row has `data` (one value per column, in `columnNames` order) and `metadata` (validation results, Synapse row id).
- `selection`: one entry per replica, holding that participant's selection. A selection stores the CRDT ids of `rows` and `columnOrder` elements, not row numbers. A row selection stays correct when rows are inserted or deleted around it. Reordering columns replaces every `columnOrder` element, so stored column selections no longer match.

Terms:

- **Replica**: one participant in a session, such as a browser tab or a service. It has a numeric id, which is also its CRDT session id.
- **Patch**: a batch of CRDT operations. Patches depend on earlier patches (for example, a row insert refers to objects created by an earlier patch).
- **Snapshot**: the plain JSON view of the whole model, from `model.api.getSnapshot()`.

## The websocket

`DataGridWebSocket` talks JSON-Rx (see `JsonRx` and its message classes). A "request complete" message with an id is answered by a "response complete" message with the same id.

- **One patch in flight.** The server must store patches in the order they were sent, but the gateway does not keep frames in order if several are in flight (see PLFM-10021). So the client sends one patch, waits for its acknowledgement, then sends the next. Unsent and unacknowledged patches wait in an ordered queue.
- **Acknowledgements and syncs are different.** A "response complete" whose id matches the patch in flight is an acknowledgement. Any other one ends a clock sync. Do not mix them up.
- **Large patches are split.** `splitPatch` cuts a patch into parts of at most 30 KB (the gateway limit is 32 KB). A single operation that is too large is sent alone. Each part is queued like any other patch.
- **Missing acknowledgement.** If none arrives within 15 seconds, the client drops the socket and reconnects.
- **Reconnect.** `useDataGridWebSocket` creates a new `DataGridWebSocket` for each connection. For the same session and replica, it passes the old model and the result of `getPendingPatches()` to the new one. Patches left over from any dropped connection are resent in order. Resending is safe because the server ignores patches it already stored.
- **Disconnect.** `disconnect()` sends what is queued, one patch at a time, and closes after the last acknowledgement. It must never send the whole queue at once.
- **Sync clocks hold next sequence numbers.** The server resends every patch whose id is at or after a replica's entry in the `synchronize-clock` clock, and its own replica clocks hold each replica's next sequence number. A json-joy peer holds the last one seen, so `toHubClock` sends each peer at its time plus one. Sending a peer's time as-is gets its last patch back on every sync when that patch is a single operation, such as a row delete, so the sync never completes.

Clock sync messages (`synchronize-clock`) do not need ordering and do not use the queue.

- **Sync replies.** The server answers `synchronize-clock` with inline `patches`, `patch-urls` (presigned URLs to patches larger than 30 KB, see PLFM-10035), a `snapshot` URL, or a "response complete" when the clocks match. A reply holds only one kind.
- **Patch URLs.** `downloadPatches` downloads every patch in a `patch-urls` reply, a few at a time, before any is applied. The patches are then applied in list order, because a patch can depend on an earlier one. Downloads still running when the connection ends are discarded. A refused (403) URL has usually expired, and a download that fails after every retry may work with a new URL. In both cases nothing is applied and the same clock is sent again for fresh URLs, at most `MAX_CONSECUTIVE_PATCH_URL_REFRESHES` times in a row. A missing, undecodable or mismatched patch, or one that fails to apply, stops syncing and reports an error that asks the user to reload.
- **One sync at a time.** A sync exchange runs from a `synchronize-clock` request until the "response complete". A `new-patch` during an exchange does not start another one: the clock sent after the current reply asks for it. If the exchange ends with "response complete" after such a `new-patch`, the client syncs once more, since the server may have answered before storing that patch. When a reply is answered with local patches instead of a clock, the clock is sent after they are acknowledged.

## Performance rules

Grids can have thousands of rows and dozens of columns. "Add N rows" with N of 1000+ and large pastes must stay fast. See SWC-8023.

1. **Do not call `getSnapshot()` or `view()` on the whole model inside a loop or a per-change function.** json-joy reuses a snapshot only until the next change. The first snapshot after any change visits every cell. A batch of N changes that each take a snapshot costs N times the size of the grid. Read only the node you need, for example `model.api.vec(['columnNames']).view()`, `model.api.arr(['rows']).length()`, or `model.api.vec(['rows', index, 'data'])`.
2. **Take at most one snapshot per user action.** If several functions need the same snapshot, pass it in as an argument.
3. **Do not serialize a growing value on every loop step.** `JSON.stringify` of a 30 KB chunk, repeated for each operation, is quadratic. Measure each item once and keep a running total (see `splitPatch`).
4. **Per-row work in render must be cheap.** `useGridRows` visits every row each time the model changes. It keeps one builder from `createGridRowsBuilder` per model, and the builder keeps a row's object, including the row's change info, until the row or the replicas change, so a change rebuilds only the rows it wrote to. Avoid deep comparisons and object spreads on the path that checks a row for changes.
   - Do not resolve rows by path (`rows/<index>`) in a loop over the rows. The lookup gets slower the further the row is from the start of the array, so the loop is quadratic in the row count. Walk the array once with `getRowNodes`.
   - Unchanged rows keep the same object in each snapshot, but the snapshot row alone is not a safe cache key. Writing a cell with its current value leaves the snapshot row unchanged while giving the cell a new CRDT id, which changes the cell's author and makes the row's validation pending. The builder also compares the cell ids.
5. **Remember that selection moves are model changes.** Moving the cursor writes `SET_SELECTION` into the model, and that triggers a snapshot and a pass over every row. Keep anything on the selection path small. `computeReplicaSelectionModel` and `replicaSelectionToGridSelection` call `getSnapshot()` only to read a few values. That is cheap while json-joy still has the snapshot cached, but reading `arr(...).length()` and `vec(['columnNames']).view()` directly stays cheap if they ever run after a change.
6. **Never do heavy work in a click handler.** The throttled send can run inside the handler if the main thread was busy past the throttle time, so expensive work in the send path blocks the click.
7. **Cells the user has not reached must be cheap.** Scrolling mounts a row or column of new cells at a time, so a cell that mounts an MUI editor (Autocomplete, a date picker) for every value makes scrolling slow. Columns with such an editor render through `LazyCellEditor`: a lightweight display until the pointer moves over the cell, rests on it, or the cell is activated, then the editor for as long as the cell stays mounted. Scrolling moves cells under the pointer without firing `pointermove`, and the rest delay is longer than a cell stays under the pointer during a scroll, so scrolling does not mount editors. A display must match its editor's resting look (see `GridCellDisplay.module.scss`) so the cell does not change when the editor replaces it.

When you change code on these paths, test with a large grid (several thousand rows, 20+ columns), not only a handful of rows. The `LargeGrid` story in `DataGrid.stories` has 1,000,000 cells of every column type. A regression test can spy on `getSnapshot` or `JSON.stringify` and check how often they run, which is more reliable than a timing test.

## Where things live

- `SynapseGrid`: the main component. Wires everything together.
- `DataGrid`: renders DSG: columns, row keys, row and cell styles, the context menu, the footer, and column resizing.
- `gridCellUsage`: the cell limit (`GRID_CELL_LIMIT`), above which a grid may become slow, and how much of it a grid uses. A grid's cells are its rows times every named column in the model, including removed columns, which keep their cells in every row. `SynapseGrid` works out the size once with `getGridSize` and passes it to everything that shows or checks it: the footer; `useNearCellLimitWarning`, which warns in a toast when a change takes the grid near the limit; the grid agent's chat; and the toolbar's Upload a CSV dialog.
- `gridUploadSizeWarning`: estimates, from their size, whether CSV and TSV files could take a grid past the cell limit, and the note and warning that say so. `GridAgentChat` turns them into `SynapseChat`'s `attachmentAdvice`, shown in the Add files dialog, which keeps `SynapseChat` free of grid code. `UploadCsvToGridDialog` lists the note and passes `getGridCsvImportSizeWarning` to `CsvPreviewDialog`, which shows it from the upload through the column preview. That estimate counts any file, since the import reads it as a table whatever its type, and once the preview knows the file's columns it counts each imported row at the grid's width.
- `DataGridTypes`: `gridSchema` and the shared types.
- `DataGridWebSocket`: the connection, patch queue, and sync logic.
- `useDataGridWebSocket`: React hook that owns the connection and reconnects.
- `useCRDTModelView`: subscribes to the model and returns snapshots.
- `useInitializeGridConnection`, `StartGridSession`: create or find the session and create this client's replica.
- `SyncGridWithSourceButton`, `useMergeGridWithSource`, `useMergeGridWithTable`: merge the grid with its source data.
- `utils/`: helpers. Most are pure: `applyModelChange`, `splitPatch`, selection conversion, column factories, paste parsing. `createGridRowsBuilder` returns a function that converts snapshots to grid rows and caches them between calls.
- `hooks/`: grid rows, undo and redo, remote selections, replica users, grid schema loading, CSV export, column resize.
- `columns/`: custom DSG column types (autocomplete, date-time, number), and `LazyCellEditor`, which defers mounting their editors.
- `components/`: toolbar buttons, dialogs, the loading state, the context menu, and `GridFooter`, the bar below the grid that shows the grid's size and adds rows. `SynapseGridToolbar` chooses the toolbar's actions, and `GridToolbar` lays them out. When the toolbar's own width (not the viewport's) is too narrow for one line, `GridToolbar` makes the help link icon-only and moves the secondary actions into an overflow menu. An action is a `GridToolbarAction`, so it can render as a button or a menu item; keep its state (dialogs, pending requests) outside its button, which unmounts when the toolbar collapses. Also `SynapseGridLayout`, which places the page header, the grid content, and a docked sidebar (see "Page height" below), and `GridAgentChat`, the chat with the grid agent. With the `GRID_AGENT_SIDEBAR` feature flag on, the chat docks in `GridAgentSidebar`; with it off, it opens in a dialog from the toolbar.

## Page height

The grid page fills the viewport, and the grid scrolls inside itself, so curators see as many rows as fit. The page itself doesn't scroll. In Synapse, the web client hides its page footer on the grid page for the same reason.

- `SynapseGridLayout` runs from its top to the bottom of the viewport (`useHeightToViewportBottom`). The header keeps its height, and the content is a flex column that gets the rest.
- In `SynapseGrid`, the validation alert and the toolbar keep their own heights, and the grid area takes what is left. `SynapseGrid` measures the grid area and passes its height to `DataGrid`. When the alert or the syncing indicator appears or disappears, the grid area resizes, and the grid follows.
- `DataGrid`'s `height` covers the whole grid. DSG's `height` sets only its scroll area, so `useGridScrollAreaHeight` subtracts what DSG renders below the scroll area (the footer).
- Nothing in the chain from the layout down to the grid area may take its height from its content. A container that sizes to its content can't shrink below the grid inside it, so the grid would stay at its old height after the viewport shrinks. Each level sets a zero flex basis and `min-height: 0`. The grid area has a minimum height instead, so a very short viewport scrolls the layout's main column rather than squashing the grid.

## Testing

- Build a test model with `createTestModel(nRows, nCols, sid)`, or create a `Model` from `gridSchema`. `createTestModel` leaves its build operations unflushed, so the first `sendPatch` sends them.
- To test the websocket, pass a fake socket through the `socket` option, as the `DataGridWebSocket` tests do.
- Use fake timers for the throttle and the acknowledgement timeout. The `patchThrottleMs` and `patchAckTimeoutMs` options shorten them.
- To check patch order, decode the sent patches and compare their clock times. Do not compare against the class's own queue.
