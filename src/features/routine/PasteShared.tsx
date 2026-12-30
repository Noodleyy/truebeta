import { ClipboardPaste, Link2 } from 'lucide-react'
import { useState, type ClipboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { findShareCode } from '../../data/shareLink.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { TextField } from '../../ui/TextField.tsx'

/** For a Share link that opened in the wrong browser, or that sits in a chat message. */
export function PasteShared() {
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
      {open && (
        <Sheet title="Paste a link" onClose={() => setOpen(false)}>
          <p>Did someone share a routine with you? You see it first, before anything is added.</p>
          <PasteField />
        </Sheet>
      )}
    </>
  )
}

function PasteField() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [wrong, setWrong] = useState(false)
  // Missing in some browsers, though TypeScript says otherwise.
  const clipboard = navigator.clipboard as Partial<Clipboard> | undefined

  /** Goes to the Shared Routine of the link in it, and tells whether there was one. */
  const follow = (pasted: string) => {
    const code = findShareCode(pasted)
    if (code) void navigate(`${paths.shared()}#${code}`)
    return code !== undefined
  }

  const take = (pasted: string) => {
    setText(pasted)
    setWrong(!follow(pasted))
  }

  // From the clipboard itself: the field drops the line breaks of a message, or all after the first.
  const onPaste = (event: ClipboardEvent) => {
    if (follow(event.clipboardData.getData('text'))) event.preventDefault()
  }

  return (
    <>
      <TextField
        label="Link to a shared routine"
        value={text}
        placeholder="https://…"
        inputMode="url"
        onPaste={onPaste}
        onChange={(event) => {
          take(event.target.value)
          // An emptied field has nothing wrong in it.
          if (!event.target.value.trim()) setWrong(false)
        }}
      />
      {wrong && <Alert>This is not a link to a TrueBeta routine.</Alert>}
      {clipboard?.readText && (
        <Button
          name="Paste"
          Icon={ClipboardPaste}
          variant="primary"
          shape="wide"
          className="px-4"
          // A refusal leaves the field to paste in by hand.
          onClick={() => void navigator.clipboard.readText().then(take, () => {})}
        >
          Paste
        </Button>
      )}
    </>
  )
}
