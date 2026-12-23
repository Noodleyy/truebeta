import { CircleCheck, CircleDashed, Info, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useRef, useState } from 'react'
import { useStorageProtection } from '../../data/storage.ts'
import { paths } from '../../routes.ts'
import { Button } from '../../ui/Button.tsx'
import { ListLink } from '../../ui/ListLink.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { StatusLine } from '../../ui/StatusLine.tsx'
import { useOfflineReady } from './useOfflineReady.ts'

export function SettingsScreen() {
  const offlineReady = useOfflineReady()
  return (
    <Screen title="Settings" back={paths.home()}>
      <div className="divide-y divide-edge rounded-2xl bg-card">
        <StorageStatus />
        {offlineReady ? (
          <StatusLine Icon={CircleCheck}>Works offline</StatusLine>
        ) : (
          <StatusLine Icon={CircleDashed}>Not ready for offline use</StatusLine>
        )}
        <ListLink to={paths.about()}>
          <span className="flex items-center gap-3 font-bold">
            <Info aria-hidden className="size-6 shrink-0" />
            About this app
          </span>
        </ListLink>
      </div>
    </Screen>
  )
}

function StorageStatus() {
  const { isProtected, askAgain } = useStorageProtection()
  const [refused, setRefused] = useState(false)
  const statusRef = useRef<HTMLDivElement>(null)

  const ask = async () => {
    setRefused(false)
    if (await askAgain()) {
      // The button goes away, and would take the focus with it.
      statusRef.current?.focus()
    } else setRefused(true)
  }

  if (isProtected === undefined) return null
  return (
    <div ref={statusRef} tabIndex={-1} className="-outline-offset-2">
      {isProtected ? (
        <StatusLine Icon={ShieldCheck}>Your data is protected on this device</StatusLine>
      ) : (
        <>
          <StatusLine Icon={ShieldAlert}>
            This browser may clear your data when storage is full
          </StatusLine>
          <div className="flex flex-col items-start gap-2 px-4 pb-4">
            <Button name="Ask again" Icon={ShieldCheck} className="px-4" onClick={() => void ask()}>
              Ask again
            </Button>
            <p role="status" className="text-muted">
              {refused && 'The browser said no. You can try again later.'}
            </p>
          </div>
        </>
      )}
    </div>
  )
}
