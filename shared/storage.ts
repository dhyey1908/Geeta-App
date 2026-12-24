// Storage abstractions. Each platform supplies a KeyValueStore adapter
// (AsyncStorage on mobile, localStorage on web); everything else is shared.

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys(): Promise<string[]>;
}

export function createMemoryKV(initial: Record<string, string> = {}): KeyValueStore & { dump(): Record<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    async getItem(key) {
      return map.has(key) ? (map.get(key) as string) : null;
    },
    async setItem(key, value) {
      map.set(key, value);
    },
    async removeItem(key) {
      map.delete(key);
    },
    async getAllKeys() {
      return [...map.keys()];
    },
    dump() {
      return Object.fromEntries(map);
    },
  };
}

export async function readJSON<T>(kv: KeyValueStore, key: string): Promise<unknown | null> {
  try {
    const raw = await kv.getItem(key);
    return raw == null ? null : (JSON.parse(raw) as T);
  } catch {
    return null; // corrupted entries are treated as missing
  }
}

export interface PersistedStore<T> {
  get(): T;
  set(updater: (prev: T) => T): void;
  subscribe(listener: () => void): () => void;
  hydrate(): Promise<void>;
  isHydrated(): boolean;
  /** Resolves when all queued writes have reached storage. */
  flush(): Promise<void>;
  reset(): void;
}

export interface PersistedStoreOptions<T> {
  key: string;
  kv: KeyValueStore;
  defaults: () => T;
  /** Convert whatever is stored (any version) into a valid T. */
  migrate: (raw: unknown) => T;
}

/**
 * A tiny observable store persisted to a KeyValueStore. State updates are
 * synchronous and immutable (so it works with useSyncExternalStore); writes
 * are serialized so the last update always wins.
 */
export function createPersistedStore<T>(options: PersistedStoreOptions<T>): PersistedStore<T> {
  const { key, kv, defaults, migrate } = options;
  let state: T = defaults();
  let hydrated = false;
  let writeChain: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  const emit = () => listeners.forEach((l) => l());

  const persist = () => {
    const snapshot = JSON.stringify(state);
    writeChain = writeChain
      .then(() => kv.setItem(key, snapshot))
      .catch((err) => {
        console.warn(`[storage] failed to persist ${key}`, err);
      });
  };

  return {
    get: () => state,
    set(updater) {
      const next = updater(state);
      if (next === state) return;
      state = next;
      emit();
      persist();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async hydrate() {
      try {
        const raw = await readJSON(kv, key);
        state = raw == null ? defaults() : migrate(raw);
      } catch (err) {
        console.warn(`[storage] failed to hydrate ${key}`, err);
        state = defaults();
      }
      hydrated = true;
      emit();
    },
    isHydrated: () => hydrated,
    flush: () => writeChain,
    reset() {
      state = defaults();
      emit();
      persist();
    },
  };
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
