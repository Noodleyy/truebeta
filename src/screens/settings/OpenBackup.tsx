import { Merge, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ExportFile } from '../../data/exportFormat.ts'
import {
  ImportError,
  mergeImportFile,
  previewMerge,
  readImportFile,
  type MergeCounts,
} from '../../data/importFile.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useSave } from '../useSave.ts'
import { backupDate } from './backupDate.ts'

interface Opened {
  file: ExportFile
  counts: MergeCounts
}

const countLabels = ['new', 'updated', 'deleted', 'unchanged'] as const

/** Picking an Export file, seeing what it will change, and merging it. */
export function OpenBackup() {
  const [opened, setOpened] = useState<Opened>()
  const [fault, setFault] = useState<string>()
  const [merged, setMerged] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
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
      <Button
        ref={buttonRef}
        name="Open backup"
        Icon={Upload}
        className="px-4"
        onClick={() => inputRef.current?.click()}
      >
        Open backup
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        aria-label="Backup file"
        hidden
        onChange={(event) => {
          const chosen = event.target.files?.[0]
          // So that picking the same file again is a change again.
          event.target.value = ''
          if (chosen) void read(chosen)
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
      <p>Backup of {backupDate.format(file.exportedAt)}</p>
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
