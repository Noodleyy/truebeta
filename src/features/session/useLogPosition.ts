import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import type { Session } from '../../data/sessions.ts'
import { paths } from '../../domain-ui/routes.ts'
import { hasExerciseOf, placeIn, startPlace, type FromSummary, type Position } from './position.ts'

/** Which Set of which Exercise is on screen, and where the focus goes when one comes back. */
export function useLogPosition(session: Session, from: FromSummary | null) {
  const navigate = useNavigate()
  // Where to carry on is read from the Sets, so it survives a reload.
  const [chosen, setChosen] = useState<Position>(() => {
    const asked = session.exercises.find((each) => each.id === from?.sessionExerciseId)
    return asked ? placeIn(asked) : startPlace(session.exercises)
  })
  const moves = useRef(0)
  const setPosition = (place: Position) => {
    moves.current += 1
    setChosen(place)
  }
  /** Ask before a write, and again after it: whether the athlete has stayed on the same Set. */
  const rememberPosition = () => {
    const before = moves.current
    return () => moves.current === before
  }
  // The chosen Exercise can be gone, or not have arrived yet.
  const position = hasExerciseOf(session.exercises, chosen) ? chosen : startPlace(session.exercises)
  // Once the athlete has moved on, a reload must not jump back to the Exercise the summary opened.
  const movedOn =
    from?.sessionExerciseId !== undefined && from.sessionExerciseId !== chosen.sessionExerciseId
  useEffect(() => {
    const state: FromSummary = { fromSummary: true }
    if (movedOn) void navigate(paths.session(session.id), { replace: true, state })
  }, [movedOn, navigate, session.id])
  // After undoing, the message is gone: the focus goes to the Set that is back.
  const selectedSet = useRef<HTMLButtonElement>(null)
  const focusPlace = useRef<Position>(undefined)
  useEffect(() => {
    const wanted = focusPlace.current
    if (
      wanted?.sessionExerciseId !== position.sessionExerciseId ||
      wanted.set !== position.set ||
      !selectedSet.current
    )
      return
    selectedSet.current.focus()
    focusPlace.current = undefined
  })
  const focusSetAt = (place: Position) => {
    focusPlace.current = place
  }
  return { position, setPosition, rememberPosition, selectedSet, focusSetAt }
}
