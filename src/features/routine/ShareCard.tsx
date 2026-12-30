import { Check, Copy } from 'lucide-react'
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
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
import { Card } from '../../ui/Card.tsx'
import { ChoiceGroup } from '../../ui/ChoiceGroup.tsx'

const durations = shareDurations.map((days) => ({
  value: `${days}` as const,
  label: days === 1 ? '1 day' : `${days} days`,
}))

/**
 * The link to the stored Routine, made before it is asked for. `link` is `undefined` until the first
 * one, and not `ready` while the one of the chosen days is being made.
 */
function useShareLink(routine: Routine, exercises: Exercise[], days: ShareDuration) {
  const [made, setMade] = useState<{ days: ShareDuration; link: ShareLink }>()
  // The day, followed while the card is open: the link of tomorrow lasts a day longer.
  const today = new Date(useNow(0)).toDateString()

  useEffect(() => {
    let current = true
    const address = `${window.location.origin}${paths.shared()}`
    void makeShareLink(address, routine, exercises, days, new Date(today)).then((link) => {
      if (current) setMade({ days, link })
    })
    return () => {
      current = false
    }
  }, [routine, exercises, days, today])

  return { link: made?.link, ready: made?.days === days }
}

export function ShareCard({
  routine,
  exercises,
  onKeyDown,
}: {
  /** As it is stored. */
  routine: Routine
  exercises: Exercise[]
  onKeyDown: (event: KeyboardEvent) => void
}) {
  const heading = useId()
  const [days, setDays] = useState<ShareDuration>(7)
  const { link, ready } = useShareLink(routine, exercises, days)
  const [copiedUrl, setCopiedUrl] = useState<string>()
  const [failed, setFailed] = useState(false)
  const copied = link !== undefined && copiedUrl === link.url

  const copy = async () => {
    if (!link || !ready) return
    setFailed(false)
    try {
      // Nothing is waited for first: some browsers then refuse the clipboard.
      await navigator.clipboard.writeText(link.url)
      setCopiedUrl(link.url)
    } catch {
      setFailed(true)
    }
  }

  return (
    <Card
      as="section"
      aria-labelledby={heading}
      className="flex flex-col gap-3 p-4"
      // Escape reaches it from the controls inside.
      onKeyDown={onKeyDown}
    >
      <Subheading className="text-lg font-bold">
        <span id={heading}>Share this routine</span>
      </Subheading>
      <p>Exercises, sets, weights and ladders go along. Your results and notes do not.</p>
      <ChoiceGroup
        legend="The link works for"
        showLegend
        choices={durations}
        value={`${days}`}
        onChange={(value) => {
          setDays(Number(value) as ShareDuration)
          setFailed(false)
        }}
      />
      <Button
        name={copied ? 'Copied' : 'Copy link'}
        Icon={copied ? Check : Copy}
        variant="primary"
        shape="wide"
        className="px-4"
        aria-disabled={!ready}
        onClick={() => void copy()}
      >
        {copied ? 'Copied' : 'Copy link'}
      </Button>
      <p role="status" className="sr-only">
        {copied ? 'Link copied' : ''}
      </p>
      {failed && <Alert>The link was not copied. Try again.</Alert>}
      {link && (
        <p className="text-sm text-muted">
          TrueBeta opens this link until {formatDay(link.lastDay)}. Anyone who has it can see the
          routine, and once added it stays theirs.
        </p>
      )}
    </Card>
  )
}
