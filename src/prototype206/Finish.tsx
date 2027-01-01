// PROTOTYPE for ticket 206, throwaway. What stands at the end in every variant: what saving does, the
// safety block and the button.
import { Check, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { already, link, optionWith, partName, parts, save, useMaking, variant } from './plan.ts'

export function Safety() {
  return (
    <ul className="flex list-disc flex-col gap-1 pl-5">
      <li>Loosen up lightly first.</li>
      <li>A strong stretch is fine. Stop if you feel sharp pain, tingling or numbness.</li>
      <li>Use just enough weight to go deeper. More is not better.</li>
      <li>Legs: between comfortable and as wide as you can.</li>
      <li>Come up slowly from a hang, or you may get dizzy.</li>
      <li>Cramp during leg lifts is normal. Put your legs down for a moment.</li>
      <li>Injured? Ask a physiotherapist first.</li>
    </ul>
  )
}

/** What happens to the plan that is there already. */
function Changes() {
  const { plan, saved, extra } = useMaking()
  const archived = Object.values(plan).filter(({ id }) => already[id] === 'archived' && !saved)
  if (!saved)
    return archived.map(({ id }) => <p key={id}>{optionWith(id).name} comes back from Archived.</p>)
  const lines = parts.flatMap(({ id }) => {
    const from = saved[id]?.id ?? 'none'
    const to = plan[id]?.id ?? 'none'
    const word = (key: string) => (key === 'none' ? 'nothing' : optionWith(key).name)
    return from === to ? [] : [{ id, from: word(from), to: word(to) }]
  })
  const stays = parts.filter(({ id }) => plan[id]?.id !== 'none' && plan[id]?.id === saved[id]?.id)
  return (
    <Card className="flex flex-col gap-2 p-4">
      <h2 className="font-bold">This replaces your plan</h2>
      <ul className="flex flex-col gap-1">
        {lines.map(({ id, from, to }) => (
          <li key={id}>
            <b>{partName(id)}:</b> {from} → {to}
          </li>
        ))}
        {stays.length > 0 && (
          <li>
            <b>Stays, with your own sets and weight:</b>{' '}
            {stays.map(({ id }) => optionWith(plan[id]!.id).name).join(', ')}
          </li>
        )}
        {extra.map((name) => (
          <li key={name}>
            <b>Goes out:</b> {name}, which you added yourself
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">What you have logged stays as it is.</p>
    </Card>
  )
}

export function SavePart() {
  const { plan, missing, saved } = useMaking()
  const [tried, setTried] = useState(false)
  const navigate = useNavigate()
  const word = saved ? 'Replace my plan' : 'Save my plan'
  return (
    <>
      {!missing && <Changes />}
      <Card className="flex flex-col gap-2 p-4">
        <h2 className="flex items-center gap-2 font-bold">
          <ShieldCheck aria-hidden className="size-5" />
          Good to know
        </h2>
        <Safety />
      </Card>
      {tried && missing && <Alert>{missing}</Alert>}
      <Button
        name={word}
        Icon={Check}
        variant="primary"
        shape="wide"
        aria-disabled={Boolean(missing)}
        onClick={() => {
          if (missing) return setTried(true)
          save(plan)
          void navigate(link('/pancake'), { replace: true })
        }}
      >
        {word}
      </Button>
      <p className="text-center text-sm text-muted">
        {variant === 'C' ? 'Reps and order' : 'Sets, reps, weight and order'}: change them
        afterwards with Edit.
      </p>
    </>
  )
}
