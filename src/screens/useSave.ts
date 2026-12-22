import { useRef, useState } from 'react'
import { StorageFullError } from '../data/storage.ts'

/** Runs a write and turns a failure into a message for the athlete. */
export function useSave() {
  const [error, setError] = useState<string>()
  const busy = useRef(false)

  const save = async (write: () => Promise<void>) => {
    // A double tap must not store the same thing twice.
    if (busy.current) return
    busy.current = true
    setError(undefined)
    try {
      await write()
    } catch (failure) {
      setError(
        failure instanceof StorageFullError
          ? 'Your device is full, so this was not saved. Free up some space and try again.'
          : 'This was not saved. Try again.',
      )
    } finally {
      busy.current = false
    }
  }

  return { error, save }
}
