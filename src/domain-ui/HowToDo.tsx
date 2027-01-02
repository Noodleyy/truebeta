import { Info } from 'lucide-react'
import { useState } from 'react'
import type { Stretch } from '../data/stretches.ts'
import { IconButton } from '../ui/Button.tsx'
import { Sheet } from '../ui/Sheet.tsx'

/** The i icon of a stretch, and the sheet that explains it. */
export function HowToDo({ stretch }: { stretch: Stretch }) {
  const [open, setOpen] = useState(false)
  return (
    // A box of its own, so that the hold shape of its neighbours stays.
    <div className="flex shrink-0">
      <IconButton
        name={`How to do ${stretch.name}`}
        Icon={Info}
        variant="quiet"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      />
      {open && (
        <Sheet title={stretch.name} onClose={() => setOpen(false)}>
          <p>{stretch.sentence}</p>
          <div className="flex flex-col gap-1">
            <Labelled label="Stretches">{stretch.stretched}</Labelled>
            <Labelled label="Works">{stretch.working}</Labelled>
            <Labelled label="You need">{stretch.need}</Labelled>
          </div>
          <ol className="flex list-decimal flex-col gap-2 pl-6">
            {stretch.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <Labelled label="Good to know">{stretch.goodToKnow}</Labelled>
          <p>{stretch.whenReady}</p>
        </Sheet>
      )}
    </div>
  )
}

const Labelled = ({ label, children }: { label: string; children: string }) => (
  <p>
    <b>{label}:</b> {children}
  </p>
)
