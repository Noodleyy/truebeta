import { Download, Merge, Replace, TriangleAlert, Upload } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { ExportFile } from '../data/exportFormat.ts'
import { formatDay } from '../data/formatDay.ts'
import {
  ImportError,
  mergeImportFile,
  previewMerge,
  readImportFile,
  replaceWithImportFile,
  type MergeCounts,
} from '../data/importFile.ts'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { ChoiceGroup } from '../ui/ChoiceGroup.tsx'
import { FileButton } from '../ui/FileButton.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { useSave } from '../ui/useSave.ts'
import { Card } from '../ui/Card.tsx'

interface Opened {
  file: ExportFile
  counts: MergeCounts
}

const countLabels = ['new', 'updated', 'deleted', 'unchanged'] as const

const choices = [
  { value: 'merge', label: 'Merge', Icon: Merge },
  { value: 'replace', label: 'Replace', Icon: Replace },
] as const

/** Picking an Export file, seeing what it will change, and importing it: Merge or Replace. */
export function OpenBackup({
  saveExport,
  onPick,
}: {
  saveExport: () => Promise<void>
  onPick?: () => void
}) {
  const [opened, setOpened] = useState<Opened>()
  const [fault, setFault] = useState<string>()
  const [done, setDone] = useState<string>()
  const buttonRef = useRef<HTMLButtonElement>(null)

  const read = async (chosen: File) => {
    setFault(undefined)
    setDone(undefined)
    try {
      const file = readImportFile(await chosen.text())
      setOpened({ file, counts: await previewMerge(file) })
    } catch (error) {
      setFault(
        error instanceof ImportError
          ? `Nothing was imported. ${error.message}`
          : 'The file could not be opened. Try again.',
      )
    }
  }

  return (
    <>
      <FileButton
        name="Open backup"
        inputName="Backup file"
        Icon={Upload}
        accept=".json,application/json"
        buttonRef={buttonRef}
        onFile={(file) => {
          onPick?.()
          void read(file)
        }}
      />
      <p role="status">{done}</p>
      {fault && <Alert>{fault}</Alert>}
      {opened && (
        <Sheet title="Open backup" fallbackFocus={buttonRef} onClose={() => setOpened(undefined)}>
          <Preview
            {...opened}
            saveExport={saveExport}
            onImported={(message) => {
              setOpened(undefined)
              setDone(message)
            }}
          />
        </Sheet>
      )}
    </>
  )
}

function Preview({
  file,
  counts,
  saveExport,
  onImported,
}: Opened & { saveExport: () => Promise<void>; onImported: (message: string) => void }) {
  const [choice, setChoice] = useState<(typeof choices)[number]['value']>('merge')
  return (
    <>
      <p>Backup of {formatDay(file.exportedAt)}</p>
      <ChoiceGroup legend="How to open it" choices={choices} value={choice} onChange={setChoice} />
      {choice === 'merge' ? (
        <MergeChoice file={file} counts={counts} onDone={() => onImported('Backup merged')} />
      ) : (
        <ReplaceChoice
          file={file}
          saveExport={saveExport}
          onDone={() => onImported('All data replaced')}
        />
      )}
    </>
  )
}

function MergeChoice({ file, counts, onDone }: Opened & { onDone: () => void }) {
  const { error, save } = useSave()
  return (
    <>
      <Card as="ul" className="px-4 py-2" tone="fill">
        {countLabels.map((label) => (
          <li key={label}>
            <span className="font-bold">{counts[label]}</span> {label}
          </li>
        ))}
      </Card>
      <Button
        name="Merge"
        Icon={Merge}
        variant="primary"
        onClick={() =>
          void save(() => mergeImportFile(file)).then((saved) => {
            if (saved) onDone()
          })
        }
      >
        Merge
      </Button>
      {error && <Alert>{error}</Alert>}
    </>
  )
}

/** The warning, the offer to save what is about to go (which may be skipped), and the Replace. */
function ReplaceChoice({
  file,
  saveExport,
  onDone,
}: {
  file: ExportFile
  saveExport: () => Promise<void>
  onDone: () => void
}) {
  const exporting = useSave()
  const replacing = useSave()
  const [exported, setExported] = useState(false)
  const warningId = useId()
  return (
    <>
      <p id={warningId} className="flex gap-3 font-bold text-danger">
        <TriangleAlert aria-hidden className="size-6 shrink-0" />
        Replace removes all data on this device. Only what is in this backup stays.
      </p>
      <Button
        name="Save current data"
        Icon={Download}
        onClick={() =>
          void exporting.save(saveExport).then((saved) => {
            if (saved) setExported(true)
          })
        }
      >
        Save current data
      </Button>
      <p role="status">
        {exported && 'Download started. Check that the file is in your downloads.'}
      </p>
      {exporting.error && <Alert>{exporting.error}</Alert>}
      <Button
        name="Replace"
        Icon={Replace}
        variant="danger"
        aria-describedby={warningId}
        onClick={() =>
          void replacing
            .save(() => replaceWithImportFile(file))
            .then((saved) => {
              if (saved) onDone()
            })
        }
      >
        Replace
      </Button>
      {replacing.error && <Alert>{replacing.error}</Alert>}
    </>
  )
}
