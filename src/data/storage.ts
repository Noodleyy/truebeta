// Persistent storage and a full disk (ADR 0003).
import { useEffect, useState } from 'react'

/** A write failed because the device has no room left. Nothing of it was stored. */
export class StorageFullError extends Error {
  override name = 'StorageFullError'
}

const askedKey = 'persistence-asked'

export const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches === true

async function isPersisted(): Promise<boolean> {
  try {
    return (await navigator.storage?.persisted()) ?? false
  } catch {
    return false
  }
}

/** Told when the browser grants it, which may be after a screen has looked. */
const grantListeners = new Set<() => void>()

/** True when the browser will not clear the data by itself. */
async function requestPersistence(): Promise<boolean> {
  if (await isPersisted()) return true
  try {
    const granted = (await navigator.storage?.persist()) ?? false
    if (granted) for (const listener of grantListeners) listener()
    return granted
  } catch {
    // Refused or unsupported: the app works the same, only less safely.
    return false
  }
}

/** Whether the browser keeps the data when storage is full. `undefined` while loading. */
export function useStorageProtection() {
  const [isProtected, setProtected] = useState<boolean>()

  useEffect(() => {
    const granted = () => setProtected(true)
    grantListeners.add(granted)
    void isPersisted().then((persisted) => setProtected((known) => known || persisted))
    return () => void grantListeners.delete(granted)
  }, [])

  const askAgain = async () => {
    // So that the first write does not ask once more.
    rememberAsking()
    const granted = await requestPersistence()
    setProtected(granted)
    return granted
  }

  return { isProtected, askAgain }
}

/** Installed, the app asks on every start. */
export function requestPersistenceAtStart() {
  if (isInstalled()) void requestPersistence()
}

/** False when it had asked before. */
function rememberAsking(): boolean {
  try {
    const asked = navigator.userAgent.includes('Firefox/') ? localStorage : sessionStorage
    if (asked.getItem(askedKey)) return false
    asked.setItem(askedKey, 'yes')
  } catch {
    // Without web storage it cannot remember that it asked. A write that succeeded must not fail
    // on this.
  }
  return true
}

// In a tab it asks after the first write: once per tab, and in Firefox, which prompts, once ever.
function requestPersistenceAfterWrite() {
  if (isInstalled() || !rememberAsking()) return
  void requestPersistence()
}

// Dexie may wrap the browser's error, for example in an AbortError.
const isQuotaError = (error: unknown): boolean =>
  error instanceof Object &&
  (('name' in error && error.name === 'QuotaExceededError') ||
    ('inner' in error && isQuotaError(error.inner)))

/** Every write goes through here. */
export async function write<T>(operation: () => PromiseLike<T>): Promise<T> {
  let result: T
  try {
    result = await operation()
  } catch (error) {
    if (isQuotaError(error)) throw new StorageFullError('The device is full', { cause: error })
    throw error
  }
  requestPersistenceAfterWrite()
  return result
}
