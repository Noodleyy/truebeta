import { Merge, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ExportFile } from '../../data/exportFormat.ts'
import { formatDay } from '../../data/formatDay.ts'
import {
  ImportError,
  mergeImportFile,
  previewMerge,
  readImportFile,
  type MergeCounts,
} from '../../data/importFile.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import { FileButton } from '../../ui/FileButton.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useSave } from '../useSave.ts'

interface Opened {
  file: ExportFile
  counts: MergeCounts
}

const countLabels = ['new', 'updated', 'deleted', 'unchanged'] as const

/** Picking an Export file, seeing what it will change, and merging it. */
export function OpenBackup({ onPick }: { onPick?: () => void }) {
  const [opened, setOpened] = useState<Opened>()
  const [fault, setFault] = useState<string>()
  const [merged, setMerged] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const read = async (chosen: File) => {
    setFault(undefined)
    setMerged(false)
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
      <p role="status">{merged && 'Backup merged'}</p>
      {fault && <Alert>{fault}</Alert>}
      {opened && (
        <Sheet title="Open backup" fallbackFocus={buttonRef} onClose={() => setOpened(undefined)}>
          <Preview
            {...opened}
            onMerged={() => {
              setOpened(undefined)
              setMerged(true)
            }}
          />
        </Sheet>
      )}
    </>
  )
}

function Preview({ file, counts, onMerged }: Opened & { onMerged: () => void }) {
  const { error, save } = useSave()
  return (
    <>
      <p>Backup of {formatDay(file.exportedAt)}</p>
      <ul className="rounded-2xl bg-fill px-4 py-2">
        {countLabels.map((label) => (
          <li key={label}>
            <span className="font-bold">{counts[label]}</span> {label}
          </li>
        ))}
      </ul>
      <Button
        name="Merge"
        Icon={Merge}
        variant="primary"
        onClick={() =>
          void save(() => mergeImportFile(file)).then((saved) => {
            if (saved) onMerged()
          })
        }
      >
        Merge
      </Button>
      {error && <Alert>{error}</Alert>}
    </>
  )
}
