/* eslint-disable */
// PROTOTYPE for ticket 93, throwaway. Three pages for a received Routine.
import { CalendarX, Copy, House, Link2Off, Plus, RefreshCw, X, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useExercises } from '../data/exercises.ts'
import { useRoutines, type Routine } from '../data/routines.ts'
import { RoutineBadge } from '../domain-ui/RoutineBadge.tsx'
import { Screen } from '../domain-ui/Screen.tsx'
import { IosInstallSteps } from '../features/install/InstallSteps.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { IconLink } from '../ui/IconLink.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import {
  addShared,
  freeName,
  matchExercises,
  openCode,
  type Match,
  type Opened,
  type Shared,
} from './link.ts'
import { Ladder, PlanLines } from './Plan.tsx'
import { usePrototype } from './state.ts'

export function ReceiveScreen() {
  const { hash } = useLocation()
  const [opened, setOpened] = useState<Opened>()
  const exercises = useExercises()
  const routines = useRoutines()
  useEffect(() => {
    setOpened(undefined)
    void openCode(hash.slice(1)).then(setOpened)
  }, [hash])
  if (!opened || !exercises || !routines) return null
  if ('problem' in opened) return <Problem kind={opened.problem} />
  return (
    <Received
      key={hash}
      shared={opened.shared}
      matches={matchExercises(opened.shared, exercises)}
      routines={routines}
      visitor={exercises.length === 0 && routines.length === 0}
    />
  )
}

const problems: Record<string, { Icon: LucideIcon; title: string; text: string }> = {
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
    Icon: RefreshCw,
    title: 'This link needs a newer TrueBeta',
    text: 'Updating did not work just now. Connect to the internet and open the link again.',
  },
}

function Problem({ kind }: { kind: 'damaged' | 'expired' | 'newer' }) {
  const { Icon, title, text } = problems[kind]!
  const navigate = useNavigate()
  return (
    <Screen title={title}>
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <Icon aria-hidden className="size-16 text-muted" />
        <p>{text}</p>
        <Button
          name="Go to Home"
          Icon={House}
          variant="primary"
          className="px-6"
          onClick={() => void navigate('/')}
        >
          Go to Home
        </Button>
      </div>
    </Screen>
  )
}

interface PageProps {
  shared: Shared
  matches: Match[]
  /** The name it gets, when the athlete has one with this name. */
  numbered: string | undefined
  visitor: boolean
  addButton: ReactNode
  elsewhere: ReactNode
}

function Received({
  shared,
  matches,
  routines,
  visitor,
}: {
  shared: Shared
  matches: Match[]
  routines: Routine[]
  visitor: boolean
}) {
  const { receive, ios } = usePrototype()
  const navigate = useNavigate()
  const [installing, setInstalling] = useState(false)
  const [busy, setBusy] = useState(false)
  // Kept, so that nothing on the page changes while it is being added.
  const [first] = useState({ matches, visitor, name: freeName(shared.name, routines) })
  const add = () => {
    if (busy) return
    setBusy(true)
    void addShared(shared).then((name) => navigate('/', { replace: true, state: { added: name } }))
  }
  const Page = { A: PlainList, B: Apart, C: Cover }[receive] ?? PlainList
  return (
    <>
      <Page
        shared={shared}
        matches={first.matches}
        visitor={first.visitor}
        numbered={first.name === shared.name ? undefined : first.name}
        addButton={
          <Button
            name="Add to my routines"
            Icon={Plus}
            variant="routine"
            className="w-full px-4"
            onClick={() => (ios ? setInstalling(true) : add())}
          >
            Add to my routines
          </Button>
        }
        elsewhere={first.visitor && !ios && <Elsewhere />}
      />
      {installing && (
        <Sheet title="Install the app first" onClose={() => setInstalling(false)}>
          <CopyThis word="1. Copy this link" />
          <IosInstallSteps />
          <p>Then choose “Paste a link” in the app.</p>
          <Button
            name="Add without installing"
            Icon={Plus}
            variant="quiet"
            className="self-center px-4 text-sm"
            onClick={add}
          >
            Add without installing
          </Button>
        </Sheet>
      )}
    </>
  )
}

function CopyThis({ word }: { word: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      name={word}
      Icon={Copy}
      className="px-4"
      onClick={() => void navigator.clipboard.writeText(location.href).then(() => setCopied(true))}
    >
      {copied ? 'Copied' : word}
    </Button>
  )
}

function Elsewhere() {
  return (
    <div className="flex flex-col items-center gap-2 text-center text-sm text-muted">
      <p>Already use TrueBeta somewhere else? Copy the link and paste it there.</p>
      <CopyThis word="Copy link" />
    </div>
  )
}

const About = () => (
  <p>
    TrueBeta is a free tracker for climbing training. It works in your browser, without an account.
  </p>
)
const Numbered = ({ name, numbered }: { name: string; numbered: string }) => (
  <p>
    You already have a routine “{name}”. This one is added as <b>{numbered}</b>.
  </p>
)
const Tag = ({ own }: { own: boolean }) => (
  <span
    className={`shrink-0 rounded-hold-wide px-2 py-0.5 text-sm font-bold ${own ? 'bg-fill' : 'border border-edge'}`}
  >
    {own ? 'Yours' : 'New'}
  </span>
)
const Notes = ({ notes }: { notes: string[] }) =>
  notes.map((note) => (
    <span key={note} className="text-sm font-bold">
      {note}
    </span>
  ))
/** Stays in view above the tabs. */
const Bottom = ({ children }: { children: ReactNode }) => (
  <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] lg:bottom-5">
    {children}
  </div>
)

/** Variant A: in the order of the Routine, with a tag on each Exercise. The button stays in view. */
function PlainList({ shared, matches, numbered, visitor, addButton, elsewhere }: PageProps) {
  return (
    <Screen title="Shared routine" colour={shared.colour}>
      {visitor && <About />}
      <div className="flex items-center gap-3">
        <RoutineBadge icon={shared.icon} colour={shared.colour} />
        <h2 className="min-w-0 text-xl font-bold break-words">{shared.name}</h2>
      </div>
      {numbered && <Numbered name={shared.name} numbered={numbered} />}
      <Card as="ul" aria-label="Exercises" className="divide-y divide-edge">
        {shared.prescriptions.map((plan) => {
          const { theirs, own, notes } = matches.find((m) => m.theirs.id === plan.exerciseId)!
          return (
            <li key={plan.id} className="flex flex-col px-4 py-3">
              <span className="flex items-start justify-between gap-2">
                <span className="min-w-0 font-bold break-words">{theirs.name}</span>
                {!visitor && <Tag own={!!own} />}
              </span>
              <PlanLines plan={plan} exercise={theirs} />
              {!own && <Ladder exercise={theirs} />}
              <Notes notes={notes} />
            </li>
          )
        })}
      </Card>
      <Bottom>{addButton}</Bottom>
      {elsewhere}
    </Screen>
  )
}

/** Variant B: first the plan, short, then what adding does to the athlete's own Exercises. */
function Apart({ shared, matches, numbered, visitor, addButton, elsewhere }: PageProps) {
  const fresh = matches.filter((m) => !m.own)
  const yours = matches.filter((m) => m.own)
  const group = (title: string, which: Match[]) =>
    which.length > 0 && (
      <section className="flex flex-col gap-2">
        <h2 className="font-bold">{title}</h2>
        <Card as="ul" className="divide-y divide-edge">
          {which.map(({ theirs, own, notes }) => (
            <li key={theirs.id} className="flex flex-col px-4 py-3">
              <span className="font-bold break-words">{theirs.name}</span>
              {shared.prescriptions
                .filter((p) => p.exerciseId === theirs.id)
                .map((plan) => (
                  <PlanLines key={plan.id} plan={plan} exercise={theirs} />
                ))}
              {!own && <Ladder exercise={theirs} />}
              <Notes notes={notes} />
            </li>
          ))}
        </Card>
      </section>
    )
  return (
    <Screen
      title={shared.name}
      colour={shared.colour}
      action={<RoutineBadge icon={shared.icon} colour={shared.colour} />}
    >
      {visitor ? (
        <About />
      ) : (
        <p>
          Someone shared this routine. You have {yours.length} of its {matches.length} exercises
          already.
        </p>
      )}
      {numbered && <Numbered name={shared.name} numbered={numbered} />}
      {addButton}
      {elsewhere}
      {group(visitor ? 'Exercises' : 'New for you', fresh)}
      {group('You already have', yours)}
    </Screen>
  )
}

/** Variant C: a page of its own, without the tabs: a cover with the button, and the plan below it. */
function Cover({ shared, matches, numbered, visitor, addButton, elsewhere }: PageProps) {
  const changes = matches.filter((m) => m.notes.length > 0)
  const fresh = matches.filter((m) => !m.own).length
  return (
    <Screen
      title="TrueBeta"
      colour={shared.colour}
      action={<IconLink to="/" name={visitor ? 'Go to the app' : 'Close'} Icon={X} />}
    >
      <Card className="flex flex-col items-center gap-3 p-6 text-center">
        <span className="scale-150 p-3">
          <RoutineBadge icon={shared.icon} colour={shared.colour} />
        </span>
        <h2 className="text-3xl font-bold break-words">{shared.name}</h2>
        <p className="text-muted">
          {matches.length} exercises{!visitor && fresh > 0 && `, ${fresh} new for you`}
        </p>
        {numbered && <Numbered name={shared.name} numbered={numbered} />}
        {addButton}
        {visitor && <About />}
      </Card>
      {elsewhere}
      {!visitor && changes.length > 0 && (
        <Card as="details" className="group">
          <summary className="flex min-h-14 cursor-pointer items-center px-4 font-bold">
            What changes in your exercises ({changes.length})
          </summary>
          <ul className="flex flex-col gap-2 px-4 pb-4">
            {changes.map(({ theirs, notes }) => (
              <li key={theirs.id}>
                <b>{theirs.name}</b>: {notes.join('. ')}.
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card as="ol" aria-label="Exercises" className="divide-y divide-edge">
        {shared.prescriptions.map((plan, i) => {
          const { theirs } = matches.find((m) => m.theirs.id === plan.exerciseId)!
          return (
            <li key={plan.id} className="flex gap-3 px-4 py-3">
              <span className="w-5 shrink-0 text-lg font-bold text-muted">{i + 1}</span>
              <span className="flex min-w-0 flex-col">
                <span className="font-bold break-words">{theirs.name}</span>
                <PlanLines plan={plan} exercise={theirs} />
                <Ladder exercise={theirs} />
              </span>
            </li>
          )
        })}
      </Card>
    </Screen>
  )
}
