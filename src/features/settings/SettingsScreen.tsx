import {
  CircleCheck,
  CircleDashed,
  Download,
  Flower2,
  Info,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  Sunset,
  type LucideIcon,
} from 'lucide-react'
import { useId, useRef, useState, type ReactNode } from 'react'
import {
  chooseMode,
  choosePalette,
  modes,
  palettes,
  useMode,
  usePalette,
  type Mode,
  type Palette,
} from '../../data/appearance.ts'
import { useExportFile } from '../../data/exportFile.ts'
import { formatDay } from '../../data/formatDay.ts'
import { useProgressHintsSwitch } from '../../data/progressHintsSwitch.ts'
import { useStorageProtection } from '../../data/storage.ts'
import { useTimerSignals } from '../../data/timerSignals.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import { ChoiceGroup } from '../../ui/ChoiceGroup.tsx'
import { ListLink } from '../../ui/ListLink.tsx'
import { Screen } from '../../domain-ui/Screen.tsx'
import { StatusLine } from '../../ui/StatusLine.tsx'
import { Switch } from '../../ui/Switch.tsx'
import { useDesktop } from '../../ui/useDesktop.ts'
import { useSave } from '../../ui/useSave.ts'
import { OpenBackup } from '../../domain-ui/OpenBackup.tsx'
import { AboutText } from './AboutText.tsx'
import { useOfflineReady } from './useOfflineReady.ts'
import { Card } from '../../ui/Card.tsx'
import { cardClass } from '../../ui/cardClass.ts'

export function SettingsScreen({ installSetting }: { installSetting: ReactNode }) {
  const offlineReady = useOfflineReady()
  const desktop = useDesktop()
  const version = <p className="text-center text-muted">TrueBeta {__APP_VERSION__}</p>
  return (
    // On desktop the sidebar leads to and from Settings, and About is beside it.
    <Screen
      title="Settings"
      {...(!desktop && { back: paths.home() })}
      aside={desktop && <About>{version}</About>}
    >
      <Card className="divide-y divide-edge">
        <StorageStatus />
        <Backup />
        {installSetting}
        {offlineReady ? (
          <StatusLine Icon={CircleCheck}>Works offline</StatusLine>
        ) : (
          <StatusLine Icon={CircleDashed}>Not ready for offline use</StatusLine>
        )}
        {!desktop && (
          <ListLink to={paths.about()}>
            <span className="flex items-center gap-3 font-bold">
              <Info aria-hidden className="size-6 shrink-0" />
              About this app
            </span>
          </ListLink>
        )}
      </Card>
      <Appearance />
      <TimerSignals />
      <ProgressHints />
      {!desktop && version}
    </Screen>
  )
}

function About({ children }: { children: ReactNode }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="font-bold">
        About this app
      </h2>
      <AboutText />
      {children}
    </section>
  )
}

const paletteChoices: Record<Palette, { label: string; Icon: LucideIcon }> = {
  sunset: { label: 'Sunset', Icon: Sunset },
  pastel: { label: 'Pastel', Icon: Flower2 },
}
const modeChoices: Record<Mode, { label: string; Icon: LucideIcon }> = {
  system: { label: 'System', Icon: Smartphone },
  light: { label: 'Light', Icon: Sun },
  dark: { label: 'Dark', Icon: Moon },
}

function Appearance() {
  const palette = usePalette()
  const mode = useMode()
  const headingId = useId()
  return (
    <section aria-labelledby={headingId}>
      <Card className="flex flex-col gap-3 p-4">
        <h2 id={headingId} className="font-bold">
          Appearance
        </h2>
        <ChoiceGroup
          stacked
          legend="Palette"
          choices={palettes.map((value) => ({ value, ...paletteChoices[value] }))}
          value={palette}
          onChange={choosePalette}
        />
        <ChoiceGroup
          stacked
          legend="Mode"
          choices={modes.map((value) => ({ value, ...modeChoices[value] }))}
          value={mode}
          onChange={chooseMode}
        />
      </Card>
    </section>
  )
}

function TimerSignals() {
  const [on, setOn] = useTimerSignals()
  return (
    <Switch
      className={cardClass()}
      label="Timer signals"
      explanation="A sound when a rest or hold is over. Also vibrates in some browsers."
      checked={on}
      onChange={setOn}
    />
  )
}

function ProgressHints() {
  const [on, setOn] = useProgressHintsSwitch()
  return (
    <Switch
      className={cardClass()}
      label="Progress hints"
      explanation="Says when it is time to go up, or to go a bit easier. You always choose yourself."
      checked={on}
      onChange={setOn}
    />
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
