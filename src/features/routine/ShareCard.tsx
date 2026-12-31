import { Check, Copy, Save, Share2 } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { Exercise } from '../../data/exercises.ts'
import { formatDay } from '../../data/formatDay.ts'
import type { Routine } from '../../data/routines.ts'
import {
  makeShareLink,
  shareDurations,
  type ShareDuration,
  type ShareLink,
} from '../../data/shareLink.ts'
import { useNow } from '../../data/useNow.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Subheading } from '../../domain-ui/Screen.tsx'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import { usePlanOf } from '../../prototype136/state.ts'
import { Card } from '../../ui/Card.tsx'
import { ChoiceGroup } from '../../ui/ChoiceGroup.tsx'

const durations = shareDurations.map((days) => ({
  value: `${days}` as const,
  label: days === 1 ? '1 day' : `${days} days`,
}))

/**
 * The link to the stored Routine, made before it is asked for. `link` is `undefined` until the first
 * one, and not `ready` while the one of what is chosen and stored now is being made.
 */
function useShareLink(routine: Routine, exercises: Exercise[], days: ShareDuration) {
  const [made, setMade] = useState<{
    routine: Routine
    exercises: Exercise[]
    days: ShareDuration
    link: ShareLink
  }>()
  // The day, followed while the card is open: the link of tomorrow lasts a day longer.
  const today = new Date(useNow(0)).toDateString()

  useEffect(() => {
    let current = true
    const address = `${window.location.origin}${paths.shared()}`
    void makeShareLink(address, routine, exercises, days, new Date(today)).then((link) => {
      if (current) setMade({ routine, exercises, days, link })
    })
    return () => {
      current = false
    }
  }, [routine, exercises, days, today])

  const ready = made?.routine === routine && made.exercises === exercises && made.days === days
  return { link: made?.link, ready }
}

export function ShareCard({
  routine,
  exercises,
  unsaved,
  onSave,
  onKeyDown,
}: {
  /** As it is stored. */
  routine: Routine
  exercises: Exercise[]
  /** Whether the draft differs from what is stored. */
  unsaved: boolean
  /** Saves the draft, and calls `saved` unless that was refused or failed. */
  onSave: (saved: () => void) => Promise<void>
  onKeyDown: (event: KeyboardEvent) => void
}) {
  const heading = useId()
  const plan = usePlanOf(routine.id)
  const card = useRef<HTMLElement>(null)
  const [days, setDays] = useState<ShareDuration>(7)
  const { link, ready } = useShareLink(routine, exercises, days)
  const [copiedUrl, setCopiedUrl] = useState<string>()
  const [failure, setFailure] = useState<string>()
  const copied = link !== undefined && copiedUrl === link.url
  const copy = async () => {
    if (!link || !ready) return
    setFailure(undefined)
    try {
      // Nothing is waited for first: some browsers then refuse the clipboard.
      await navigator.clipboard.writeText(link.url)
      setCopiedUrl(link.url)
    } catch {
      setFailure('The link was not copied. Try again.')
    }
  }

  const send = async () => {
    if (!link || !ready) return
    setFailure(undefined)
    try {
      // As `text`, and nothing but the link: a message belongs in the chat.
      await navigator.share({ text: link.url })
    } catch (error) {
      // Cancelled, or the share menu is open already.
      const quiet = ['AbortError', 'InvalidStateError']
      if (error instanceof DOMException && quiet.includes(error.name)) return
      setFailure('The link was not shared. Try again.')
    }
  }

  const reason = () => {
    if (!routine.prescriptions.some((each) => exercises.some(({ id }) => id === each.exerciseId))) {
      return 'This routine has no exercises yet. Add one first.'
    }
    if (link?.tooLong) {
      return 'This routine is too big for a link. Shorter names or fewer exercises make it fit.'
    }
  }

  const choices = () => {
    const hasShareMenu = typeof navigator.share === 'function'
    return (
      <>
        <p>Exercises, sets, weights and ladders go along. Your results and notes do not.</p>
        {plan && <p>Only the sets of week 1 go along, not those of the other weeks.</p>}
        <ChoiceGroup
          legend="The link works for"
          showLegend
          choices={durations}
          value={`${days}`}
          onChange={(value) => {
            setDays(Number(value) as ShareDuration)
            setFailure(undefined)
          }}
        />
        <div className="flex flex-wrap gap-2">
          {hasShareMenu && (
            <Button
              name="Share link"
              Icon={Share2}
              variant="primary"
              shape="wide"
              className="flex-1 px-4"
              aria-disabled={!ready}
              onClick={() => void send()}
            >
              Share link
            </Button>
          )}
          <Button
            name={copied ? 'Copied' : 'Copy link'}
            Icon={copied ? Check : Copy}
            variant={hasShareMenu ? 'secondary' : 'primary'}
            shape="wide"
            className="flex-1 px-4"
            aria-disabled={!ready}
            onClick={() => void copy()}
          >
            {copied ? 'Copied' : 'Copy link'}
          </Button>
        </div>
        <p role="status" className="sr-only">
          {copied ? 'Link copied' : ''}
        </p>
        {failure && <Alert>{failure}</Alert>}
        {link && (
          <p className="text-sm text-muted">
            TrueBeta opens this link until {formatDay(link.lastDay)}. Anyone who has it can see the
            routine, and once added it stays theirs.
          </p>
        )}
      </>
    )
  }

  const content = () => {
    if (unsaved) {
      return (
        <>
          <p>You changed this routine. Save it first, so that the link holds what you see.</p>
          <Button
            name="Save and go on"
            Icon={Save}
            variant="primary"
            shape="wide"
            className="px-4"
            // The button goes once it has worked, so the card takes the focus.
            onClick={() => void onSave(() => card.current?.focus())}
          >
            Save and go on
          </Button>
        </>
      )
    }
    const why = reason()
    return why ? <p className="font-bold">{why}</p> : choices()
  }

  return (
    <Card
      as="section"
      ref={card}
      tabIndex={-1}
      aria-labelledby={heading}
      className="flex flex-col gap-3 p-4"
      // Escape reaches it from the controls inside.
      onKeyDown={onKeyDown}
    >
      <Subheading className="text-lg font-bold">
        <span id={heading}>Share this routine</span>
      </Subheading>
      {content()}
    </Card>
  )
}
