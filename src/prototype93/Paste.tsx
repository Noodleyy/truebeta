/* eslint-disable */
// PROTOTYPE for ticket 93, throwaway. The field to paste a link in, and where it is.
import { ClipboardPaste, Link2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { ListRow } from '../ui/ListRow.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { TextField } from '../ui/TextField.tsx'
import { codeIn } from './link.ts'

function PasteField() {
  const navigate = useNavigate()
  const [wrong, setWrong] = useState(false)
  const [text, setText] = useState('')
  const take = (pasted: string) => {
    setText(pasted)
    const code = codeIn(pasted)
    if (code) void navigate(`/shared#${code}`)
    else setWrong(pasted.trim() !== '')
  }
  return (
    <>
      <TextField
        label="Link to a shared routine"
        value={text}
        placeholder="https://…"
        inputMode="url"
        onChange={(event) => take(event.target.value)}
      />
      {wrong && <Alert>This is not a link to a TrueBeta routine.</Alert>}
      {'readText' in navigator.clipboard && (
        <Button
          name="Paste"
          Icon={ClipboardPaste}
          variant="primary"
          className="px-4"
          onClick={() => void navigator.clipboard.readText().then(take, () => {})}
        >
          Paste
        </Button>
      )}
    </>
  )
}

function PasteSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Paste a link" onClose={onClose}>
      <p>Did someone share a routine with you? You see it first, before anything is added.</p>
      <PasteField />
    </Sheet>
  )
}

/** Variant A: beside "New routine" on Home. */
export function PasteOnHome() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button name="Paste a link" Icon={Link2} wordOnDesktop onClick={() => setOpen(true)} />
      {open && <PasteSheet onClose={() => setOpen(false)} />}
    </>
  )
}

/** Variant B: at the top of a new Routine that is still empty. */
export function PasteInNewRoutine() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        name="Paste a shared routine"
        Icon={Link2}
        shape="wide"
        className="px-4"
        onClick={() => setOpen(true)}
      >
        Paste a shared routine
      </Button>
      {open && <PasteSheet onClose={() => setOpen(false)} />}
    </>
  )
}

/** Variant C: a row in Settings. */
export function PasteInSettings() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <ListRow onClick={() => setOpen(true)}>
        <span className="flex items-center gap-3 font-bold">
          <Link2 aria-hidden className="size-6 shrink-0" />
          Paste a link to a routine
        </span>
      </ListRow>
      {open && <PasteSheet onClose={() => setOpen(false)} />}
    </>
  )
}
