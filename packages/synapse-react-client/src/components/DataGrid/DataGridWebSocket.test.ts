import { Model } from 'json-joy/lib/json-crdt'
import {
  CompactCodecPatch,
  decode,
  encode,
} from 'json-joy/lib/json-crdt-patch/codec/compact'
import { Patch } from 'json-joy/lib/json-crdt-patch'
import { Timestamp } from 'json-joy/lib/json-crdt-patch/clock'
import { HttpResponse } from 'msw'
import { http, server } from '@/mocks/msw/server'
import {
  buildDeleteHistory,
  buildImportedHistory,
  encodeServerSnapshot,
  IMPORT_REPLICA,
  INTERNAL_REPLICA,
  patchesHubResends,
} from './utils/hubClockTestFixtures'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { GridModel, gridSchema } from './DataGridTypes'
import {
  DataGridWebSocket,
  SYNC_STOPPED_ERROR_MESSAGE,
} from './DataGridWebSocket'

// Mock the compact codec to allow intercepting decode() in specific tests
const mockDecode = vi.fn()
vi.mock('json-joy/lib/json-crdt-patch/codec/compact', async importOriginal => {
  const actual =
    await importOriginal<
      typeof import('json-joy/lib/json-crdt-patch/codec/compact')
    >()
  return {
    ...actual,
    decode: (...args: unknown[]) => mockDecode(...args) as unknown,
  }
})

class MockWebSocket {
  public sentMessages: string[] = []
  public readyState: number = WebSocket.OPEN
  public close = vi.fn()
  public send = vi.fn((msg: string) => {
    this.sentMessages.push(msg)
  })
  public onopen: ((ev: Event) => void) | null = null
  public onmessage: ((ev: MessageEvent) => unknown) | null = null
  public onclose: ((ev: CloseEvent) => void) | null = null
  public onerror: ((ev: Event) => void) | null = null

  /** Simulate the server opening the connection */
  public simulateOpen() {
    this.onopen?.({} as Event)
  }

  /** Simulate receiving a JSON-Rx message from the server. Resolves once a reply handled asynchronously is done. */
  public async simulateMessage(data: unknown) {
    await this.onmessage?.({ data: JSON.stringify(data) } as MessageEvent)
  }

  /** Simulate the server closing the connection */
  public simulateClose() {
    this.onclose?.({} as CloseEvent)
  }

  /** Simulate a WebSocket error */
  public simulateError() {
    this.onerror?.({} as Event)
  }
}

const replicaId = 4324438

function createDataGridWebSocket(
  overrides: Partial<ConstructorParameters<typeof DataGridWebSocket>[0]> = {},
  mockSocket = new MockWebSocket(),
) {
  const ws = new DataGridWebSocket({
    replicaId: replicaId,
    url: 'ws://test',
    socket: mockSocket as unknown as WebSocket,
    patchThrottleMs: 0,
    ...overrides,
  })
  return { ws, mockSocket }
}

/** Parse all sent messages from the mock socket into JSON arrays */
function parseSentMessages(mockSocket: MockWebSocket): unknown[][] {
  return mockSocket.sentMessages.map(msg => JSON.parse(msg) as unknown[])
}

function syncRequests(mockSocket: MockWebSocket) {
  return parseSentMessages(mockSocket).filter(
    message => message[2] === 'synchronize-clock',
  )
}

/** Create a CRDT model with initial schema, flush the creation ops, then return it */
function createTestModel(): GridModel {
  const model = Model.create(gridSchema)
  model.api.flush()
  return model as unknown as GridModel
}

/**
 * Build the raw JSON-Rx array for a JsonRxResponse carrying a compact-encoded patch.
 * Format: [4, subscriptionId, payload]
 */
function buildPatchResponseMessage(model: GridModel): unknown[] {
  // Make a change to generate a patch
  model.api.vec(['columnNames']).set([[0, 'test_col']])
  const patch = model.api.flush()
  const encoded = encode(patch)
  // JsonRxResponse type code is 4
  return [4, 1, { type: 'patch', body: encoded }]
}

/** Build the raw JSON-Rx array for a JsonRxResponse carrying compact-encoded patches */
function buildPatchesEnvelope(patches: Patch[]): unknown[] {
  // JsonRxResponse type code is 4
  return [4, 1, { type: 'patches', body: patches.map(patch => encode(patch)) }]
}

function buildPatchesResponseMessage(model: GridModel): unknown[] {
  model.api.vec(['columnNames']).set([[0, 'col_a']])
  const patch1 = model.api.flush()
  model.api.vec(['columnNames']).set([[1, 'col_b']])
  const patch2 = model.api.flush()
  return buildPatchesEnvelope([patch1, patch2])
}

/** A sync reply with no patches, as JsonRxResponse: [4, subscriptionId, payload] */
const emptyPatchesReply = (subscriptionId: unknown): unknown[] => [
  4,
  subscriptionId,
  { type: 'patches', body: [] },
]

const SNAPSHOT_URL = 'https://example.com/snapshot.cbor'
const SNAPSHOT_MESSAGE = [4, 1, { type: 'snapshot', body: SNAPSHOT_URL }]

interface ServerHistory {
  server: GridModel
  serverPatches: Patch[]
}

/**
 * Server history in which this replica edited during an earlier connection, and another session edited
 * after it, so the snapshot's newest operation is not this replica's.
 */
function buildReconnectingReplicaHistory() {
  const server = Model.create(gridSchema, 5551234)
  const serverPatches: Patch[] = [server.api.flush()]

  const previousConnection = server.fork(replicaId)
  previousConnection.api.vec(['columnNames']).set([[0, 'from_this_replica']])
  const previousReplicaPatch = previousConnection.api.flush()
  server.applyPatch(previousReplicaPatch)
  serverPatches.push(previousReplicaPatch)

  server.api.vec(['columnNames']).set([[1, 'from_another_session']])
  serverPatches.push(server.api.flush())

  return {
    server: server as unknown as GridModel,
    serverPatches,
    previousReplicaPatch,
  }
}

/** Server history edited only by other sessions, so this replica has no prior operations */
function buildFreshReplicaHistory(): ServerHistory {
  const server = Model.create(gridSchema, 5551234)
  const serverPatches: Patch[] = [server.api.flush()]
  const otherSession = server.fork(7776543)
  otherSession.api.vec(['columnNames']).set([[0, 'from_another_session']])
  const otherPatch = otherSession.api.flush()
  server.applyPatch(otherPatch)
  serverPatches.push(otherPatch)
  server.api.vec(['columnNames']).set([[1, 'from_the_server']])
  serverPatches.push(server.api.flush())
  return { server: server as unknown as GridModel, serverPatches }
}

function serveSnapshot(body: Uint8Array) {
  server.use(
    http.get(SNAPSHOT_URL, () => HttpResponse.arrayBuffer(body.slice().buffer)),
  )
}

function expectLocalEditsAfter(model: GridModel, earlierPatch: Patch) {
  model.api.vec(['columnNames']).set([[2, 'local_edit']])
  const localPatch = model.api.flush()
  expect(localPatch.getId()!.sid).toEqual(replicaId)
  expect(localPatch.getId()!.time).toBeGreaterThanOrEqual(
    earlierPatch.nextTime(),
  )
}

function lastSyncClock(mockSocket: MockWebSocket): [number, number][] {
  const syncRequest = parseSentMessages(mockSocket).findLast(
    message => message[2] === 'synchronize-clock',
  )!
  return syncRequest[3] as [number, number][]
}

/** The clock sent to the server must report this replica at the model's local time, not an older entry */
function expectSyncClockReportsLocalTime(
  mockSocket: MockWebSocket,
  model: GridModel,
) {
  expect(
    lastSyncClock(mockSocket).filter(([sid]) => sid === replicaId),
  ).toEqual([[replicaId, model.clock.time]])
}

describe('DataGridWebSocket', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    // Reset mockDecode to delegate to the real implementation by default
    const { decode: realDecode } = await vi.importActual<
      typeof import('json-joy/lib/json-crdt-patch/codec/compact')
    >('json-joy/lib/json-crdt-patch/codec/compact')
    mockDecode.mockImplementation(realDecode)
  })

  describe('constructor', () => {
    it('wires onopen to call onStatusChange(true)', () => {
      const onStatusChange = vi.fn()
      const { ws, mockSocket } = createDataGridWebSocket({ onStatusChange })

      mockSocket.simulateOpen()

      expect(onStatusChange).toHaveBeenCalledWith(true, ws)
    })

    it('wires onclose to call onStatusChange(false)', () => {
      const onStatusChange = vi.fn()
      const { ws, mockSocket } = createDataGridWebSocket({ onStatusChange })

      mockSocket.simulateClose()

      expect(onStatusChange).toHaveBeenCalledWith(false, ws)
    })

    it('wires onerror to log an error', () => {
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket()

      mockSocket.simulateError()

      expect(consoleError).toHaveBeenCalledWith(
        'WebSocket error:',
        expect.anything(),
      )
    })

    it('restores an existing model when provided via constructor', () => {
      const existingModel = createTestModel()
      const { ws } = createDataGridWebSocket({ model: existingModel })

      expect(ws['model']).toBe(existingModel)
    })

    it('handles non-string message data by logging an error', () => {
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket()

      // Simulate binary data (non-string)
      mockSocket.onmessage?.({
        data: new ArrayBuffer(8),
      } as unknown as MessageEvent)

      expect(consoleError).toHaveBeenCalledWith(
        'Received non-string message data:',
        expect.anything(),
      )
    })
  })

  describe('disconnect', () => {
    it('closes the socket when it is OPEN', () => {
      const { ws, mockSocket } = createDataGridWebSocket()
      mockSocket.readyState = WebSocket.OPEN

      ws.disconnect()

      expect(mockSocket.close).toHaveBeenCalled()
    })

    it('does not close the socket when it is not OPEN and logs a warning', () => {
      const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { ws, mockSocket } = createDataGridWebSocket()
      mockSocket.readyState = WebSocket.CLOSED

      ws.disconnect()

      expect(mockSocket.close).not.toHaveBeenCalled()
      expect(consoleWarn).toHaveBeenCalledWith(
        'WebSocket is not open. No action taken.',
      )
    })

    it('flushes the throttled send before closing', () => {
      const { ws, mockSocket } = createDataGridWebSocket({
        patchThrottleMs: 5000, // Long throttle to ensure flush is needed
      })

      const model = createTestModel()
      ws['model'] = model
      // Make a change and call sendPatch (will be throttled)
      ;(model as unknown as Model).api.vec(['columnNames']).set([[0, 'flush']])
      ws.sendPatch()

      // disconnect should flush, causing the patch to be sent
      ws.disconnect()

      expect(mockSocket.sentMessages.length).toBeGreaterThanOrEqual(1)
    })
  })

  describe('patch sending', () => {
    const PATCH_ACK_TIMEOUT_MS = 1000

    beforeEach(() => {
      vi.useFakeTimers()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'warn').mockImplementation(() => {})
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    function addColumnEdit(model: GridModel, index: number, name: string) {
      ;(model as unknown as Model).api.vec(['columnNames']).set([[index, name]])
    }

    /** A maxPayloadSizeBytes of 1 makes splitPatch emit one patch per operation */
    function createWebSocketWithUnsentEdits(
      overrides: Parameters<typeof createDataGridWebSocket>[0] = {},
    ) {
      const model = createTestModel()
      addColumnEdit(model, 0, 'a')
      addColumnEdit(model, 1, 'b')
      addColumnEdit(model, 2, 'c')
      const { ws, mockSocket } = createDataGridWebSocket({
        model,
        maxPayloadSizeBytes: 1,
        patchAckTimeoutMs: PATCH_ACK_TIMEOUT_MS,
        ...overrides,
      })
      return { ws, mockSocket, model }
    }

    function sentRequests(mockSocket: MockWebSocket, method: string) {
      return parseSentMessages(mockSocket).filter(
        message => message[2] === method,
      )
    }

    function flushThrottledPatch(ws: DataGridWebSocket) {
      ws.sendPatch()
      vi.advanceTimersByTime(0)
    }

    /** The logical clock time at which each sent patch starts, in the order they were sent */
    function sentPatchStartTimes(mockSocket: MockWebSocket) {
      return sentRequests(mockSocket, 'patch').map(
        request => decode(request[3] as CompactCodecPatch).getId()!.time,
      )
    }

    /** Each patch must be the only one on the socket until the one before it is acknowledged */
    function expectPatchesSentOneAtATime(
      mockSocket: MockWebSocket,
      expectedPatches: CompactCodecPatch[],
    ) {
      expectedPatches.forEach((expectedPatch, index) => {
        const patchRequests = sentRequests(mockSocket, 'patch')
        expect(patchRequests).toHaveLength(index + 1)
        expect(patchRequests[index][3]).toEqual(expectedPatch)
        mockSocket.simulateMessage([5, patchRequests[index][1]])
      })
      expect(sentRequests(mockSocket, 'patch')).toHaveLength(
        expectedPatches.length,
      )
    }

    it('keeps one patch on the socket until its acknowledgement arrives, across every part of a split patch', () => {
      const { ws, mockSocket } = createWebSocketWithUnsentEdits()
      flushThrottledPatch(ws)
      const expectedPatches = ws.getPendingPatches()
      expect(expectedPatches.length).toBeGreaterThan(1)

      expectPatchesSentOneAtATime(mockSocket, expectedPatches)

      expect(ws.getPendingPatches()).toEqual([])
      const startTimes = sentPatchStartTimes(mockSocket)
      expect(startTimes).toEqual([...startTimes].toSorted((a, b) => a - b))
    })

    it('holds a later flush behind the unacknowledged patch', () => {
      const { ws, mockSocket, model } = createWebSocketWithUnsentEdits()
      flushThrottledPatch(ws)
      addColumnEdit(model, 3, 'd')
      flushThrottledPatch(ws)

      expect(sentRequests(mockSocket, 'patch')).toHaveLength(1)
      expectPatchesSentOneAtATime(mockSocket, ws.getPendingPatches())
      const startTimes = sentPatchStartTimes(mockSocket)
      expect(startTimes).toEqual([...startTimes].toSorted((a, b) => a - b))
    })

    it('does not release the next patch when a clock sync completes', () => {
      const onGridReady = vi.fn()
      const onSyncEnd = vi.fn()
      const { ws, mockSocket } = createWebSocketWithUnsentEdits({
        onGridReady,
        onSyncEnd,
      })
      flushThrottledPatch(ws)
      mockSocket.simulateMessage([8, 'new-patch'])
      const [syncRequest] = sentRequests(mockSocket, 'synchronize-clock')

      mockSocket.simulateMessage([5, syncRequest[1]])

      expect(sentRequests(mockSocket, 'patch')).toHaveLength(1)
      expect(onGridReady).toHaveBeenCalledTimes(1)
      expect(onSyncEnd).toHaveBeenCalledTimes(1)
    })

    it('does not treat a patch acknowledgement as a completed clock sync', () => {
      const onGridReady = vi.fn()
      const onSyncEnd = vi.fn()
      const { ws, mockSocket } = createWebSocketWithUnsentEdits({
        onGridReady,
        onSyncEnd,
      })
      flushThrottledPatch(ws)
      const [patchRequest] = sentRequests(mockSocket, 'patch')

      mockSocket.simulateMessage([5, patchRequest[1]])

      expect(onGridReady).not.toHaveBeenCalled()
      expect(onSyncEnd).not.toHaveBeenCalled()
    })

    it('confirms the clock once the patches sent in reply to a sync are acknowledged', () => {
      const onGridReady = vi.fn()
      const { ws, mockSocket } = createWebSocketWithUnsentEdits({ onGridReady })
      mockSocket.simulateMessage([8, 'connected'])
      const [syncRequest] = sentRequests(mockSocket, 'synchronize-clock')
      mockSocket.simulateMessage(emptyPatchesReply(syncRequest[1]))
      expect(sentRequests(mockSocket, 'synchronize-clock')).toHaveLength(1)

      expectPatchesSentOneAtATime(mockSocket, ws.getPendingPatches())

      const syncRequests = sentRequests(mockSocket, 'synchronize-clock')
      expect(syncRequests).toHaveLength(2)
      mockSocket.simulateMessage([5, syncRequests[1][1]])
      expect(onGridReady).toHaveBeenCalledTimes(1)
    })

    it('does not confirm the clock when a local edit sent during an unanswered sync is acknowledged', () => {
      const { ws, mockSocket } = createWebSocketWithUnsentEdits()
      mockSocket.simulateMessage([8, 'connected'])
      flushThrottledPatch(ws)

      expectPatchesSentOneAtATime(mockSocket, ws.getPendingPatches())

      expect(sentRequests(mockSocket, 'synchronize-clock')).toHaveLength(1)
    })

    it('does not confirm the clock again when the sync already completed', () => {
      const { ws, mockSocket } = createWebSocketWithUnsentEdits()
      mockSocket.simulateMessage([8, 'connected'])
      const [syncRequest] = sentRequests(mockSocket, 'synchronize-clock')
      mockSocket.simulateMessage([5, syncRequest[1]])
      flushThrottledPatch(ws)

      expectPatchesSentOneAtATime(mockSocket, ws.getPendingPatches())

      expect(sentRequests(mockSocket, 'synchronize-clock')).toHaveLength(1)
    })

    it('drops the connection instead of sending the next patch when an acknowledgement never arrives', () => {
      const onStatusChange = vi.fn()
      const { ws, mockSocket } = createWebSocketWithUnsentEdits({
        onStatusChange,
      })
      flushThrottledPatch(ws)
      const unacknowledgedPatches = ws.getPendingPatches()

      vi.advanceTimersByTime(PATCH_ACK_TIMEOUT_MS)

      expect(mockSocket.close).toHaveBeenCalledTimes(1)
      expect(onStatusChange).toHaveBeenCalledWith(false, ws)
      expect(sentRequests(mockSocket, 'patch')).toHaveLength(1)
      expect(ws.getPendingPatches()).toEqual(unacknowledgedPatches)
    })

    it('ignores late events from a connection dropped for a missing acknowledgement', () => {
      const onStatusChange = vi.fn()
      const { ws, mockSocket } = createWebSocketWithUnsentEdits({
        onStatusChange,
      })
      flushThrottledPatch(ws)
      const [patchRequest] = sentRequests(mockSocket, 'patch')
      vi.advanceTimersByTime(PATCH_ACK_TIMEOUT_MS)
      const pendingAfterTimeout = ws.getPendingPatches()

      mockSocket.simulateMessage([5, patchRequest[1]])
      mockSocket.simulateClose()

      expect(sentRequests(mockSocket, 'patch')).toHaveLength(1)
      expect(ws.getPendingPatches()).toEqual(pendingAfterTimeout)
      expect(onStatusChange).toHaveBeenCalledTimes(1)
    })

    it('keeps the connection when the acknowledgement arrives in time', () => {
      const { ws, mockSocket } = createWebSocketWithUnsentEdits({
        maxPayloadSizeBytes: undefined,
      })
      flushThrottledPatch(ws)
      const [patchRequest] = sentRequests(mockSocket, 'patch')

      mockSocket.simulateMessage([5, patchRequest[1]])
      vi.advanceTimersByTime(PATCH_ACK_TIMEOUT_MS * 2)

      expect(mockSocket.close).not.toHaveBeenCalled()
    })

    it('resends unacknowledged patches in order on a replacement connection once the server is ready', () => {
      const original = createWebSocketWithUnsentEdits()
      flushThrottledPatch(original.ws)
      vi.advanceTimersByTime(PATCH_ACK_TIMEOUT_MS)
      const unacknowledgedPatches = original.ws.getPendingPatches()
      expect(unacknowledgedPatches.length).toBeGreaterThan(1)

      const replacement = createDataGridWebSocket({
        pendingPatches: unacknowledgedPatches,
      })
      expect(replacement.mockSocket.sentMessages).toHaveLength(0)
      replacement.mockSocket.simulateMessage([8, 'connected'])

      expectPatchesSentOneAtATime(replacement.mockSocket, unacknowledgedPatches)
      expect(replacement.ws.getPendingPatches()).toEqual([])
      const startTimes = sentPatchStartTimes(replacement.mockSocket)
      expect(startTimes).toEqual([...startTimes].toSorted((a, b) => a - b))
    })

    it('sends patches inherited from a previous connection before new edits', () => {
      const original = createWebSocketWithUnsentEdits()
      flushThrottledPatch(original.ws)
      const inheritedPatches = original.ws.getPendingPatches()
      const newModel = createTestModel()
      addColumnEdit(newModel, 5, 'new')
      const replacement = createDataGridWebSocket({
        model: newModel,
        pendingPatches: inheritedPatches,
      })

      flushThrottledPatch(replacement.ws)

      const allPatches = replacement.ws.getPendingPatches()
      expect(allPatches.length).toBeGreaterThan(inheritedPatches.length)
      expect(allPatches.slice(0, inheritedPatches.length)).toEqual(
        inheritedPatches,
      )
      expectPatchesSentOneAtATime(replacement.mockSocket, allPatches)
    })

    it('keeps the in-flight patch pending when the connection closes before it is acknowledged', () => {
      const { ws, mockSocket } = createWebSocketWithUnsentEdits()
      flushThrottledPatch(ws)
      const unacknowledgedPatches = ws.getPendingPatches()

      mockSocket.simulateClose()
      vi.advanceTimersByTime(PATCH_ACK_TIMEOUT_MS)

      expect(ws.getPendingPatches()).toEqual(unacknowledgedPatches)
      expect(mockSocket.close).not.toHaveBeenCalled()
    })

    it('leaves edits waiting on the throttle in the model when the connection closes', () => {
      const { ws, mockSocket, model } = createWebSocketWithUnsentEdits({
        patchThrottleMs: 5000,
      })
      ws.sendPatch()

      mockSocket.simulateClose()
      vi.advanceTimersByTime(5000)

      expect(ws.getPendingPatches()).toEqual([])
      expect(
        (model as unknown as Model).api.flush().ops.length,
      ).toBeGreaterThan(0)
    })

    it('closes only after every queued patch is acknowledged when disconnecting', () => {
      const { ws, mockSocket } = createWebSocketWithUnsentEdits({
        patchThrottleMs: 5000,
      })
      ws.sendPatch()

      ws.disconnect()

      const queuedPatches = ws.getPendingPatches()
      expect(queuedPatches.length).toBeGreaterThan(1)
      queuedPatches.forEach((_patch, index) => {
        expect(mockSocket.close).not.toHaveBeenCalled()
        expect(sentRequests(mockSocket, 'patch')).toHaveLength(index + 1)
        mockSocket.simulateMessage([
          5,
          sentRequests(mockSocket, 'patch')[index][1],
        ])
      })
      expect(mockSocket.close).toHaveBeenCalledTimes(1)
    })

    it('stops notifying its owner once disconnect is requested', () => {
      const onGridReady = vi.fn()
      const onStatusChange = vi.fn()
      const { ws, mockSocket } = createWebSocketWithUnsentEdits({
        onGridReady,
        onStatusChange,
        patchThrottleMs: 5000,
      })
      ws.sendPatch()
      ws.disconnect()

      mockSocket.simulateMessage([5, 9999])
      mockSocket.simulateClose()

      expect(onGridReady).not.toHaveBeenCalled()
      expect(onStatusChange).not.toHaveBeenCalled()
    })

    it('leaves unflushed edits in the model when disconnecting a socket that is not open', () => {
      const { ws, mockSocket, model } = createWebSocketWithUnsentEdits({
        patchThrottleMs: 5000,
      })
      mockSocket.readyState = WebSocket.CLOSED
      ws.sendPatch()

      ws.disconnect()
      vi.advanceTimersByTime(5000)

      expect(ws.getPendingPatches()).toEqual([])
      expect(
        (model as unknown as Model).api.flush().ops.length,
      ).toBeGreaterThan(0)
    })
  })

  describe('messageHandler — patch response', () => {
    it('creates a new model and calls onModelCreate when receiving a patch with no existing model', () => {
      const onModelCreate = vi.fn()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({
        onModelCreate,
        model: null,
      })

      // Build a patch from a fresh model
      const sourceModel = createTestModel()
      const patchMessage = buildPatchResponseMessage(sourceModel)

      mockSocket.simulateMessage(patchMessage)

      expect(onModelCreate).toHaveBeenCalledTimes(1)
      const createdModel = onModelCreate.mock.calls[0][0] as GridModel
      expect(createdModel).toBeDefined()
    })

    it('applies a patch to an existing model without calling onModelCreate again', () => {
      const onModelCreate = vi.fn()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})

      const existingModel = createTestModel()
      const { mockSocket } = createDataGridWebSocket({
        onModelCreate,
        model: existingModel,
      })

      // Generate a patch from a forked model
      const sourceModel = createTestModel()
      const patchMessage = buildPatchResponseMessage(sourceModel)

      mockSocket.simulateMessage(patchMessage)

      // onModelCreate should NOT be called since the model already existed
      expect(onModelCreate).not.toHaveBeenCalled()
    })

    it('sends a sync message after applying a patch', () => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({ model: null })

      const sourceModel = createTestModel()
      const patchMessage = buildPatchResponseMessage(sourceModel)

      mockSocket.simulateMessage(patchMessage)

      // Should have sent a response (patch or synchronize-clock)
      expect(mockSocket.sentMessages.length).toBeGreaterThanOrEqual(1)
      const sent = parseSentMessages(mockSocket)
      // The method name should be 'patch' or 'synchronize-clock'
      const methods = sent.map(arr => arr[2])
      expect(
        methods.some(m => m === 'patch' || m === 'synchronize-clock'),
      ).toBe(true)
    })

    it('logs an error when patch decoding fails', () => {
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {})
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})

      // Make decode() throw to exercise the catch branch
      mockDecode.mockImplementationOnce(() => {
        throw new Error('corrupt patch')
      })

      const { mockSocket } = createDataGridWebSocket({ model: null })

      // The outer array is what isArray() sees as a compact patch
      const badPatchMessage = [4, 1, { type: 'patches', body: [[1, 1]] }]

      mockSocket.simulateMessage(badPatchMessage)

      expect(consoleError).toHaveBeenCalledWith(
        'Failed to apply patches or send clock:',
        expect.anything(),
      )
    })
  })

  describe('messageHandler — patches response', () => {
    it('creates a new model and calls onModelCreate when receiving patches with no existing model', () => {
      const onModelCreate = vi.fn()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({
        onModelCreate,
        model: null,
      })

      const sourceModel = createTestModel()
      const patchesMessage = buildPatchesResponseMessage(sourceModel)

      mockSocket.simulateMessage(patchesMessage)

      expect(onModelCreate).toHaveBeenCalledTimes(1)
      const createdModel = onModelCreate.mock.calls[0][0] as GridModel
      expect(createdModel).toBeDefined()
    })

    it('applies all patches in a "patches" message to an existing model without calling onModelCreate', () => {
      const onModelCreate = vi.fn()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})

      const existingModel = createTestModel()
      const { mockSocket } = createDataGridWebSocket({
        onModelCreate,
        model: existingModel,
      })

      const sourceModel = createTestModel()
      const patchesMessage = buildPatchesResponseMessage(sourceModel)

      mockSocket.simulateMessage(patchesMessage)

      // onModelCreate should NOT be called since the model already existed
      expect(onModelCreate).not.toHaveBeenCalled()
    })

    it('sends a sync message after applying all patches', () => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({ model: null })

      const sourceModel = createTestModel()
      const patchesMessage = buildPatchesResponseMessage(sourceModel)

      mockSocket.simulateMessage(patchesMessage)

      expect(mockSocket.sentMessages.length).toBeGreaterThanOrEqual(1)
      const sent = parseSentMessages(mockSocket)
      const methods = sent.map(arr => arr[2])
      expect(
        methods.some(m => m === 'patch' || m === 'synchronize-clock'),
      ).toBe(true)
    })

    it('writes as this replica and syncs its clock when the patches have no edits by it', () => {
      const onModelCreate = vi.fn()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { serverPatches } = buildFreshReplicaHistory()
      const { mockSocket } = createDataGridWebSocket({
        onModelCreate,
        model: null,
      })

      mockSocket.simulateMessage(buildPatchesEnvelope(serverPatches))

      expect(onModelCreate).toHaveBeenCalledTimes(1)
      const createdModel = onModelCreate.mock.calls[0][0] as GridModel
      expect(createdModel.clock.sid).toEqual(replicaId)
      // Model.create writes the schema as json-joy's global session
      const [schemaPatch, otherPatch, newestPatch] = serverPatches
      expect(new Map(lastSyncClock(mockSocket))).toEqual(
        new Map([
          [replicaId, newestPatch.nextTime()],
          [schemaPatch.getId()!.sid, schemaPatch.nextTime()],
          [otherPatch.getId()!.sid, otherPatch.nextTime()],
          [newestPatch.getId()!.sid, newestPatch.nextTime()],
        ]),
      )
    })

    it("reports each replica at its own next sequence number, though another replica's patches are newer", () => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { createPatch, importPatch } = buildImportedHistory()
      const { mockSocket } = createDataGridWebSocket({ model: null })

      mockSocket.simulateMessage(
        buildPatchesEnvelope([createPatch, importPatch]),
      )

      expect(new Map(lastSyncClock(mockSocket))).toEqual(
        new Map([
          [replicaId, importPatch.nextTime()],
          [INTERNAL_REPLICA, createPatch.nextTime()],
          [IMPORT_REPLICA, importPatch.nextTime()],
        ]),
      )
    })

    describe('for a reconnecting replica', () => {
      it('reports the local time for this replica in the sync clock, not its stale entry from the patches', () => {
        const onModelCreate = vi.fn()
        vi.spyOn(console, 'debug').mockImplementation(() => {})
        vi.spyOn(console, 'log').mockImplementation(() => {})
        const { serverPatches, previousReplicaPatch } =
          buildReconnectingReplicaHistory()

        const { mockSocket } = createDataGridWebSocket({
          onModelCreate,
          model: null,
        })
        mockSocket.simulateMessage(buildPatchesEnvelope(serverPatches))

        expect(onModelCreate).toHaveBeenCalledTimes(1)
        const createdModel = onModelCreate.mock.calls[0][0] as GridModel
        expect(createdModel.clock.sid).toEqual(replicaId)
        expectSyncClockReportsLocalTime(mockSocket, createdModel)
        expectLocalEditsAfter(createdModel, previousReplicaPatch)
      })
    })
  })

  describe('messageHandler — patch-urls response', () => {
    const PATCH_URL_BASE = 'https://patches.example.com'

    beforeEach(() => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    /** Server history in which the last patch edits a row that the one before it inserts */
    function buildDependentHistory() {
      const server = Model.create(gridSchema, 5551234)
      const initPatch = server.api.flush()
      server.api.arr(['rows']).ins(0, [{ note: 'inserted' }])
      const insertRowPatch = server.api.flush()
      server.api.obj(['rows', 0]).set({ note: 'edited' })
      const editRowPatch = server.api.flush()
      return {
        server: server as unknown as GridModel,
        initPatch,
        laterPatches: [insertRowPatch, editRowPatch],
      }
    }

    function modelWith(patches: Patch[]) {
      const model = Model.create(undefined, replicaId)
      model.applyBatch(patches)
      return model as unknown as GridModel
    }

    function urlFor(patch: Patch) {
      const { sid, time } = patch.getId()!
      return `${PATCH_URL_BASE}/${sid}/${time}`
    }

    function patchUrlsReply(subscriptionId: unknown, patches: Patch[]) {
      const body = patches.map(patch => {
        const { sid, time } = patch.getId()!
        return { id: [sid, time], url: urlFor(patch) }
      })
      return [4, subscriptionId, { type: 'patch-urls', body }]
    }

    /** Serves each patch at its URL once its release is resolved, recording the order downloads finish */
    function servePatchesOnRelease(patches: Patch[]) {
      const releases = new Map(
        patches.map(patch => [urlFor(patch), Promise.withResolvers<void>()]),
      )
      const finished: string[] = []
      server.use(
        http.get(`${PATCH_URL_BASE}/:sid/:time`, async ({ request }) => {
          const patch = patches.find(p => urlFor(p) === request.url)!
          await releases.get(request.url)!.promise
          finished.push(request.url)
          return HttpResponse.json(encode(patch))
        }),
      )
      return {
        release: (patch: Patch) => releases.get(urlFor(patch))!.resolve(),
        releaseAll: () => releases.forEach(r => r.resolve()),
        finished,
      }
    }

    function servePatches(patches: Patch[]) {
      const served = servePatchesOnRelease(patches)
      served.releaseAll()
      return served
    }

    function serveStatus(status: number) {
      let requests = 0
      server.use(
        http.get(`${PATCH_URL_BASE}/:sid/:time`, () => {
          requests += 1
          return new HttpResponse(null, { status })
        }),
      )
      return () => requests
    }

    /** Opens a connection with a model holding initPatch, and sends the first sync */
    function connectWithModel(
      overrides: Parameters<typeof createDataGridWebSocket>[0] = {},
    ) {
      const history = buildDependentHistory()
      const model = modelWith([history.initPatch])
      const { ws, mockSocket } = createDataGridWebSocket({
        model,
        patchDownloadRetryDelayMs: 1,
        ...overrides,
      })
      mockSocket.simulateMessage([8, 'connected'])
      return { ...history, model, ws, mockSocket }
    }

    it('applies every patch in list order though the downloads finish in reverse, then syncs', async () => {
      const onModelCreate = vi.fn()
      const {
        server: serverModel,
        initPatch,
        laterPatches,
      } = buildDependentHistory()
      const allPatches = [initPatch, ...laterPatches]
      const { release, finished } = servePatchesOnRelease(allPatches)
      const { mockSocket } = createDataGridWebSocket({
        model: null,
        onModelCreate,
      })
      mockSocket.simulateMessage([8, 'connected'])

      mockSocket.simulateMessage(patchUrlsReply(1, allPatches))
      for (const patch of [...allPatches].reverse()) {
        release(patch)
        await expect.poll(() => finished.at(-1)).toBe(urlFor(patch))
      }

      await vi.waitFor(() => expect(onModelCreate).toHaveBeenCalledTimes(1))
      const model = onModelCreate.mock.calls[0][0] as GridModel
      expect(model.api.getSnapshot()).toEqual(serverModel.api.getSnapshot())
      expect(syncRequests(mockSocket)).toHaveLength(2)
      expect(patchesHubResends(allPatches, lastSyncClock(mockSocket))).toEqual(
        [],
      )
    })

    it('applies the patches to an existing model', async () => {
      const {
        server: serverModel,
        laterPatches,
        model,
        mockSocket,
      } = connectWithModel()
      servePatches(laterPatches)

      mockSocket.simulateMessage(patchUrlsReply(1, laterPatches))

      await vi.waitFor(() => expect(syncRequests(mockSocket)).toHaveLength(2))
      expect(model.api.getSnapshot()).toEqual(serverModel.api.getSnapshot())
    })

    it('applies nothing when a URL is refused, and asks again with the same clock', async () => {
      const { laterPatches, model, mockSocket } = connectWithModel()
      const snapshotBefore = model.api.getSnapshot()
      const clockBefore = lastSyncClock(mockSocket)
      // One URL works, the other is refused
      server.use(
        http.get(urlFor(laterPatches[0]), () =>
          HttpResponse.json(encode(laterPatches[0])),
        ),
        http.get(
          urlFor(laterPatches[1]),
          () => new HttpResponse(null, { status: 403 }),
        ),
      )

      mockSocket.simulateMessage(patchUrlsReply(1, laterPatches))

      await vi.waitFor(() => expect(syncRequests(mockSocket)).toHaveLength(2))
      expect(model.api.getSnapshot()).toEqual(snapshotBefore)
      expect(lastSyncClock(mockSocket)).toEqual(clockBefore)
    })

    it('applies the fresh URLs it is sent after a URL is refused', async () => {
      const {
        server: serverModel,
        laterPatches,
        model,
        mockSocket,
      } = connectWithModel()
      serveStatus(403)
      mockSocket.simulateMessage(patchUrlsReply(1, laterPatches))
      await vi.waitFor(() => expect(syncRequests(mockSocket)).toHaveLength(2))

      servePatches(laterPatches)
      mockSocket.simulateMessage(patchUrlsReply(2, laterPatches))

      await vi.waitFor(() => expect(syncRequests(mockSocket)).toHaveLength(3))
      expect(model.api.getSnapshot()).toEqual(serverModel.api.getSnapshot())
    })

    it('asks again with the same clock when a download keeps failing after every retry', async () => {
      const onError = vi.fn()
      const { laterPatches, model, mockSocket } = connectWithModel({ onError })
      const snapshotBefore = model.api.getSnapshot()
      const clockBefore = lastSyncClock(mockSocket)
      serveStatus(503)

      await mockSocket.simulateMessage(patchUrlsReply(1, laterPatches))

      expect(onError).not.toHaveBeenCalled()
      expect(syncRequests(mockSocket)).toHaveLength(2)
      expect(model.api.getSnapshot()).toEqual(snapshotBefore)
      expect(lastSyncClock(mockSocket)).toEqual(clockBefore)
    })

    it('asks for fresh URLs 3 times in a row, then stops and reports an error', async () => {
      const onError = vi.fn()
      const { laterPatches, mockSocket } = connectWithModel({ onError })
      serveStatus(403)

      for (let refresh = 1; refresh <= 3; refresh++) {
        mockSocket.simulateMessage(patchUrlsReply(refresh, laterPatches))
        await vi.waitFor(() =>
          expect(syncRequests(mockSocket)).toHaveLength(1 + refresh),
        )
      }
      expect(onError).not.toHaveBeenCalled()
      mockSocket.simulateMessage(patchUrlsReply(4, laterPatches))

      await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
      expect(onError.mock.calls[0][0]).toEqual(
        new Error(SYNC_STOPPED_ERROR_MESSAGE),
      )
      expect(syncRequests(mockSocket)).toHaveLength(4)
    })

    it('counts refused URLs again from zero after a reply downloads', async () => {
      const onError = vi.fn()
      const { laterPatches, mockSocket } = connectWithModel({ onError })
      const [insertRowPatch, editRowPatch] = laterPatches
      serveStatus(403)
      for (let refresh = 1; refresh <= 3; refresh++) {
        mockSocket.simulateMessage(patchUrlsReply(refresh, [insertRowPatch]))
        await vi.waitFor(() =>
          expect(syncRequests(mockSocket)).toHaveLength(1 + refresh),
        )
      }
      servePatches([insertRowPatch])
      mockSocket.simulateMessage(patchUrlsReply(4, [insertRowPatch]))
      await vi.waitFor(() => expect(syncRequests(mockSocket)).toHaveLength(5))

      serveStatus(403)
      mockSocket.simulateMessage(patchUrlsReply(5, [editRowPatch]))

      await vi.waitFor(() => expect(syncRequests(mockSocket)).toHaveLength(6))
      expect(onError).not.toHaveBeenCalled()
    })

    const unusablePatchResponses: Record<
      string,
      (laterPatches: Patch[]) => Response
    > = {
      'is missing': () => new HttpResponse(null, { status: 404 }),
      "doesn't decode": () => HttpResponse.text('not a patch'),
      'has a different ID than listed': laterPatches =>
        HttpResponse.json(encode(laterPatches[0])),
    }

    for (const [problem, respond] of Object.entries(unusablePatchResponses)) {
      it(`stops syncing and reports an error when a patch ${problem}`, async () => {
        const onError = vi.fn()
        const { laterPatches, model, mockSocket } = connectWithModel({
          onError,
        })
        const snapshotBefore = model.api.getSnapshot()
        server.use(
          http.get(urlFor(laterPatches[0]), () =>
            HttpResponse.json(encode(laterPatches[0])),
          ),
          http.get(urlFor(laterPatches[1]), () => respond(laterPatches)),
        )

        mockSocket.simulateMessage(patchUrlsReply(1, laterPatches))

        await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
        expect(onError.mock.calls[0][0]).toEqual(
          new Error(SYNC_STOPPED_ERROR_MESSAGE),
        )
        expect(model.api.getSnapshot()).toEqual(snapshotBefore)
        mockSocket.simulateMessage([8, 'new-patch'])
        mockSocket.simulateMessage(buildPatchesEnvelope(laterPatches))
        expect(syncRequests(mockSocket)).toHaveLength(1)
        expect(model.api.getSnapshot()).toEqual(snapshotBefore)
      })
    }

    it('keeps the patches applied before one that fails to apply, then stops and reports an error', async () => {
      const onError = vi.fn()
      const { initPatch, laterPatches, model, mockSocket } = connectWithModel({
        onError,
      })
      const [insertRowPatch, editRowPatch] = laterPatches
      servePatches(laterPatches)
      const applyPatch = model.applyPatch.bind(model)
      vi.spyOn(model, 'applyPatch').mockImplementation(patch => {
        if (patch.getId()!.time === editRowPatch.getId()!.time) {
          throw new Error('cannot apply')
        }
        applyPatch(patch)
      })

      mockSocket.simulateMessage(patchUrlsReply(1, laterPatches))

      await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
      expect(onError.mock.calls[0][0]).toEqual(
        new Error(SYNC_STOPPED_ERROR_MESSAGE),
      )
      expect(model.api.getSnapshot()).toEqual(
        modelWith([initPatch, insertRowPatch]).api.getSnapshot(),
      )
      expect(syncRequests(mockSocket)).toHaveLength(1)
    })

    const connectionEnds: Record<
      string,
      (ws: DataGridWebSocket, mockSocket: MockWebSocket) => void
    > = {
      'the connection closes': (_, mockSocket) => mockSocket.simulateClose(),
      'the owner disconnects': ws => ws.disconnect(),
    }

    for (const [connectionEnd, endConnection] of Object.entries(
      connectionEnds,
    )) {
      it(`discards downloads that finish after ${connectionEnd}, and the next connection asks again with the unchanged clock`, async () => {
        const { laterPatches, model, ws, mockSocket } = connectWithModel()
        const snapshotBefore = model.api.getSnapshot()
        const clockBefore = lastSyncClock(mockSocket)
        const { releaseAll } = servePatchesOnRelease(laterPatches)
        const handled = mockSocket.simulateMessage(
          patchUrlsReply(1, laterPatches),
        )

        endConnection(ws, mockSocket)
        releaseAll()
        await handled

        expect(model.api.getSnapshot()).toEqual(snapshotBefore)
        expect(syncRequests(mockSocket)).toHaveLength(1)

        const { mockSocket: nextSocket } = createDataGridWebSocket({ model })
        nextSocket.simulateMessage([8, 'connected'])
        expect(lastSyncClock(nextSocket)).toEqual(clockBefore)
      })
    }

    it('does not start a second sync for a new patch during a slow download, and the later edit still arrives', async () => {
      const {
        server: serverModel,
        laterPatches,
        model,
        mockSocket,
      } = connectWithModel()
      const [insertRowPatch, editRowPatch] = laterPatches
      const { release } = servePatchesOnRelease([insertRowPatch])
      const handled = mockSocket.simulateMessage(
        patchUrlsReply(1, [insertRowPatch]),
      )

      await mockSocket.simulateMessage([8, 'new-patch'])
      expect(syncRequests(mockSocket)).toHaveLength(1)

      release(insertRowPatch)
      await handled
      expect(syncRequests(mockSocket)).toHaveLength(2)
      const [, , , clockAfterDownload] = syncRequests(mockSocket)[1]
      expect(
        patchesHubResends(
          [insertRowPatch, editRowPatch],
          clockAfterDownload as [number, number][],
        ),
      ).toEqual([editRowPatch])

      mockSocket.simulateMessage(buildPatchesEnvelope([editRowPatch]))
      mockSocket.simulateMessage([5, syncRequests(mockSocket)[2][1]])
      expect(model.api.getSnapshot()).toEqual(serverModel.api.getSnapshot())
      expect(syncRequests(mockSocket)).toHaveLength(3)
    })
  })

  describe('one sync at a time', () => {
    beforeEach(() => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
    })

    it('syncs once more when a new patch arrived during a sync that completed without patches', () => {
      const { mockSocket } = createDataGridWebSocket({
        model: createTestModel(),
      })
      mockSocket.simulateMessage([8, 'connected'])

      mockSocket.simulateMessage([8, 'new-patch'])
      mockSocket.simulateMessage([8, 'new-patch'])
      expect(syncRequests(mockSocket)).toHaveLength(1)
      mockSocket.simulateMessage([5, syncRequests(mockSocket)[0][1]])

      expect(syncRequests(mockSocket)).toHaveLength(2)
      mockSocket.simulateMessage([5, syncRequests(mockSocket)[1][1]])
      expect(syncRequests(mockSocket)).toHaveLength(2)
    })

    it('does not sync again when the clock sent after a reply already covers a new patch', () => {
      const { mockSocket } = createDataGridWebSocket({
        model: createTestModel(),
      })
      mockSocket.simulateMessage([8, 'connected'])

      mockSocket.simulateMessage([8, 'new-patch'])
      mockSocket.simulateMessage(
        emptyPatchesReply(syncRequests(mockSocket)[0][1]),
      )
      expect(syncRequests(mockSocket)).toHaveLength(2)
      mockSocket.simulateMessage([5, syncRequests(mockSocket)[1][1]])

      expect(syncRequests(mockSocket)).toHaveLength(2)
    })

    it('syncs on a new patch after a sync reply that could not be applied', () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      mockDecode.mockImplementationOnce(() => {
        throw new Error('corrupt patch')
      })
      const { mockSocket } = createDataGridWebSocket({
        model: createTestModel(),
      })
      mockSocket.simulateMessage([8, 'connected'])
      mockSocket.simulateMessage([4, 1, { type: 'patches', body: [[1, 1]] }])

      mockSocket.simulateMessage([8, 'new-patch'])

      expect(syncRequests(mockSocket)).toHaveLength(2)
    })
  })

  describe('messageHandler — snapshot response', () => {
    it('loads the snapshot as the model, writing as this replica', async () => {
      const onModelCreate = vi.fn()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const {
        server: serverModel,
        createPatch,
        importPatch,
      } = buildImportedHistory()
      serveSnapshot(
        encodeServerSnapshot(serverModel, [
          new Timestamp(INTERNAL_REPLICA, createPatch.nextTime()),
          new Timestamp(IMPORT_REPLICA, importPatch.nextTime()),
        ]),
      )
      const { mockSocket } = createDataGridWebSocket({
        onModelCreate,
        model: null,
      })

      mockSocket.simulateMessage(SNAPSHOT_MESSAGE)

      await vi.waitFor(() => expect(onModelCreate).toHaveBeenCalledTimes(1))
      const createdModel = onModelCreate.mock.calls[0][0] as GridModel
      expect(createdModel.clock.sid).toEqual(replicaId)
      expect(createdModel.api.getSnapshot()).toEqual(
        serverModel.api.getSnapshot(),
      )
      expect(new Map(lastSyncClock(mockSocket))).toEqual(
        new Map([
          [replicaId, importPatch.nextTime()],
          [INTERNAL_REPLICA, createPatch.nextTime()],
          [IMPORT_REPLICA, importPatch.nextTime()],
        ]),
      )
    })
  })

  describe('sync clock when the model holds every patch, though the newest is a single operation', () => {
    function existingModelWithEveryPatch(serverPatches: Patch[]) {
      const model = Model.create(undefined, replicaId)
      model.applyBatch(serverPatches)
      return model as unknown as GridModel
    }

    const triggers: Record<string, (serverPatches: Patch[]) => MockWebSocket> =
      {
        'after applying the patches': serverPatches => {
          const { mockSocket } = createDataGridWebSocket({ model: null })
          mockSocket.simulateMessage(buildPatchesEnvelope(serverPatches))
          return mockSocket
        },
        'on "connected" with a model from an earlier connection':
          serverPatches => {
            const { mockSocket } = createDataGridWebSocket({
              model: existingModelWithEveryPatch(serverPatches),
            })
            mockSocket.simulateMessage([8, 'connected'])
            return mockSocket
          },
        'on "new-patch"': serverPatches => {
          const { mockSocket } = createDataGridWebSocket({
            model: existingModelWithEveryPatch(serverPatches),
          })
          mockSocket.simulateMessage([8, 'new-patch'])
          return mockSocket
        },
        'when confirming the clock after a local patch is acknowledged':
          serverPatches => {
            const model = existingModelWithEveryPatch(serverPatches)
            const { mockSocket } = createDataGridWebSocket({ model })
            mockSocket.simulateMessage([8, 'connected'])
            model.api.vec(['columnNames']).set([[0, 'local_edit']])
            const syncRequest = parseSentMessages(mockSocket).find(
              message => message[2] === 'synchronize-clock',
            )!
            mockSocket.simulateMessage(emptyPatchesReply(syncRequest[1]))
            const patchRequest = parseSentMessages(mockSocket).find(
              message => message[2] === 'patch',
            )!
            mockSocket.simulateMessage([5, patchRequest[1]])
            expect(
              parseSentMessages(mockSocket).filter(
                message => message[2] === 'synchronize-clock',
              ),
            ).toHaveLength(2)
            return mockSocket
          },
      }

    for (const [triggerName, trigger] of Object.entries(triggers)) {
      it(`is resent no patch ${triggerName}`, () => {
        vi.spyOn(console, 'debug').mockImplementation(() => {})
        vi.spyOn(console, 'log').mockImplementation(() => {})
        const { serverPatches, deletePatch } = buildDeleteHistory()
        expect(deletePatch.span()).toBe(1)

        const mockSocket = trigger(serverPatches)

        expect(
          patchesHubResends(serverPatches, lastSyncClock(mockSocket)),
        ).toEqual([])
      })
    }
  })

  describe('messageHandler — ResponseComplete', () => {
    it('calls onGridReady when clocks are synchronized', () => {
      const onGridReady = vi.fn()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({ onGridReady })

      // JsonRxResponseComplete: [5, subscriptionId, payload?]
      mockSocket.simulateMessage([5, 1])

      expect(onGridReady).toHaveBeenCalledTimes(1)
    })

    it('calls onSyncEnd when clocks are synchronized', () => {
      const onSyncEnd = vi.fn()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({ onSyncEnd })

      mockSocket.simulateMessage([5, 1])

      expect(onSyncEnd).toHaveBeenCalledTimes(1)
    })
  })

  describe('sync lifecycle callbacks', () => {
    it('calls onSyncStart when sending synchronize-clock on "connected" notification', () => {
      const onSyncStart = vi.fn()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({
        onSyncStart,
        model: createTestModel(),
      })

      mockSocket.simulateMessage([8, 'connected'])

      expect(onSyncStart).toHaveBeenCalledTimes(1)
    })

    it('calls onSyncStart when sending synchronize-clock on "new-patch" notification', () => {
      const onSyncStart = vi.fn()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({
        onSyncStart,
        model: createTestModel(),
      })

      mockSocket.simulateMessage([8, 'new-patch'])

      expect(onSyncStart).toHaveBeenCalledTimes(1)
    })

    it('calls onSyncStart after applying a server patch and flushing pending ops', () => {
      const onSyncStart = vi.fn()
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({
        onSyncStart,
        model: null,
      })

      const sourceModel = createTestModel()
      const patchMessage = buildPatchResponseMessage(sourceModel)
      mockSocket.simulateMessage(patchMessage)

      // After applying the server patch, the client has no pending ops, so
      // sendClockSync should fall through to sendSyncMessage and trigger onSyncStart
      expect(onSyncStart).toHaveBeenCalled()
    })

    it('does not call onSyncStart on "new-patch" when model is null', () => {
      const onSyncStart = vi.fn()
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({
        onSyncStart,
        model: null,
      })

      mockSocket.simulateMessage([8, 'new-patch'])

      expect(onSyncStart).not.toHaveBeenCalled()
    })
  })

  describe('messageHandler — notifications', () => {
    it('sends a sync message with the model clock on "connected" notification (with model)', () => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const existingModel = createTestModel()
      const { mockSocket } = createDataGridWebSocket({
        model: existingModel,
      })

      // JsonRxNotification: [8, methodName, payload?]
      mockSocket.simulateMessage([8, 'connected'])

      const sent = parseSentMessages(mockSocket)
      expect(sent.length).toBeGreaterThanOrEqual(1)
      expect(sent[0][2]).toBe('synchronize-clock')
    })

    it('sends a sync message with empty clock on "connected" notification (without model)', () => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({ model: null })

      mockSocket.simulateMessage([8, 'connected'])

      const sent = parseSentMessages(mockSocket)
      expect(sent.length).toBeGreaterThanOrEqual(1)
      expect(sent[0][2]).toBe('synchronize-clock')
      // Without a model the clock is empty, which asks the server for a snapshot
      expect(sent[0][3]).toEqual([])
    })

    it('sends a synchronize-clock message on "new-patch" notification (with model)', () => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const existingModel = createTestModel()
      const { mockSocket } = createDataGridWebSocket({
        model: existingModel,
      })

      mockSocket.simulateMessage([8, 'new-patch'])

      const sent = parseSentMessages(mockSocket)
      expect(sent.length).toBeGreaterThanOrEqual(1)
      expect(sent[0][2]).toBe('synchronize-clock')
    })

    it('logs a warning on "new-patch" notification when model is null', () => {
      const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({ model: null })

      mockSocket.simulateMessage([8, 'new-patch'])

      expect(consoleWarn).toHaveBeenCalledWith(
        "Model is not initialized. Cannot handle 'new-patch' message.",
      )
      expect(mockSocket.sentMessages).toHaveLength(0)
    })

    it('calls onReplicaConnected on "replica-connected" notification', () => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      const onReplicaConnected = vi.fn()
      const { mockSocket } = createDataGridWebSocket({ onReplicaConnected })

      mockSocket.simulateMessage([8, 'replica-connected'])

      expect(onReplicaConnected).toHaveBeenCalledTimes(1)
    })

    it('calls onReplicaDisconnected on "replica-disconnected" notification', () => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      const onReplicaDisconnected = vi.fn()
      const { mockSocket } = createDataGridWebSocket({ onReplicaDisconnected })

      mockSocket.simulateMessage([8, 'replica-disconnected'])

      expect(onReplicaDisconnected).toHaveBeenCalledTimes(1)
    })

    it('accepts "ping" notification', () => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket()

      expect(() => mockSocket.simulateMessage([8, 'ping'])).not.toThrow()
    })

    it('logs a warning on "error" notification', () => {
      const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket()

      mockSocket.simulateMessage([8, 'error', 'something went wrong'])

      expect(consoleWarn).toHaveBeenCalledWith(
        'Error from server:',
        'something went wrong',
      )
    })

    it('calls onError with the payload on "error" notification', () => {
      const onError = vi.fn()
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({ onError })

      mockSocket.simulateMessage([8, 'error', 'something went wrong'])

      expect(onError).toHaveBeenCalledTimes(1)
      expect(onError).toHaveBeenCalledWith('something went wrong')
    })

    it('calls onError with an object payload on "error" notification', () => {
      const onError = vi.fn()
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({ onError })

      const errorPayload = { code: 500, message: 'Internal error' }
      mockSocket.simulateMessage([8, 'error', errorPayload])

      expect(onError).toHaveBeenCalledTimes(1)
      expect(onError).toHaveBeenCalledWith(errorPayload)
    })
  })

  describe('messageHandler — unknown messages', () => {
    it('logs a warning for unrecognized message formats', () => {
      const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket()

      // JsonRxRequest type code 0 — not handled by messageHandler
      mockSocket.simulateMessage([0, 1, 'someMethod', 'payload'])

      expect(consoleWarn).toHaveBeenCalledWith(
        'Unexpected WebSocket message format:',
        expect.anything(),
      )
    })
  })

  describe('sendPatch', () => {
    it('does not throw and logs a warning when model is null', () => {
      vi.useFakeTimers()
      const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { ws, mockSocket } = createDataGridWebSocket({ model: null })

      ws.sendPatch()
      vi.advanceTimersByTime(0)

      expect(consoleWarn).toHaveBeenCalledWith(
        'Model is not initialized. Cannot send patch.',
      )
      expect(mockSocket.sentMessages).toHaveLength(0)
      vi.useRealTimers()
    })

    it('does not send when model has no pending changes', () => {
      vi.useFakeTimers()
      const { ws, mockSocket } = createDataGridWebSocket()
      const model = createTestModel()
      ws['model'] = model

      ws.sendPatch()
      vi.advanceTimersByTime(0)

      // No pending ops after flush in createTestModel, so nothing sent
      expect(mockSocket.sentMessages).toHaveLength(0)
      vi.useRealTimers()
    })
  })

  describe('sendMessage (via patch path)', () => {
    it('logs an error when socket is not OPEN', () => {
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {})
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const { mockSocket } = createDataGridWebSocket({ model: null })
      mockSocket.readyState = WebSocket.CLOSED

      // Trigger a message that would cause sendMessage to be called
      const sourceModel = createTestModel()
      const patchMessage = buildPatchResponseMessage(sourceModel)
      mockSocket.simulateMessage(patchMessage)

      expect(consoleError).toHaveBeenCalledWith(
        'WebSocket is not open. Unable to send message. Current state:',
        WebSocket.CLOSED,
      )
      expect(mockSocket.send).not.toHaveBeenCalled()
    })
  })

  describe('onModelSynced (via patch response)', () => {
    it('sends a synchronize-clock message when model clock has no ops', () => {
      vi.spyOn(console, 'debug').mockImplementation(() => {})
      vi.spyOn(console, 'log').mockImplementation(() => {})

      const existingModel = createTestModel()
      const { mockSocket } = createDataGridWebSocket({
        model: existingModel,
      })

      // Simulate receiving a patch — the model will apply it, flush,
      // and if no remaining ops, send a synchronize-clock
      const sourceModel = createTestModel()
      const patchMessage = buildPatchResponseMessage(sourceModel)
      mockSocket.simulateMessage(patchMessage)

      const sent = parseSentMessages(mockSocket)
      expect(sent.length).toBeGreaterThanOrEqual(1)
      const methods = sent.map(arr => arr[2])
      expect(
        methods.some(m => m === 'patch' || m === 'synchronize-clock'),
      ).toBe(true)
    })
  })
})
