/** A size-capped cache whose entries expire, dropping the least recently used entry when full. */
export class ExpiringLruCache<V> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>()
  private readonly loads = new Map<string, Promise<V>>()

  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** The cached value, or `undefined` when absent or expired */
  get(key: string): V | undefined {
    const entry = this.entries.get(key)
    if (!entry) {
      return undefined
    }
    this.entries.delete(key)
    if (entry.expiresAt <= this.now()) {
      return undefined
    }
    // A Map iterates in insertion order, so re-inserting marks the entry most recently used
    this.entries.set(key, entry)
    return entry.value
  }

  set(key: string, value: V): void {
    this.entries.delete(key)
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs })
    if (this.entries.size > this.maxEntries) {
      this.entries.delete(this.entries.keys().next().value!)
    }
  }

  /**
   * The cached value, or the value `load` resolves to, which is then cached. Callers asking for a key while it loads
   * share the load; a load that rejects caches nothing, so the next caller loads again.
   */
  getOrLoad(key: string, load: () => Promise<V>): Promise<V> {
    const cached = this.get(key)
    if (cached !== undefined) {
      return Promise.resolve(cached)
    }
    let pending = this.loads.get(key)
    if (!pending) {
      pending = load()
        .then(value => {
          this.set(key, value)
          return value
        })
        .finally(() => {
          this.loads.delete(key)
        })
      this.loads.set(key, pending)
    }
    return pending
  }
}
