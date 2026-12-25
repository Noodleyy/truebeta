import { Download, X } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { useBackupNotice } from '../../data/backupNotice.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { Answer } from '../../ui/Answer.tsx'
import { useSave } from '../../ui/useSave.ts'
import { Card } from '../../ui/Card.tsx'

/**
 * Home never shows more than one card: the backup notice goes first, and the install card waits
 * until Home is free (docs/first-run-install-update.md).
 */
export function HomeCard({
  lastExport,
  saveExport,
  installCard,
}: {
  lastExport: number | undefined
  saveExport: () => Promise<void>
  installCard: ReactNode
}) {
  const notice = useBackupNotice(lastExport)
  const { error, save } = useSave()
  const [answer, setAnswer] = useState<string>()
  const warningId = useId()

  // It stays for this visit, so that the install card does not pop up in its place.
  if (answer) return <Answer>{answer}</Answer>
  // Not while loading: the install card would flash by.
  if (!notice) return null
  if (!notice.due) return installCard

  const saveBackup = () =>
    void save(saveExport).then((saved) => {
      if (saved) setAnswer('Download started. Check that the file is in your downloads.')
    })

  return (
    <Card className="flex flex-col gap-2 p-2 pl-4">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 font-bold">
          {notice.namesRisk
            ? 'Save a backup: this browser may clear your data when storage is full'
            : 'Time to save a backup'}
        </p>
        <IconButton
          name="Save backup"
          Icon={Download}
          variant="primary"
          aria-describedby={warningId}
          onClick={saveBackup}
        />
        <IconButton
          name="Dismiss"
          Icon={X}
          variant="quiet"
          onClick={() => {
            notice.dismiss()
            setAnswer('You can still save a backup from Settings.')
          }}
        />
      </div>
      <p id={warningId} className="text-muted">
        The backup file is not encrypted.
      </p>
      {error && <Alert>{error}</Alert>}
    </Card>
  )
}
