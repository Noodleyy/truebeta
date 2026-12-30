import { clsx } from 'clsx'
import { CalendarX, CircleArrowUp, House, Link2Off, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { addSharedRoutine, useAdding, type Adding } from '../../data/addShared.ts'
import { useIosFirstVisit } from '../../data/install.ts'
import type { Prescription } from '../../data/routines.ts'
import {
  readShareLink,
  type OpenedLink,
  type SharedExercise,
  type SharedRoutine,
} from '../../data/shareLink.ts'
import { isInstalled } from '../../data/storage.ts'
import { addedState } from '../../domain-ui/added.ts'
import { describeDose, describeRange, describeRestAndTempo } from '../../domain-ui/dose.ts'
import { RoutineBadge } from '../../domain-ui/RoutineBadge.tsx'
import { paths } from '../../domain-ui/routes.ts'
import { Screen, Subheading } from '../../domain-ui/Screen.tsx'
import { buttonClass } from '../../ui/buttonClass.ts'
import { Card } from '../../ui/Card.tsx'
import { useSave } from '../../ui/useSave.ts'
import { AddBar } from './AddBar.tsx'
import { Elsewhere } from './Elsewhere.tsx'
import { InstallSheet } from './InstallSheet.tsx'
import { UpdateForLink } from './UpdateForLink.tsx'

/** The page that a Share link leads to. Nothing is stored before the tap. */
export function SharedScreen({ installSteps }: { installSteps: ReactNode }) {
  const code = useLocation().hash.slice(1)
  const [read, setRead] = useState<{ code: string; link: OpenedLink }>()

  useEffect(() => {
    let current = true
    void readShareLink(code).then((link) => {
      if (current) setRead({ code, link })
    })
    return () => {
      current = false
    }
  }, [code])

  // Nothing of the link before this one.
  if (read?.code !== code) return null
  if ('problem' in read.link) {
    const problem = <Problem {...problems[read.link.problem]} />
    if (read.link.problem !== 'newer') return problem
    return <UpdateForLink key={code} code={code} fallback={problem} />
  }
  return <Shared routine={read.link.shared} installSteps={installSteps} />
}

const problems = {
  damaged: {
    Icon: Link2Off,
    title: 'This link is not complete',
    text: 'A part of it is missing. Copy the whole link again, or ask for a new one.',
  },
  expired: {
    Icon: CalendarX,
    title: 'This link has expired',
    text: 'Ask the person who sent it for a new one.',
  },
  newer: {
    Icon: CircleArrowUp,
    title: 'This link needs a newer TrueBeta',
    text: 'Updating did not work just now. Connect to the internet and open the link again.',
  },
}

function Problem({ Icon, title, text }: { Icon: LucideIcon; title: string; text: string }) {
  return (
    <Screen title={title}>
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <Icon aria-hidden className="size-16 text-muted" />
        <p>{text}</p>
        <Link to={paths.home()} className={clsx(buttonClass('primary', 'wide'), 'px-6')}>
          <House aria-hidden className="size-6" />
          Go to Home
        </Link>
      </div>
    </Screen>
  )
}

function Shared({ routine, installSteps }: { routine: SharedRoutine; installSteps: ReactNode }) {
  const navigate = useNavigate()
  const current = useAdding(routine)
  // As it was at the tap, so that the page does not change while what it says is being stored.
  const [tapped, setTapped] = useState<Adding>()
  const { error, save } = useSave()
  // Whether adding asks to install first.
  const { asking, skip } = useIosFirstVisit()
  const [sheetOpen, setSheetOpen] = useState(false)
  const adding = tapped ?? current
  if (!adding) return null

  const add = (onAdded?: () => void) =>
    void save(async () => {
      setTapped(adding)
      let name
      try {
        name = await addSharedRoutine(routine)
      } catch (failure) {
        setTapped(undefined)
        throw failure
      }
      onAdded?.()
      // In the place of this page, so that Back does not offer to add it again.
      await navigate(paths.home(), { replace: true, state: addedState(name) })
    })

  return (
    <Screen title="Shared routine" colour={routine.colour}>
      {adding.withoutData && (
        <p>
          TrueBeta is a free tracker for climbing training. It works in your browser, without an
          account.
        </p>
      )}
      <div className="flex items-center gap-3">
        <RoutineBadge icon={routine.icon} colour={routine.colour} />
        <Subheading className="min-w-0 text-xl font-bold break-words">{routine.name}</Subheading>
      </div>
      {adding.name !== routine.name && (
        <p className="break-words">
          You already have a routine “{routine.name}”. This one is added as <b>{adding.name}</b>.
        </p>
      )}
      <Card as="ul" aria-label="Exercises" className="divide-y divide-edge">
        {routine.prescriptions.map((prescription) => (
          <Row
            key={prescription.id}
            prescription={prescription}
            exercise={routine.exercises.find((each) => each.id === prescription.exerciseId)!}
          />
        ))}
      </Card>
      {/* The sheet has this. */}
      {adding.withoutData && !isInstalled() && !asking && <Elsewhere />}
      <AddBar error={error} onAdd={asking ? () => setSheetOpen(true) : () => add()} />
      {sheetOpen && (
        <InstallSheet
          steps={installSteps}
          onClose={() => setSheetOpen(false)}
          onAdd={() => {
            setSheetOpen(false)
            // Kept once it is added, so that the page does not change while it is stored.
            add(skip)
          }}
        />
      )}
    </Screen>
  )
}

function Row({ prescription, exercise }: { prescription: Prescription; exercise: SharedExercise }) {
  const { addedWeight } = prescription
  const more = [
    addedWeight && `+${describeRange(addedWeight)} kg`,
    describeRestAndTempo(prescription),
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <li className="flex flex-col px-4 py-3 break-words">
      <span className="font-bold">{exercise.name}</span>
      <span className="text-muted">{describeDose(prescription, exercise)}</span>
      {more && <span className="text-muted">{more}</span>}
      {exercise.ladder && (
        <span className="text-sm text-muted">
          Ladder: {exercise.ladder.map((step) => step.name).join(' → ')}
        </span>
      )}
    </li>
  )
}
