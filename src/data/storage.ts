// Persistent storage and a full disk (ADR 0003).

/** A write failed because the device has no room left. Nothing of it was stored. */
export class StorageFullError extends Error {
  override name = 'StorageFullError'
}

const askedKey = 'persistence-asked'

const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches === true

async function requestPersistence() {
  try {
    if (!(await navigator.storage?.persisted())) await navigator.storage?.persist()
  } catch {
    // Refused or unsupported: the app works the same, only less safely.
  }
}

/** Installed, the app asks on every start. */
export function requestPersistenceAtStart() {
  if (isInstalled()) void requestPersistence()
}

// In a tab it asks after the first write: once per tab, and in Firefox, which prompts, once ever.
function requestPersistenceAfterWrite() {
  if (isInstalled()) return
  const asked = navigator.userAgent.includes('Firefox/') ? localStorage : sessionStorage
  if (asked.getItem(askedKey)) return
  asked.setItem(askedKey, 'yes')
  void requestPersistence()
}

// Dexie may wrap the browser's error, for example in an AbortError.
const isQuotaError = (error: unknown): boolean =>
  error instanceof Object &&
  (('name' in error && error.name === 'QuotaExceededError') ||
    ('inner' in error && isQuotaError(error.inner)))

/** Every write goes through here. */
export async function write<T>(operation: () => PromiseLike<T>): Promise<T> {
  try {
    const result = await operation()
    requestPersistenceAfterWrite()
    return result
  } catch (error) {
    if (isQuotaError(error)) throw new StorageFullError('The device is full', { cause: error })
    throw error
  }
}
