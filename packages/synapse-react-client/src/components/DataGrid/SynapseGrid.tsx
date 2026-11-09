import CertificationRequirement from '@/components/AccessRequirementList/RequirementItem/CertificationRequirement'
import ExportCsvFromGridButton from '@/components/DataGrid/components/ExportCsvFromGridButton'
import GridAgentChat from '@/components/DataGrid/components/GridAgentChat/GridAgentChat'
import useGridAgentSidebarOpen from '@/components/DataGrid/components/GridAgentSidebar/useGridAgentSidebarOpen'
import GridLoadingState from '@/components/DataGrid/components/GridLoadingState'
import GridMenuButton from '@/components/DataGrid/components/GridMenuButton/GridMenuButton'
import ReorderColumnsButton from '@/components/DataGrid/components/ReorderColumnsButton'
import SynapseGridLayout from '@/components/DataGrid/components/SynapseGridLayout'
import UploadCsvToGridButton from '@/components/DataGrid/components/UploadCsvToGridButton'
import useGetSchemaForGrid from '@/components/DataGrid/hooks/useGetSchemaForGrid'
import SyncGridWithSourceButton from '@/components/DataGrid/SyncGridWithSourceButton'
import computeReplicaSelectionModel from '@/components/DataGrid/utils/computeReplicaSelectionModel'
import { getNamedColumnIndices } from '@/components/DataGrid/utils/getNamedColumnIndices'
import modelRowsToGrid, {
  createGridRowCache,
} from '@/components/DataGrid/utils/modelRowsToGrid'
import { ErrorFallbackComponent } from '@/components/error/ErrorBanner'
import { useGetCurrentUserBundle } from '@/synapse-queries'
import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { useListGridReplicas } from '@/synapse-queries/grid/useGridSession'
import { useGetEntity } from '@/synapse-queries/index'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { getSchemaPropertiesInfo } from '@/utils/jsonschema/getSchemaPropertyInfo'
import { useConstant } from '@/utils/hooks/useConstant'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import Grid from '@mui/material/Grid'
import {
  DataSheetGridRef,
  SelectionWithId,
} from '@sage-bionetworks/react-datasheet-grid'
import {
  CreateGridRequest,
  GridSession,
  instanceOfRecordSet,
} from '@sage-bionetworks/synapse-client'
import { ClickableJsonCrdt } from 'clickable-json'
import {
  ReactNode,
  Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ErrorBoundary, useErrorHandler } from 'react-error-boundary'
import { SynapseSpinner } from '../LoadingScreen/LoadingScreen'
import { ValidationAlert } from './components/ValidationAlert'
import { ValidationErrorSummary } from './components/ValidationErrorSummary'
import DataGrid from './DataGrid'
import { DataGridRow, GridModel, Operation } from './DataGridTypes'
import { useGridReplicaUsers } from './hooks/useGridReplicaUsers'
import { useGridUndoRedo } from './hooks/useGridUndoRedo'
import { useRemoteSelections } from './hooks/useRemoteSelections'
import { useValidationAlertToggle } from './hooks/useValidationAlertToggle'
import { StartGridSession, StartGridSessionHandle } from './StartGridSession'
import { useDataGridWebSocket } from './useDataGridWebsocket'
import { applyModelChange, ModelChange } from './utils/applyModelChange'
import { removeNoOpOperations } from './utils/DataGridUtils'
import {
  createChangeInfoCache,
  enrichRowsWithChangeInfo,
} from './utils/enrichRowsWithChangeInfo'
import { mapOperationsToModelChanges } from './utils/mapOperationsToModelChanges'
import CurieAvatarHead from '@/assets/mui_components/CurieAvatarHead'

// Stable reference for renders with no model snapshot, so column memos don't recompute
const EMPTY_COLUMN_NAMES: string[] = []

export type SynapseGridProps = {
  agentRegistrationId?: string
  showDebugInfo?: boolean
  /** Content shown above the grid, such as the page title. It stays on screen if the grid fails. */
  header?: ReactNode
  /** Class name for the container around the grid content, which excludes `header` */
  contentClassName?: string
  ref?: Ref<SynapseGridHandle>
}

export type SynapseGridHandle = {
  initializeGrid: (request: CreateGridRequest) => void
  loadExistingSession: (sessionId: string) => void
}

function SynapseGridInner({
  agentRegistrationId,
  showDebugInfo = false,
  header,
  contentClassName,
  ref,
}: SynapseGridProps) {
  const [session, setSession] = useState<GridSession | null>(null)
  const [replicaId, setReplicaId] = useState<number | null>(null)
  const isAgentSidebarEnabled = useGetFeatureFlag(
    FeatureFlagEnum.GRID_AGENT_SIDEBAR,
  )
  const {
    isOpen: isAgentSidebarOpen,
    openSidebar: openAgentSidebar,
    closeSidebar: closeAgentSidebar,
  } = useGridAgentSidebarOpen()
  // The "Open Curie" dialog, used while the sidebar's feature flag is off
  const [chatOpen, setChatOpen] = useState(false)
  const closeChat = useCallback(() => setChatOpen(false), [])
  const validationAlertToggle = useValidationAlertToggle()
  const [lastSelection, setLastSelection] = useState<SelectionWithId | null>(
    null,
  )

  const startGridSessionRef = useRef<StartGridSessionHandle | null>(null)
  const gridRef = useRef<DataSheetGridRef | null>(null)

  const { data: userBundle, isLoading } = useGetCurrentUserBundle()

  const { data: replicas = [], refetch: refetchReplicas } = useListGridReplicas(
    session?.sessionId,
  )

  const handleReplicaConnectionChange = useCallback(() => {
    void refetchReplicas()
  }, [refetchReplicas])

  // ── Attribution infrastructure ─────────────────────────────────────────
  const currentUserId =
    userBundle?.userId != null ? String(userBundle.userId) : undefined

  const replicaUserMap = useGridReplicaUsers(replicas, replicaId, currentUserId)

  useImperativeHandle(
    ref,
    () => ({
      initializeGrid: (request: CreateGridRequest) => {
        if (startGridSessionRef.current) {
          startGridSessionRef.current.handleStartSession(request)
        }
      },
      loadExistingSession: (sessionId: string) => {
        if (startGridSessionRef.current) {
          startGridSessionRef.current.handleLoadSession(sessionId)
        }
      },
    }),
    [],
  )

  // WebSocket state
  const {
    isConnected,
    websocketInstance,
    hasCompletedInitialSync,
    hasCompletedInitialLoad,
    isSyncing,
    model,
    modelSnapshot,
    connect,
    presignedUrl,
    websocketError,
  } = useDataGridWebSocket({
    onGridReady: handleReplicaConnectionChange,
    onReplicaConnected: handleReplicaConnectionChange,
    onReplicaDisconnected: handleReplicaConnectionChange,
  })

  useErrorHandler(websocketError)

  const websocketInstanceRef = useRef<typeof websocketInstance | null>(null)

  useEffect(() => {
    websocketInstanceRef.current = websocketInstance
  }, [websocketInstance])

  // Track last connection parameters to avoid redundant connections
  const lastConnectParamsRef = useRef<{
    replicaId: number
    sessionId: string
  } | null>(null)

  useEffect(() => {
    if (replicaId === null || replicaId === undefined || !session?.sessionId) {
      lastConnectParamsRef.current = null
      return
    }

    const nextParams = {
      replicaId,
      sessionId: session.sessionId,
    }

    const prevParams = lastConnectParamsRef.current

    if (
      prevParams &&
      prevParams.replicaId === nextParams.replicaId &&
      prevParams.sessionId === nextParams.sessionId
    ) {
      return
    }

    lastConnectParamsRef.current = nextParams
    connect(replicaId, session.sessionId)
  }, [replicaId, session?.sessionId, connect])

  // Reset grid state when model is reset (new session/replica)
  useEffect(() => {
    if (model === null) {
      // Clear any grid-specific state when starting a new session
      setLastSelection(null)
      // Clear active cell if grid exists
      if (gridRef.current) {
        gridRef.current.setActiveCell(null)
      }
    }
  }, [model])

  const jsonSchema = useGetSchemaForGrid(session)

  // Grid behaves differently for views vs recordSets
  // Note for future: can get modifiedOn to refresh grid when view changes
  const { data: entityData } = useGetEntity(
    session?.sourceEntityId,
    undefined,
    {
      enabled: !!session?.sourceEntityId,
    },
  )

  const entityIsView =
    entityData?.concreteType ===
    'org.sagebionetworks.repo.model.table.EntityView'

  const isRecordSet = !!entityData && instanceOfRecordSet(entityData)

  // If grid source entity is a recordSet, get its upsert key(s)
  // from the entity bundle
  const upsertKey = !entityIsView
    ? (entityData as { upsertKey?: string[] } | undefined)?.upsertKey
    : []

  // Process schema properties once
  const schemaPropertiesInfo = useMemo(() => {
    return getSchemaPropertiesInfo(jsonSchema ?? null)
  }, [jsonSchema])

  const connectionStatus = isConnected ? 'Connected' : 'Disconnected'

  const remoteSelections = useRemoteSelections(
    modelSnapshot,
    model,
    replicas,
    replicaId,
  )

  const columnNames = modelSnapshot?.columnNames ?? EMPTY_COLUMN_NAMES

  // Reconcile the two column fields once here rather than in each consumer: the hub can patch
  // `columnOrder` and `columnNames` separately, so a render can land on an order that references a
  // column whose name is not in the snapshot yet.
  const columnOrder = useMemo(
    () => getNamedColumnIndices(columnNames, modelSnapshot?.columnOrder ?? []),
    [columnNames, modelSnapshot?.columnOrder],
  )

  // Every model change, including a selection move, produces a new snapshot. The caches keep the row objects of rows the
  // change did not touch, so a change rebuilds only the rows it wrote to.
  const gridRowCache = useConstant(createGridRowCache)
  const changeInfoCache = useConstant(createChangeInfoCache)

  // Transform the model view rows and columns to DataSheetGrid format
  const rowValues = useMemo(
    () =>
      modelSnapshot ? modelRowsToGrid(model, modelSnapshot, gridRowCache) : [],
    [model, modelSnapshot, gridRowCache],
  )

  // Enrich rows with per-cell change attribution for CSS indicators and tooltips
  const enrichedRowValues = useMemo(
    () =>
      enrichRowsWithChangeInfo(
        rowValues,
        model,
        modelSnapshot,
        replicaUserMap,
        changeInfoCache,
      ),
    [rowValues, model, modelSnapshot, replicaUserMap, changeInfoCache],
  )

  const commit = useCallback(() => {
    if (!isConnected || !websocketInstanceRef.current) {
      return
    }

    websocketInstanceRef.current.sendPatch()
  }, [isConnected, websocketInstanceRef])

  useEffect(() => {
    if (isConnected) {
      commit()
    }
  }, [isConnected, commit])

  const applyAndCommitChanges = useCallback(
    (model: GridModel, modelChanges: ModelChange[]) => {
      // Apply each change to the model
      modelChanges.forEach(change => {
        applyModelChange(model, change, schemaPropertiesInfo)
      })

      commit()
    },
    [commit, schemaPropertiesInfo],
  )

  const applyModelChangeFromUndoRedo = useCallback(
    (change: ModelChange) => {
      if (!model) {
        console.error('Model is not initialized')
        return
      }

      if (change.type === 'DELETE' && gridRef.current) {
        // The user may have set a cell as active that we are removing with an 'undo'. In that case, clear the active state
        gridRef.current.setActiveCell(null)
      }

      applyAndCommitChanges(model, [change])
    },
    [model, applyAndCommitChanges],
  )

  const {
    undoUI,
    redoUI,
    handleUndo,
    handleRedo,
    addOperationsToUndoStack,
    clearRedoStack,
  } = useGridUndoRedo(applyModelChangeFromUndoRedo)

  const handleChange = useCallback(
    (newValue: DataGridRow[], operations: Operation[]) => {
      if (!model) {
        console.error('Model is not initialized')
        return
      }

      // Check that something changed before updating the model
      operations = removeNoOpOperations(newValue, rowValues, operations)

      if (operations.length > 0) {
        // Clear redo stack since new changes invalidate redo history
        clearRedoStack()

        // Track row creation, updates, and deletions to keep UI state and undo history in sync

        // Add all operations to the undo stack
        addOperationsToUndoStack(operations, rowValues, newValue)

        // Transform operations to model changes
        const modelChanges = mapOperationsToModelChanges(operations, newValue)

        applyAndCommitChanges(model, modelChanges)
      }
    },
    [
      model,
      rowValues,
      clearRedoStack,
      addOperationsToUndoStack,
      applyAndCommitChanges,
    ],
  )

  const handleSelectionChange = useCallback(
    (opts: { selection: SelectionWithId | null }) => {
      const { selection } = opts
      if (selection != null) {
        setLastSelection(selection)

        if (model != null && replicaId != null) {
          const replicaSelectionModel = computeReplicaSelectionModel(
            selection,
            model,
          )
          // insert it into the CRDT Model
          applyAndCommitChanges(model, [
            {
              type: 'SET_SELECTION',
              replicaId: replicaId.toString(),
              selection: replicaSelectionModel,
            },
          ])
        }
      }
    },
    [applyAndCommitChanges, model, replicaId],
  )

  const handleNavigateToCell = useCallback(
    (rowIndex: number, colIndex: number) => {
      gridRef.current?.setActiveCell({ col: colIndex, row: rowIndex })
    },
    [],
  )

  const handleReorderColumns = useCallback(
    (newColumnOrder: number[]) => {
      if (!model) return
      applyAndCommitChanges(model, [
        { type: 'REORDER_COLUMNS', newColumnOrder },
      ])
    },
    [model, applyAndCommitChanges],
  )

  if (!isLoading && !userBundle?.isCertified) {
    return (
      <SynapseGridLayout header={header} contentClassName={contentClassName}>
        <CertificationRequirement />
      </SynapseGridLayout>
    )
  }

  const agentSidebar = isAgentSidebarEnabled &&
    session &&
    hasCompletedInitialLoad && (
      <GridAgentChat
        variant="sidebar"
        agentRegistrationId={agentRegistrationId}
        open={isAgentSidebarOpen}
        onOpen={openAgentSidebar}
        onClose={closeAgentSidebar}
        gridSessionId={session.sessionId!}
        usersReplicaId={replicaId!}
        chatbotName="Curie"
      />
    )

  return (
    <SynapseGridLayout
      header={header}
      contentClassName={contentClassName}
      sidebar={agentSidebar}
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 8 }}>
          <StartGridSession
            ref={startGridSessionRef}
            onSessionChange={setSession}
            onReplicaChange={setReplicaId}
            show={showDebugInfo}
          />
        </Grid>
        {/* Debug Information */}
        <Grid size={{ xs: 12, xl: 4 }}>
          {showDebugInfo && (
            <div>
              <p>Session ID: {session?.sessionId || 'No session created'}</p>
              <p>Replica ID: {replicaId || 'No replica created'}</p>
              <p>
                Source Entity ID:{' '}
                {session?.sourceEntityId || 'No source entity'}
              </p>
              <p>
                JSON Schema $id:{' '}
                {session?.gridJsonSchema$Id || 'No schema attached to session'}
              </p>
              <p>
                Presigned URL:{' '}
                {presignedUrl
                  ? presignedUrl.substring(0, 30) +
                    (presignedUrl.length > 30
                      ? ' ... ' +
                        presignedUrl.substring(presignedUrl.length - 10)
                      : '')
                  : 'No URL generated'}
              </p>
              <p>
                WebSocket Status:{' '}
                <span style={{ color: isConnected ? 'green' : 'red' }}>
                  {connectionStatus}
                </span>
              </p>
              <p>
                {(() => {
                  const connectedReplicas = replicas.filter(r => r.isConnected)
                  return (
                    <>
                      Connected Replicas ({connectedReplicas.length} /{' '}
                      {replicas.length} total):{' '}
                      {connectedReplicas.length === 0
                        ? 'none'
                        : connectedReplicas.map((r, i) => (
                            <Tooltip
                              key={r.replicaId}
                              title={
                                <pre style={{ margin: 0, fontSize: '11px' }}>
                                  {JSON.stringify(r, null, 2)}
                                </pre>
                              }
                            >
                              <span
                                style={{
                                  cursor: 'pointer',
                                  textDecoration: 'underline dotted',
                                }}
                              >
                                {r.replicaId}
                                {i < connectedReplicas.length - 1 ? ', ' : ''}
                              </span>
                            </Tooltip>
                          ))}
                    </>
                  )
                })()}
              </p>
            </div>
          )}
        </Grid>

        {session && (
          <>
            {/* Grid Loading State */}
            {!hasCompletedInitialLoad && (
              <Grid size={12}>
                <GridLoadingState
                  hasReplicaId={replicaId != null}
                  hasPresignedUrl={!!presignedUrl}
                  isConnected={isConnected}
                />
              </Grid>
            )}
            {/* Grid */}
            {hasCompletedInitialLoad && (
              <>
                {!validationAlertToggle.isHidden && (
                  <Grid size={12}>
                    <ValidationAlert
                      rowValues={rowValues}
                      columnNames={columnNames}
                      columnOrder={columnOrder}
                      onNavigateToCell={handleNavigateToCell}
                      isLoading={!hasCompletedInitialSync}
                      onHide={validationAlertToggle.hide}
                      hideLinkRef={validationAlertToggle.toggleLinkRef}
                    />
                  </Grid>
                )}
                <Grid size={12}>
                  <Stack
                    direction={'row'}
                    spacing={1}
                    useFlexGap
                    // Wraps when the AI Assistant sidebar leaves too little width for every action
                    sx={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}
                  >
                    {/* Keep this sync indicator first in the stack, otherwise it will cause other buttons to shift */}
                    {isSyncing && (
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1,
                        }}
                      >
                        <SynapseSpinner size={16} margin="0" />
                        <Typography
                          variant="caption"
                          sx={{
                            color: 'text.secondary',
                          }}
                        >
                          Syncing…
                        </Typography>
                      </Box>
                    )}
                    <Stack direction="row" spacing={1} sx={{ mr: 'auto' }}>
                      <GridMenuButton
                        variant="outlined"
                        startIcon={<HelpOutlineOutlined />}
                        href="https://docs.synapse.org/synapse-docs/managing-metadata-with-curator"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Help and Instructions
                      </GridMenuButton>
                      {validationAlertToggle.isHidden && (
                        <ValidationErrorSummary
                          rowValues={rowValues}
                          onShow={validationAlertToggle.show}
                          showLinkRef={validationAlertToggle.toggleLinkRef}
                        />
                      )}
                    </Stack>
                    {undoUI}
                    {redoUI}
                    <ReorderColumnsButton
                      columnNames={columnNames}
                      columnOrder={columnOrder}
                      jsonSchema={jsonSchema}
                      upsertKey={upsertKey}
                      canRemoveColumns={isRecordSet}
                      onReorder={handleReorderColumns}
                    />
                    {!isAgentSidebarEnabled && (
                      <>
                        <GridMenuButton
                          variant={'outlined'}
                          onClick={() => setChatOpen(true)}
                          startIcon={<CurieAvatarHead />}
                        >
                          Open Curie
                        </GridMenuButton>
                        <GridAgentChat
                          agentRegistrationId={agentRegistrationId}
                          open={chatOpen}
                          onClose={closeChat}
                          gridSessionId={session.sessionId!}
                          usersReplicaId={replicaId!}
                          chatbotName="Curie"
                        />
                      </>
                    )}
                    {session.sourceEntityId && (
                      <UploadCsvToGridButton
                        sourceEntityId={session.sourceEntityId}
                        gridSessionId={session.sessionId!}
                      />
                    )}
                    {session.sessionId && (
                      <ExportCsvFromGridButton
                        gridSessionId={session.sessionId}
                        filename={
                          'grid-' + (session.sourceEntityId || 'export')
                        }
                      />
                    )}
                    {session.sourceEntityId && (
                      <SyncGridWithSourceButton gridSession={session} />
                    )}
                  </Stack>
                </Grid>
                <Grid size={12}>
                  <DataGrid
                    gridRef={gridRef}
                    rowValues={enrichedRowValues}
                    columnNames={columnNames}
                    columnOrder={columnOrder}
                    schemaPropertiesInfo={schemaPropertiesInfo}
                    entityIsView={entityIsView}
                    jsonSchema={jsonSchema}
                    lastSelection={lastSelection}
                    handleChange={handleChange}
                    handleSelectionChange={handleSelectionChange}
                    remoteSelections={remoteSelections}
                    upsertKey={upsertKey}
                    onUndo={handleUndo}
                    onRedo={handleRedo}
                  />
                </Grid>
              </>
            )}
            {/* Debug Model Snapshot */}
            {showDebugInfo && (
              <Grid
                size={12}
                style={{
                  margin: '10px 0',
                  maxHeight: '400px',
                  overflowY: 'auto',
                }}
              >
                <Accordion
                  disableGutters
                  square
                  variant="outlined"
                  slotProps={{ transition: { unmountOnExit: true } }}
                >
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography variant="headline1" component="h3">
                      Model
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    {model ? (
                      <ClickableJsonCrdt model={model} />
                    ) : (
                      'No model available'
                    )}
                  </AccordionDetails>
                </Accordion>
              </Grid>
            )}
          </>
        )}
      </Grid>
    </SynapseGridLayout>
  )
}

function SynapseGrid(props: SynapseGridProps) {
  const { header, contentClassName } = props
  return (
    // The fallback keeps the page header, so an error in the grid doesn't hide the page title.
    // Its "Try again" remounts the grid, which reloads the session.
    <ErrorBoundary
      // oxlint-disable-next-line react/no-unstable-nested-components -- fallbackRender is a function that ErrorBoundary calls, not a component it mounts, so a new function on each render does not remount the fallback
      fallbackRender={fallbackProps => (
        <SynapseGridLayout header={header} contentClassName={contentClassName}>
          <ErrorFallbackComponent {...fallbackProps} />
        </SynapseGridLayout>
      )}
    >
      <SynapseGridInner {...props} />
    </ErrorBoundary>
  )
}

export default SynapseGrid
