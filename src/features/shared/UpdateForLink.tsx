// A link from a newer version: the app looks for that version, lets it take over as on Home, and
// reads the link again after the reload (docs/share-link.md).
import { useEffect, useState, type ReactNode } from 'react'
import { Screen } from '../../domain-ui/Screen.tsx'
import { useApplyUpdate } from '../../ui/useApplyUpdate.ts'

const giveUpAfterMs = 15_000

/** Kept for as long as the tab is, so also across a reload. */
const reloadedFor = (code: string) => `reloadedForLink:${code}`

/** Not when it could not take over, or has reloaded this tab for this link before. */
function mayLook(code: string) {
  if (!navigator.serviceWorker || !navigator.locks || !navigator.onLine) return false
  try {
    return sessionStorage.getItem(reloadedFor(code)) === null
  } catch {
    // Without web storage it could not tell, and might reload for ever.
    return false
  }
}

/**
 * Says that it is looking for an update, and shows `fallback` once it has given up. One instance is
 * for one code.
 */
export function UpdateForLink({ code, fallback }: { code: string; fallback: ReactNode }) {
  const [phase, setPhase] = useState<'checking' | 'taking over' | 'gave up'>(() =>
    mayLook(code) ? 'checking' : 'gave up',
  )

  // Every takeover reloads the tab. This also counts one that another tab asked for.
  useEffect(() => {
    const { serviceWorker } = navigator
    if (!serviceWorker) return
    const remember = () => {
      try {
        sessionStorage.setItem(reloadedFor(code), 'yes')
      } catch {
        // Full. A second reload would take yet another version.
      }
    }
    serviceWorker.addEventListener('controllerchange', remember)
    return () => serviceWorker.removeEventListener('controllerchange', remember)
  }, [code])

  useEffect(() => {
    if (!mayLook(code)) return
    let current = true
    const giveUp = () => {
      current = false
      setPhase('gave up')
    }
    const timer = window.setTimeout(giveUp, giveUpAfterMs)
    const look = async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      // Without an active worker there is nothing that an update could take over from.
      if (!registration?.active) return giveUp()
      // It may fail with a version already waiting.
      await registration.update().catch(() => {})
      if (!current) return
      if (registration.installing || registration.waiting) setPhase('taking over')
      else giveUp()
    }
    void look().catch(giveUp)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [code])

  if (phase === 'gave up') return fallback
  return <LookingForUpdate takeOver={phase === 'taking over'} />
}

/** Lets the new version take over, which waits for as long as any tab is busy. */
function TakeOver() {
  useApplyUpdate()
  return null
}

function LookingForUpdate({ takeOver }: { takeOver: boolean }) {
  return (
    <Screen title="Shared routine">
      {takeOver && <TakeOver />}
      <p role="status" className="py-8 text-center">
        Looking for an update…
      </p>
    </Screen>
  )
}
