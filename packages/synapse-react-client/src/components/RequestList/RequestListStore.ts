import { useGetCurrentUserProfile } from '@/synapse-queries'
import { useCallback, useMemo, useSyncExternalStore } from 'react'

/**
 * The Request List: what a person collects before they ask for access, so that every access
 * requirement can be completed once, at the end, instead of dataset by dataset.
 *
 * Storage contract, shared with the web client (which writes entries from its entity menus):
 *
 *   localStorage key   synapse.requestList.<ownerId>
 *   value              {"version":1,"items":[{"id":"syn123","type":"ENTITY",
 *                        "entityType":"org.sagebionetworks.repo.model.FileEntity",
 *                        "name":"...","addedOn":"2026-12-02T18:00:00.000Z"}]}
 *
 * The list is per signed-in user and lives in this browser only. The RequestListStore interface is
 * the shape a server-side list would have (POST /requestList/add, POST /requestList/remove,
 * DELETE /requestList); a REST-backed store can replace LocalStorageRequestListStore without
 * changing the page or the wizard above it.
 */
export const REQUEST_LIST_STORAGE_VERSION = 1
export const REQUEST_LIST_STORAGE_KEY_PREFIX = 'synapse.requestList.'

export type RequestListItem = {
  /** Synapse ID of the collected object, e.g. syn123 */
  id: string
  /** The kind of restrictable object. Only entities are collected today. */
  type: 'ENTITY'
  /** The entity's concrete type, when it was known at the time it was added */
  entityType?: string
  /** The entity's name, when it was known at the time it was added */
  name?: string
  /** ISO-8601 timestamp */
  addedOn: string
}

export type NewRequestListItem = Omit<RequestListItem, 'addedOn' | 'type'>

type RequestListDocument = {
  version: number
  items: RequestListItem[]
}

export interface RequestListStore {
  get(): RequestListItem[]
  add(items: NewRequestListItem[]): void
  remove(ids: string[]): void
  clear(): void
  subscribe(listener: () => void): () => void
}

export function requestListStorageKey(ownerId: string): string {
  return `${REQUEST_LIST_STORAGE_KEY_PREFIX}${ownerId}`
}

/** "123" and " syn123 " both become "syn123" */
export function normalizeSynId(id: string): string {
  const trimmed = id.trim()
  return /^\d+$/.test(trimmed) ? `syn${trimmed}` : trimmed
}

const EMPTY: RequestListItem[] = []

function parseDocument(raw: string | null): RequestListItem[] {
  if (!raw) {
    return EMPTY
  }
  try {
    const doc = JSON.parse(raw) as Partial<RequestListDocument>
    if (!doc || !Array.isArray(doc.items)) {
      return EMPTY
    }
    return doc.items.filter(
      (item): item is RequestListItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as RequestListItem).id === 'string',
    )
  } catch {
    return EMPTY
  }
}

export class LocalStorageRequestListStore implements RequestListStore {
  private readonly key: string
  private readonly listeners = new Set<() => void>()
  private lastRaw: string | null = null
  private lastItems: RequestListItem[] = EMPTY

  constructor(ownerId: string) {
    this.key = requestListStorageKey(ownerId)
  }

  get(): RequestListItem[] {
    const raw = window.localStorage.getItem(this.key)
    // Return the same array while the stored text is unchanged, so useSyncExternalStore stays quiet.
    if (raw !== this.lastRaw) {
      this.lastRaw = raw
      this.lastItems = parseDocument(raw)
    }
    return this.lastItems
  }

  add(items: NewRequestListItem[]): void {
    const now = new Date().toISOString()
    const existing = this.get()
    const seen = new Set(existing.map(item => item.id))
    const added: RequestListItem[] = []
    for (const item of items) {
      const id = normalizeSynId(item.id)
      if (seen.has(id)) {
        continue
      }
      seen.add(id)
      added.push({ ...item, id, type: 'ENTITY', addedOn: now })
    }
    if (added.length > 0) {
      this.write([...existing, ...added])
    }
  }

  remove(ids: string[]): void {
    const drop = new Set(ids.map(normalizeSynId))
    this.write(this.get().filter(item => !drop.has(item.id)))
  }

  clear(): void {
    window.localStorage.removeItem(this.key)
    this.notify()
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    // Another tab (or the web client, in this tab's next page load) may have written the list.
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === this.key) {
        listener()
      }
    }
    window.addEventListener('storage', onStorage)
    return () => {
      this.listeners.delete(listener)
      window.removeEventListener('storage', onStorage)
    }
  }

  private write(items: RequestListItem[]): void {
    const doc: RequestListDocument = {
      version: REQUEST_LIST_STORAGE_VERSION,
      items,
    }
    window.localStorage.setItem(this.key, JSON.stringify(doc))
    this.notify()
  }

  private notify(): void {
    this.listeners.forEach(listener => listener())
  }
}

/**
 * The signed-in user's Request List, kept in step with the browser's storage.
 * `isReady` is false until the user is known (or when nobody is signed in).
 */
export function useRequestList() {
  const { data: profile } = useGetCurrentUserProfile()
  const ownerId = profile?.ownerId
  const store = useMemo(
    () => (ownerId ? new LocalStorageRequestListStore(ownerId) : undefined),
    [ownerId],
  )
  const subscribe = useCallback(
    (listener: () => void) => (store ? store.subscribe(listener) : () => {}),
    [store],
  )
  const getSnapshot = useCallback(() => (store ? store.get() : EMPTY), [store])
  const items = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY)

  const add = useCallback(
    (newItems: NewRequestListItem[]) => store?.add(newItems),
    [store],
  )
  const remove = useCallback((ids: string[]) => store?.remove(ids), [store])
  const clear = useCallback(() => store?.clear(), [store])

  return { items, isReady: store !== undefined, add, remove, clear }
}
