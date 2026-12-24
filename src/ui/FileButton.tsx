import type { LucideIcon } from 'lucide-react'
import { useRef, type RefObject } from 'react'
import { Button } from './Button.tsx'

/** A button that opens the device's file picker. */
export function FileButton({
  name,
  inputName,
  Icon,
  accept,
  onFile,
  buttonRef,
}: {
  name: string
  /** Names the file input behind the button. */
  inputName: string
  Icon: LucideIcon
  accept: string
  onFile: (file: File) => void
  buttonRef?: RefObject<HTMLButtonElement | null>
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <Button
        ref={buttonRef}
        name={name}
        Icon={Icon}
        className="px-4"
        onClick={() => inputRef.current?.click()}
      >
        {name}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        aria-label={inputName}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          // So that picking the same file again is a change again.
          event.target.value = ''
          if (file) onFile(file)
        }}
      />
    </>
  )
}
