import CertificationRequirement from '@/components/AccessRequirementList/RequirementItem/CertificationRequirement'
import GridAgentChat from '@/components/DataGrid/components/GridAgentChat/GridAgentChat'
import useGridAgentSidebarOpen from '@/components/DataGrid/components/GridAgentSidebar/useGridAgentSidebarOpen'
import GridLoadingState from '@/components/DataGrid/components/GridLoadingState'
import SynapseGridLayout from '@/components/DataGrid/components/SynapseGridLayout'
import SynapseGridToolbar from '@/components/DataGrid/components/SynapseGridToolbar'
import { SEND_FILES_TO_CURIE_LABEL } from '@/components/DataGrid/components/UploadToGridButton/UploadToGridButton'
import useGetSchemaForGrid from '@/components/DataGrid/hooks/useGetSchemaForGrid'
import { useGridRows } from '@/components/DataGrid/hooks/useGridRows'
import { useNearCellLimitWarning } from '@/components/DataGrid/hooks/useNearCellLimitWarning'
import computeReplicaSelectionModel from '@/components/DataGrid/utils/computeReplicaSelectionModel'
import { getNamedColumnIndices } from '@/components/DataGrid/utils/getNamedColumnIndices'
import { getGridSize } from '@/components/DataGrid/utils/gridCellUsage'
import { GRID_SOURCE_POLL_INTERVAL_MS } from '@/components/DataGrid/utils/gridSourceStatus'
import { ErrorFallbackComponent } from '@/components/error/ErrorBanner'
import { SynapseChatHandle } from '@/components/SynapseChat/SynapseChat'
import { useGetCurrentUserBundle } from '@/synapse-queries'
import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import {
  useGetGridSession,
  useListGridReplicas,
} from '@/synapse-queries/grid/useGridSession'
import { useGetEntity } from '@/synapse-queries/index'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { useElementSize } from '@/utils/hooks/useElementSize'
import { getSchemaPropertiesInfo } from '@/utils/jsonschema/getSchemaPropertyInfo'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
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
import { useQueryClient } from '@tanstack/react-query'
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
import { ValidationAlert } from './components/ValidationAlert'
import { ValidationErrorSummary } from './components/ValidationErrorSummary'
import DataGrid from './DataGrid'
import { DataGridRow, GridModel, Operation } from './DataGridTypes'
import { useGridReplicaUsers } from './hooks/useGridReplicaUsers'
import { useGridUndoRedo } from './hooks/useGridUndoRedo'
import { useRemoteSelections } from './hooks/useRemoteSelections'
import { useValidationAlertToggle } from './hooks/useValidationAlertToggle'
import { StartGridSession, StartGridSessionHandle } from './StartGridSession'
import styles from './SynapseGrid.module.scss'
import { useDataGridWebSocket } from './useDataGridWebsocket'
import { applyModelChange, ModelChange } from './utils/applyModelChange'
import { removeNoOpOperations } from './utils/DataGridUtils'
import { mapOperationsToModelChanges } from './utils/mapOperationsToModelChanges'

// Stable reference for renders with no model snapshot, so column memos don't recompute
const EMPTY_COLUMN_NAMES: string[] = []
// Stable reference for views, which have no upsert key, so memos that use it don't recompute
const EMPTY_UPSERT_KEY: string[] = []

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
  const queryClient = useQueryClient()
  const { keyFactory } = useSynapseContext()
  const [sessionId, setSessionId] = useState<string | null>(null)
  // Read through the query cache rather than kept as joined, so that a synchronization, which
  // can move the session to a new source version and JSON schema, refreshes it. Polled because a
  // collaborator's synchronization moves the session too.
  const { data: session = null } = useGetGridSession(sessionId ?? '', {
    enabled: sessionId != null,
    refetchInterval: GRID_SOURCE_POLL_INTERVAL_MS,
    refetchOnWindowFocus: true,
  })
  const handleSessionChange = useCallback(
    (joinedSession: GridSession | null) => {
      if (joinedSession?.sessionId) {
        queryClient.setQueryData(
          keyFactory.getGridSessionKey(joinedSession.sessionId),
          joinedSession,
        )
      }
      setSessionId(joinedSession?.sessionId ?? null)
    },
    [queryClient, keyFactory],
  )
  const [replicaId, setReplicaId] = useState<number | null>(null)
  const isAgentSidebarEnabled = useGetFeatureFlag(
    FeatureFlagEnum.GRID_AGENT_SIDEBAR,
  )
  const {
    isOpen: isAgentSidebarOpen,
    openSidebar: openAgentSidebar,
    closeSidebar: closeAgentSidebar,
  } = useGridAgentSidebarOpen()
  const agentSidebarChatRef = useRef<SynapseChatHandle>(null)
  const sendFilesToCurie = useCallback(() => {
    openAgentSidebar()
    agentSidebarChatRef.current?.openAddFilesDialog({
      title: SEND_FILES_TO_CURIE_LABEL,
    })
  }, [openAgentSidebar])
  // The "Open Curie" dialog, used while the sidebar's feature flag is off
  const [chatOpen, setChatOpen] = useState(false)
  const openChat = useCallback(() => setChatOpen(true), [])
  const closeChat = useCallback(() => setChatOpen(false), [])
  const validationAlertToggle = useValidationAlertToggle()
  const [lastSelection, setLastSelection] = useState<SelectionWithId | null>(
    null,
  )

  const startGridSessionRef = useRef<StartGridSessionHandle | null>(null)
  const gridRef = useRef<DataSheetGridRef | null>(null)
  const [gridAreaElement, setGridAreaElement] = useState<HTMLDivElement | null>(
    null,
  )
  const { height: gridAreaHeight } = useElementSize(gridAreaElement)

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
    : EMPTY_UPSERT_KEY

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

  const rowValues = useGridRows(model, modelSnapshot, replicaUserMap)

  const gridSize = useMemo(
    () => getGridSize(rowValues.length, columnNames),
    [rowValues.length, columnNames],
  )
  useNearCellLimitWarning(gridSize, hasCompletedInitialLoad)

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
    undoPreview,
    redoPreview,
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

  const reorderColumns = useMemo(
    () => ({
      columnNames,
      columnOrder,
      jsonSchema,
      upsertKey,
      canRemoveColumns: isRecordSet,
      onReorder: handleReorderColumns,
    }),
    [
      columnNames,
      columnOrder,
      jsonSchema,
      upsertKey,
      isRecordSet,
      handleReorderColumns,
    ],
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
        ref={agentSidebarChatRef}
        variant="sidebar"
        agentRegistrationId={agentRegistrationId}
        open={isAgentSidebarOpen}
        onOpen={openAgentSidebar}
        onClose={closeAgentSidebar}
        gridSessionId={session.sessionId!}
        usersReplicaId={replicaId!}
        gridSize={gridSize}
        chatbotName="Curie"
      />
    )

  return (
    <SynapseGridLayout
      header={header}
      contentClassName={contentClassName}
      sidebar={agentSidebar}
    >
      <div className={styles.gridPage}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, xl: 8 }}>
            <StartGridSession
              ref={startGridSessionRef}
              onSessionChange={handleSessionChange}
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
                  {session?.gridJsonSchema$Id ||
                    'No schema attached to session'}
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
                    const connectedReplicas = replicas.filter(
                      r => r.isConnected,
                    )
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
        </Grid>

        {session && (
          <>
            {/* Grid Loading State */}
            {!hasCompletedInitialLoad && (
              <GridLoadingState
                hasReplicaId={replicaId != null}
                hasPresignedUrl={!!presignedUrl}
                isConnected={isConnected}
              />
            )}
            {/* Grid */}
            {hasCompletedInitialLoad && (
              <>
                {!validationAlertToggle.isHidden && (
                  <ValidationAlert
                    rowValues={rowValues}
                    columnNames={columnNames}
                    columnOrder={columnOrder}
                    onNavigateToCell={handleNavigateToCell}
                    isLoading={!hasCompletedInitialSync}
                    onHide={validationAlertToggle.hide}
                    hideLinkRef={validationAlertToggle.toggleLinkRef}
                  />
                )}
                <SynapseGridToolbar
                  gridSession={session}
                  gridSize={gridSize}
                  isSyncing={isSyncing}
                  startContent={
                    validationAlertToggle.isHidden && (
                      <ValidationErrorSummary
                        rowValues={rowValues}
                        onShow={validationAlertToggle.show}
                        showLinkRef={validationAlertToggle.toggleLinkRef}
                      />
                    )
                  }
                  canUndo={undoPreview !== null}
                  onUndo={handleUndo}
                  canRedo={redoPreview !== null}
                  onRedo={handleRedo}
                  reorderColumns={reorderColumns}
                  onOpenCurie={isAgentSidebarEnabled ? undefined : openChat}
                  canPromptSourceImport={hasCompletedInitialSync}
                  // Files for Curie go to the sidebar's composer, so they need the sidebar
                  onSendFilesToCurie={
                    isAgentSidebarEnabled ? sendFilesToCurie : undefined
                  }
                />
                {!isAgentSidebarEnabled && (
                  <GridAgentChat
                    agentRegistrationId={agentRegistrationId}
                    open={chatOpen}
                    onClose={closeChat}
                    gridSessionId={session.sessionId!}
                    usersReplicaId={replicaId!}
                    gridSize={gridSize}
                    chatbotName="Curie"
                  />
                )}
                <div ref={setGridAreaElement} className={styles.gridArea}>
                  <DataGrid
                    gridRef={gridRef}
                    height={gridAreaHeight}
                    rowValues={rowValues}
                    columnNames={columnNames}
                    columnOrder={columnOrder}
                    gridSize={gridSize}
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
                </div>
              </>
            )}
            {/* Debug Model Snapshot */}
            {showDebugInfo && (
              <div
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
              </div>
            )}
          </>
        )}
      </div>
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
