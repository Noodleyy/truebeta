// PROTOTYPE for ticket 208, throwaway. The answers, and the stretches they lead to (ticket 197). In memory.
import { useSyncExternalStore } from 'react'
import { pancakes, kneesDown, kneesUp, stretchWith, type Stretch } from './stretches.ts'
import type { Pose } from './figure.ts'

interface Answer {
  id: string
  word: string
  pose: Pose
  /** The stretch that it leads to, and why. */
  to: string
  extra?: string
  why: string
}
export interface Question {
  id: 'knees' | 'pancake'
  part: string
  ask: string
  /** The stretch whose figure shows the answers. */
  figure: string
  answers: Answer[]
}
export const questions: Question[] = [
  {
    id: 'knees',
    part: 'Legs',
    ask: 'Sit against a wall with the soles of your feet together. Do your lower legs touch the floor?',
    figure: 'tailor',
    answers: [
      {
        id: 'no',
        word: 'No',
        pose: kneesUp,
        to: 'tailor',
        why: 'The inside of your legs holds you back, so start there.',
      },
      {
        id: 'yes',
        word: 'Yes',
        pose: kneesDown,
        to: 'pike',
        why: 'The inside of your legs is fine, so work on the back of them.',
      },
    ],
  },
  {
    id: 'pancake',
    part: 'Main stretch',
    ask: 'Sit with your legs wide and lean forward. How far do you get?',
    figure: 'good-morning',
    answers: [
      {
        id: 'cannot',
        word: 'I can’t lean forward yet',
        pose: pancakes.cannot,
        to: 'jefferson',
        why: 'Standing up, your weight helps you to bend forward.',
      },
      {
        id: 'lean',
        word: 'Forward, not to the floor',
        pose: pancakes.lean,
        to: 'good-morning',
        why: 'You can lean forward, so a light weight can take you deeper.',
      },
      {
        id: 'head',
        word: 'My head touches the floor',
        pose: pancakes.head,
        to: 'straight-arm',
        why: 'This closes the last gap, from your head to your belly on the floor.',
      },
      {
        id: 'chest',
        word: 'My chest or belly too',
        pose: pancakes.chest,
        to: 'straight-arm',
        extra: 'feet raised',
        why: 'You reach the floor, so raise your feet to go further.',
      },
    ],
  },
]
/** The Finish has no question of its own: it follows from how far you get. */
export const finishOf = (pancake: string) =>
  pancake === 'cannot' || pancake === 'lean'
    ? { to: 'hang', why: 'Hanging teaches you to pull yourself deeper.' }
    : { to: 'lifts', why: 'You are deep enough to train lifting your legs.' }

type Answers = Partial<Record<Question['id'], string>>
let answers: Answers = {}
const listeners = new Set<() => void>()
export function answer(change: Answers) {
  answers = { ...answers, ...change }
  listeners.forEach((each) => each())
}
export function usePlan() {
  const given = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => answers,
  )
  const ids = questions.map((each) => each.answers.find(({ id }) => id === given[each.id])?.to)
  const workout: Stretch[] = [
    ids[0] ?? 'tailor',
    ids[1] ?? 'good-morning',
    finishOf(given.pancake ?? 'lean').to,
  ].map(stretchWith)
  return { given, workout }
}
