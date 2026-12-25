import { useRef, useState } from 'react'
import { StorageFullError } from '../data/storage.ts'

/** Runs a write and turns a failure into a message for the athlete. */
export function useSave() {
  const [error, setError] = useState<string>()
  const busy = useRef(false)

  /** For writes that may follow each other at once, such as typing. True when it succeeded. */
  const saveEach = async (write: () => Promise<void>) => {
    setError(undefined)
    try {
      await write()
      return true
    } catch (failure) {
      setError(
        failure instanceof StorageFullError
          ? 'Your device is full, so this was not saved. Free up some space and try again.'
          : 'This was not saved. Try again.',
      )
      return false
    }
  }

  /** True when the write succeeded. */
  const save = async (write: () => Promise<void>) => {
    // A double tap must not store the same thing twice.
    if (busy.current) return false
    busy.current = true
    try {
      return await saveEach(write)
    } finally {
      busy.current = false
    }
  }

  return { error, save, saveEach }
}
