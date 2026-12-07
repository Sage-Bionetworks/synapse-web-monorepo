import { GridModel } from '@/components/DataGrid/DataGridTypes'
import JsonRx from '@/components/DataGrid/utils/json-rx/JsonRx'
import JsonRxMessage from '@/components/DataGrid/utils/json-rx/JsonRxMessage'
import JsonRxNotification from '@/components/DataGrid/utils/json-rx/JsonRxNotification'
import JsonRxRequestComplete from '@/components/DataGrid/utils/json-rx/JsonRxRequestComplete'
import JsonRxResponse from '@/components/DataGrid/utils/json-rx/JsonRxResponse'
import JsonRxResponseComplete from '@/components/DataGrid/utils/json-rx/JsonRxResponseComplete'
import MessageCounter from '@/components/DataGrid/utils/MessageCounter'
import { splitPatch } from '@/components/DataGrid/utils/splitPatch'
import { Model } from 'json-joy/lib/json-crdt'
import { Patch } from 'json-joy/lib/json-crdt-patch'
import {
  CompactCodecPatch,
  decode,
} from 'json-joy/lib/json-crdt-patch/codec/compact'
import noop from 'lodash-es/noop'
import throttle from 'lodash-es/throttle'
import { type DebouncedFunc } from 'lodash-es'
import {
  decodeServerSnapshot,
  HubClockEntry,
  toHubClock,
} from '@/components/DataGrid/utils/hubClock'
import { fetchWithExponentialTimeout } from '@sage-bionetworks/synapse-client'
import {
  downloadPatches,
  PatchDownloadFailedError,
  PatchUrlEntry,
  PatchUrlExpiredError,
} from '@/components/DataGrid/utils/downloadPatches'

enum SynapseGridWebSocketMessagePayloadType {
  PATCH = 'patch',
  SNAPSHOT = 'snapshot',
  PATCHES = 'patches',
  PATCH_URLS = 'patch-urls',
}

type SynapseGridWebSocketMessagePayload =
  | {
      type: SynapseGridWebSocketMessagePayloadType.PATCH
      body: CompactCodecPatch
    }
  | {
      type: SynapseGridWebSocketMessagePayloadType.PATCHES
      body: CompactCodecPatch[]
    }
  | {
      type: SynapseGridWebSocketMessagePayloadType.PATCH_URLS
      body: PatchUrlEntry[]
    }
  | { type: SynapseGridWebSocketMessagePayloadType.SNAPSHOT; body: string }

type DataGridWebSocketConstructorArgs = {
  replicaId: number
  url: string
  onGridReady?: () => void
  onStatusChange?: (isOpen: boolean, instance: DataGridWebSocket) => void
  onModelCreate?: (model: GridModel) => void
  onReplicaConnected?: () => void
  onReplicaDisconnected?: () => void
  onSyncStart?: () => void
  onSyncEnd?: () => void
  onError?: (error: unknown) => void
  maxPayloadSizeBytes?: number
  socket?: WebSocket
  model?: GridModel | null
  patchThrottleMs?: number
  /** Patches the previous connection never saw acknowledged, resent in order ahead of new ones */
  pendingPatches?: CompactCodecPatch[]
  patchAckTimeoutMs?: number
  /** Initial delay before retrying a failed patch download */
  patchDownloadRetryDelayMs?: number
}

// API Gateway WebSocket payload size limit is 32 KB per message
// There is some overhead we aren't computing in our utility, namely the size of the patch header and the communication protocol itself
// So add some buffer
const DEFAULT_MAX_PAYLOAD_SIZE_BYTES = 30 * 1024 // 30 KB
const DEFAULT_PATCH_THROTTLE_MS = 250
// A patch is acknowledged only after the server has stored it, so a missing acknowledgement means the connection is unusable
const DEFAULT_PATCH_ACK_TIMEOUT_MS = 15 * 1000
// Patch download URLs that keep being refused won't start working, so the client stops asking for new ones
const MAX_CONSECUTIVE_PATCH_URL_REFRESHES = 3
export const SYNC_STOPPED_ERROR_MESSAGE =
  'The grid stopped receiving changes from the server. Reload the page to continue.'

export class DataGridWebSocket {
  private readonly socket: WebSocket
  private model: GridModel | null = null
  private readonly messageCounter: MessageCounter
  private readonly replicaId: number
  private readonly maxPayloadSizeBytes: number
  private readonly throttledSendPatch: DebouncedFunc<() => void>
  // Oldest first. The server must receive patches in order, so only the head is ever on the wire
  // (identified by inFlightPatchRequestId); the rest wait for its acknowledgement.
  private readonly unacknowledgedPatches: CompactCodecPatch[]
  private inFlightPatchRequestId: number | null = null
  private readonly patchAckTimeoutMs: number
  private patchAckTimer: number | null = null
  // Set once disconnect() has been requested: the socket closes when the last patch is acknowledged
  private isClosing = false
  // A sync exchange runs from a synchronize-clock request until the server answers that the clocks match. Only
  // one runs at a time, so a 'new-patch' that arrives during one is remembered and handled when it ends.
  private isSyncExchangeOpen = false
  private hasNewPatchDuringSync = false
  // Set when a sync reply was answered with local patches instead of a clock, which is sent once they are stored
  private isClockConfirmationPending = false
  private hasStoppedSyncing = false
  private consecutivePatchUrlRefreshes = 0
  private readonly patchDownloadRetryDelayMs: number | undefined
  // Aborted when this connection ends, so downloads that finish later are discarded
  private readonly connectionController = new AbortController()

  private onModelCreate: (model: GridModel) => void
  private onGridReady: () => void
  private onStatusChange: (isOpen: boolean, _this: DataGridWebSocket) => void
  private onReplicaConnected: () => void
  private onReplicaDisconnected: () => void
  private onSyncStart: () => void
  private onSyncEnd: () => void
  private onError: (error: unknown) => void

  constructor(args: DataGridWebSocketConstructorArgs) {
    const {
      replicaId,
      url,
      onGridReady,
      onStatusChange,
      onModelCreate,
      onReplicaConnected,
      onReplicaDisconnected,
      onSyncStart,
      onSyncEnd,
      onError,
      maxPayloadSizeBytes,
      socket,
      model,
      patchThrottleMs,
      pendingPatches,
      patchAckTimeoutMs,
      patchDownloadRetryDelayMs,
    } = args
    this.messageCounter = new MessageCounter()
    this.replicaId = replicaId
    this.maxPayloadSizeBytes =
      maxPayloadSizeBytes ?? DEFAULT_MAX_PAYLOAD_SIZE_BYTES
    this.socket = socket ?? new WebSocket(url)
    this.unacknowledgedPatches = [...(pendingPatches ?? [])]
    this.patchAckTimeoutMs = patchAckTimeoutMs ?? DEFAULT_PATCH_ACK_TIMEOUT_MS
    this.patchDownloadRetryDelayMs = patchDownloadRetryDelayMs

    // Assign callbacks, falling back to no-ops
    this.onModelCreate = onModelCreate ?? noop
    this.onGridReady = onGridReady ?? noop
    this.onStatusChange = onStatusChange ?? noop
    this.onReplicaConnected = onReplicaConnected ?? noop
    this.onReplicaDisconnected = onReplicaDisconnected ?? noop
    this.onSyncStart = onSyncStart ?? noop
    this.onSyncEnd = onSyncEnd ?? noop
    this.onError = onError ?? noop

    // Restore existing model if provided
    if (model) {
      this.model = model
    }

    this.attachSocketHandlers()

    this.throttledSendPatch = throttle(
      () => this.sendPatchImmediate(),
      patchThrottleMs ?? DEFAULT_PATCH_THROTTLE_MS,
      { leading: false, trailing: true },
    )
  }

  private attachSocketHandlers() {
    this.socket.onopen = () => {
      console.debug('Connected to the WebSocket server')
      this.onStatusChange(true, this)
    }

    this.socket.onmessage = (event: MessageEvent) => {
      if (typeof event.data === 'string') {
        // Returned so tests can wait for replies that are handled asynchronously; browsers ignore it
        return this.handleMessage(event.data)
      }
      console.error('Received non-string message data:', event.data)
      return undefined
    }

    this.socket.onclose = () => {
      console.debug('Disconnected from the WebSocket server')
      this.connectionController.abort()
      this.stopWaitingForPatchAck()
      // Edits not yet flushed stay in the model for the replacement connection to send
      this.throttledSendPatch.cancel()
      this.onStatusChange(false, this)
    }

    this.socket.onerror = (error: Event) => {
      console.error('WebSocket error:', error)
    }
  }

  /**
   * Closes the connection once every unacknowledged patch has been acknowledged, so edits made
   * just before leaving are not lost. The owner has moved on, so no further callbacks fire.
   */
  public disconnect() {
    if (this.socket.readyState !== WebSocket.OPEN) {
      // Edits that were never flushed stay in the model for the next connection to send
      this.throttledSendPatch.cancel()
      console.warn('WebSocket is not open. No action taken.')
      return
    }

    this.throttledSendPatch.flush()
    this.throttledSendPatch.cancel()
    this.isClosing = true
    this.connectionController.abort()
    this.onModelCreate = noop
    this.onGridReady = noop
    this.onStatusChange = noop
    this.onReplicaConnected = noop
    this.onReplicaDisconnected = noop
    this.onSyncStart = noop
    this.onSyncEnd = noop
    this.onError = noop
    if (this.unacknowledgedPatches.length === 0) {
      this.closeSocket()
    }
  }

  private closeSocket() {
    this.socket.close()
    console.debug('WebSocket connection closed')
  }

  /**
   * @returns the patches the server has not acknowledged, oldest first. A replacement connection
   * created with these as `pendingPatches` resends them in order.
   */
  public getPendingPatches(): CompactCodecPatch[] {
    return [...this.unacknowledgedPatches]
  }

  /**
   * Flushes the local model clock and sends the resulting patch (or a clock-sync
   * message) to the server so that both sides converge.
   */
  private sendClockSync() {
    if (!this.model) {
      console.error('Model is not initialized. Cannot sync model.')
      return
    }

    const patchesWereSent = this.sendPatchImmediate()
    if (patchesWereSent) {
      this.isClockConfirmationPending = true
    } else {
      // We've flushed all of our changes, so now we can receive changes from the server
      this.sendCurrentClock()
    }
  }

  private handleMessage(rawMessage: string): Promise<void> | undefined {
    const message = JsonRx.fromJson(JSON.parse(rawMessage))
    if (this.isClosing && !(message instanceof JsonRxResponseComplete)) {
      return
    }
    if (message instanceof JsonRxResponse) {
      return this.handleResponse(
        message as JsonRxResponse<SynapseGridWebSocketMessagePayload>,
      )
    } else if (message instanceof JsonRxResponseComplete) {
      this.handleResponseComplete(message)
    } else if (message instanceof JsonRxNotification) {
      this.handleNotification(message)
    } else {
      console.warn('Unexpected WebSocket message format:', message)
    }
    return undefined
  }

  private handleResponse(
    message: JsonRxResponse<SynapseGridWebSocketMessagePayload>,
  ): Promise<void> | undefined {
    if (this.hasStoppedSyncing) {
      return
    }
    const payload = message.getPayload()

    switch (payload.type) {
      case SynapseGridWebSocketMessagePayloadType.PATCH:
        this.handlePatchPayload([payload.body])
        break

      case SynapseGridWebSocketMessagePayloadType.PATCHES:
        this.handlePatchPayload(payload.body)
        break

      case SynapseGridWebSocketMessagePayloadType.PATCH_URLS:
        return this.handlePatchUrlsPayload(payload.body)

      case SynapseGridWebSocketMessagePayloadType.SNAPSHOT:
        return this.handleSnapshotPayload(payload.body)

      default:
        console.warn('Unknown payload type:', payload)
        break
    }
    return undefined
  }

  private handlePatchPayload(encodedPatch: CompactCodecPatch[]) {
    try {
      this.applyServerPatches(encodedPatch.map(patch => decode(patch)))
      this.sendClockSync()
    } catch (err) {
      console.error('Failed to apply patches or send clock:', err)
      this.endSyncExchange()
    }
  }

  /**
   * Applies the patches in order. When the model already exists, patches applied before one that throws stay
   * applied.
   */
  private applyServerPatches(patches: Patch[]) {
    if (!this.model) {
      // Not Model.fromPatches, which writes as the first patch's replica: switching to this replica afterwards
      // records that one at the newest time in the patches, past its own operations
      const model = Model.create(
        undefined,
        this.replicaId,
      ) as unknown as GridModel
      model.applyBatch(patches)
      this.model = model
      this.onModelCreate(this.model)
    } else {
      this.model.applyBatch(patches)
    }
  }

  private async handlePatchUrlsPayload(entries: PatchUrlEntry[]) {
    const signal = this.connectionController.signal
    let patches: Patch[]
    try {
      // Every patch is downloaded before any is applied: the list is in the server's order, and a patch can
      // depend on an earlier one
      patches = await downloadPatches(entries, {
        signal,
        retryDelayMs: this.patchDownloadRetryDelayMs,
      })
    } catch (err) {
      if (signal.aborted) {
        return
      }
      const canRetryWithFreshUrls =
        err instanceof PatchUrlExpiredError ||
        err instanceof PatchDownloadFailedError
      if (
        canRetryWithFreshUrls &&
        this.consecutivePatchUrlRefreshes < MAX_CONSECUTIVE_PATCH_URL_REFRESHES
      ) {
        console.warn('Patch downloads failed. Requesting new URLs.', err)
        this.consecutivePatchUrlRefreshes += 1
        // The clock is unchanged, so the server replies with fresh URLs for the same patches
        this.sendCurrentClock()
        return
      }
      this.stopSyncing(err)
      return
    }
    if (signal.aborted) {
      return
    }
    this.consecutivePatchUrlRefreshes = 0

    try {
      this.applyServerPatches(patches)
    } catch (err) {
      this.stopSyncing(err)
      return
    }
    this.sendClockSync()
  }

  /**
   * Stops applying changes from the server, and reports an error that asks the user to reload.
   */
  private stopSyncing(cause: unknown) {
    console.error('Stopped syncing with the server:', cause)
    this.hasStoppedSyncing = true
    this.onError(new Error(SYNC_STOPPED_ERROR_MESSAGE, { cause }))
  }

  private async handleSnapshotPayload(snapshotUrl: string) {
    console.debug('Received snapshot URL from server:', snapshotUrl)
    try {
      const decodedModel = await this.fetchAndDecodeSnapshot(snapshotUrl)
      this.model = decodedModel
      this.onModelCreate(this.model)
      this.sendClockSync()
    } catch (err) {
      console.error('Failed to fetch or decode snapshot', err)
      this.endSyncExchange()
    }
  }

  private endSyncExchange() {
    this.isSyncExchangeOpen = false
    if (this.hasNewPatchDuringSync && this.model) {
      // The server may have answered before storing the patch it notified about
      this.sendCurrentClock()
    }
  }

  private handleResponseComplete(message: JsonRxResponseComplete) {
    if (message.getSubscriptionId() === this.inFlightPatchRequestId) {
      this.handlePatchAcknowledged()
      return
    }
    this.onGridReady()
    this.onSyncEnd()
    console.debug(
      'Clocks synchronized with server. Incrementing sequence number.',
    )
    this.endSyncExchange()
  }

  private handlePatchAcknowledged() {
    this.unacknowledgedPatches.shift()
    this.stopWaitingForPatchAck()
    if (this.unacknowledgedPatches.length > 0) {
      this.sendNextPatch()
    } else if (this.isClosing) {
      this.closeSocket()
    } else if (this.isClockConfirmationPending && this.model) {
      // The sync was answered with local patches instead of a clock. Now that they are stored,
      // confirm the clock so the server can complete the exchange.
      this.sendCurrentClock()
    }
  }

  private handleNotification(message: JsonRxNotification) {
    const methodName = message.getMethodName()
    console.debug('Notification received from server:', methodName)

    switch (methodName) {
      case 'ping':
        console.debug('Received ping from server')
        break

      case 'connected':
        console.debug('Server ready to receive patches')
        this.sendCurrentClock()
        // Resend patches an earlier connection never saw acknowledged
        this.sendNextPatch()
        break

      case 'error':
        console.warn('Error from server:', message.getPayload())
        this.onError(message.getPayload())
        break

      case 'new-patch':
        if (!this.model) {
          console.warn(
            "Model is not initialized. Cannot handle 'new-patch' message.",
          )
          break
        }
        if (this.hasStoppedSyncing) {
          break
        }
        if (this.isSyncExchangeOpen) {
          // The clock sent after the current reply is applied asks for this patch too
          this.hasNewPatchDuringSync = true
          break
        }
        console.debug('New patch received, syncing data')
        this.sendCurrentClock()
        break

      case 'replica-connected':
        console.debug('A replica connected to the grid session')
        this.onReplicaConnected()
        break

      case 'replica-disconnected':
        console.debug('A replica disconnected from the grid session')
        this.onReplicaDisconnected()
        break

      default:
        console.warn('Unknown notification method:', methodName)
        break
    }
  }

  private sendMessage(message: JsonRxMessage) {
    if (this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message.getJson()))
    } else {
      console.error(
        'WebSocket is not open. Unable to send message. Current state:',
        this.socket.readyState,
      )
    }
  }

  public sendPatch() {
    this.throttledSendPatch()
  }

  /**
   * @returns true if the model had local changes, which are now queued to be sent
   */
  private sendPatchImmediate(): boolean {
    if (!this.model) {
      console.warn('Model is not initialized. Cannot send patch.')
      return false
    }

    const patch = this.model.api.flush()
    const hasOperationsToDispatch = patch.ops.length > 0

    if (hasOperationsToDispatch) {
      // Split the patch if it exceeds the maximum size we can send in a single frame
      this.unacknowledgedPatches.push(
        ...splitPatch(patch, this.maxPayloadSizeBytes),
      )
      this.sendNextPatch()
    }

    return hasOperationsToDispatch
  }

  private sendNextPatch() {
    const nextPatch = this.unacknowledgedPatches[0]
    if (
      nextPatch === undefined ||
      this.inFlightPatchRequestId !== null ||
      this.socket.readyState !== WebSocket.OPEN
    ) {
      return
    }
    console.debug('Sending patch to server:', nextPatch)
    const requestId = this.messageCounter.getNext()
    this.inFlightPatchRequestId = requestId
    this.patchAckTimer = window.setTimeout(
      () => this.handlePatchAckTimeout(),
      this.patchAckTimeoutMs,
    )
    this.sendMessage(new JsonRxRequestComplete(requestId, 'patch', nextPatch))
  }

  private stopWaitingForPatchAck() {
    if (this.patchAckTimer !== null) {
      window.clearTimeout(this.patchAckTimer)
      this.patchAckTimer = null
    }
    this.inFlightPatchRequestId = null
  }

  /**
   * Resending on the same connection could reorder patches, so the connection is dropped and
   * the owner reconnects with getPendingPatches(). The server ignores patches it already stored.
   */
  private handlePatchAckTimeout() {
    console.warn(
      'Timed out waiting for a patch acknowledgement. Dropping the connection so unacknowledged patches are resent.',
    )
    // Detach handlers so late events from the abandoned socket can't interleave with its replacement
    this.socket.onopen = null
    this.socket.onmessage = null
    this.socket.onclose = null
    this.socket.onerror = null
    this.connectionController.abort()
    this.throttledSendPatch.cancel()
    this.stopWaitingForPatchAck()
    this.socket.close()
    this.onStatusChange(false, this)
  }

  /** Without a model the clock is empty, which asks the server for a snapshot */
  private sendCurrentClock() {
    this.sendSyncMessage(this.model ? toHubClock(this.model.clock) : [])
  }

  private sendSyncMessage(clock: HubClockEntry[]) {
    const message = new JsonRxRequestComplete(
      this.messageCounter.getNext(),
      'synchronize-clock',
      clock,
    )
    this.isSyncExchangeOpen = true
    this.hasNewPatchDuringSync = false
    this.isClockConfirmationPending = false
    this.onSyncStart()
    this.sendMessage(message)
  }

  private async fetchAndDecodeSnapshot(
    snapshotUrl: string,
  ): Promise<GridModel> {
    const response = await fetchWithExponentialTimeout(snapshotUrl)
    const blob = await response.blob()
    const buffer = await blob.arrayBuffer()
    return decodeServerSnapshot(new Uint8Array(buffer), this.replicaId)
  }
}
