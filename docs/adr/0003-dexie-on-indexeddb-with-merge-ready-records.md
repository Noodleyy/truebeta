# Dexie on IndexedDB with merge-ready records

All app data lives on the device in IndexedDB, accessed through Dexie 4 and `dexie-react-hooks` (`useLiveQuery`), so the database itself is the store for persisted data: there is no Zustand, Redux, TanStack Query or RxDB layer holding a second copy. Every record carries a client-made `id` (UUID v4 from `crypto.randomUUID()`, no `uuid` package), `createdAt`, `updatedAt` (epoch milliseconds) and `deletedAt: number | null`, and deletion is a soft delete, so that a later sync effort can merge devices without migrating the data. Do not switch to auto-increment keys or hard deletes of training records: either would make that merge impossible.

## Considered Options

- **Raw IndexedDB / `idb`**: smaller, but migrations, reactivity and cross-tab updates would be hand-written. Rejected: that is the wheel Dexie already is.
- **Zustand `persist` middleware**: saves the whole state as one blob; no per-record migrations, queries or timestamps, and it rewrites everything on each save. Rejected for persisted data; Zustand may still be added later for UI-only state if React state and Context are outgrown.
- **TanStack Query**: built to cache server data; over a local database it duplicates state that must be invalidated by hand. Rejected.
- **RxDB**: local-first with sync plugins, but heavier, many features are paid, and the free version runs on Dexie anyway. Sync is out of scope for v0.1. Rejected.
- **SQLite-WASM**: ~600 kB and Worker-only, too heavy for this amount of data. Rejected.

## Consequences

- Components never import Dexie: all access goes through `src/data/`, which stamps the timestamps centrally (Dexie hooks or middleware), filters tombstones by default and exposes hooks and functions per domain concept. A future sync layer attaches at this one seam.
- Tombstones are never purged for now, except by a Replace import (ADR 0006). Photos ship since v0.8: they live in their own table as bytes, not as Blobs, and the picture of a deleted one is really removed while its tombstone stays (ADR 0010). Their bytes are not in the JSON export file; a backup can hold them beside it.
- Schema changes only move forward: each is a new `db.version(n).stores().upgrade()` with a test (`fake-indexeddb`) that feeds data in the old shape and checks the new one. The export file has its own format version, separate from the schema version.
- The data layer calls `navigator.storage.persist()` on every start when running installed (`display-mode: standalone`) and after the first write in a browser tab (only once in Firefox, which prompts), and exposes `persisted()` and `estimate()` to the UI. Writes handle `QuotaExceededError`.
- `crypto.randomUUID()` and service workers need a secure context, so testing on a phone needs HTTPS or USB port-forwarding to `localhost`, not a plain `http://` LAN address.
