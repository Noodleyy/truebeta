import { CircleCheck, CircleDashed, Download, Info, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useId, useRef, useState, type ReactNode } from 'react'
import { useExportFile } from '../../data/exportFile.ts'
import { formatDay } from '../../data/formatDay.ts'
import { useStorageProtection } from '../../data/storage.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import { ListLink } from '../../ui/ListLink.tsx'
import { Screen } from '../../domain-ui/Screen.tsx'
import { StatusLine } from '../../ui/StatusLine.tsx'
import { useSave } from '../../ui/useSave.ts'
import { OpenBackup } from '../../domain-ui/OpenBackup.tsx'
import { useOfflineReady } from './useOfflineReady.ts'
import { Card } from '../../ui/Card.tsx'

export function SettingsScreen({ installSetting }: { installSetting: ReactNode }) {
  const offlineReady = useOfflineReady()
  return (
    <Screen title="Settings" back={paths.home()}>
      <Card className="divide-y divide-edge">
        <StorageStatus />
        <Backup />
        {installSetting}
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
      </Card>
      <p className="text-center text-muted">TrueBeta {__APP_VERSION__}</p>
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

function Backup() {
  const { lastExport, saveExport } = useExportFile()
  const { error, save } = useSave()
  const dateId = useId()
  const warningId = useId()
  return (
    <div className="flex flex-col items-start gap-2 p-4">
      <Button
        name="Save backup"
        Icon={Download}
        className="px-4"
        aria-describedby={`${dateId} ${warningId}`}
        onClick={() => void save(saveExport)}
      >
        Save backup
      </Button>
      <p id={dateId} role="status">
        {lastExport === undefined ? 'No backup made yet' : `Last backup: ${formatDay(lastExport)}`}
      </p>
      <p id={warningId} className="text-muted">
        The backup file is not encrypted.
      </p>
      {error && <Alert>{error}</Alert>}
      <OpenBackup saveExport={saveExport} />
    </div>
  )
}
