// PROTOTYPE for ticket 206, throwaway. The two questions, and the stretches they lead to (ticket 197).
import { pancakes, kneesDown, kneesUp } from '../prototype208/stretches.ts'
import type { Pose } from '../prototype208/figure.ts'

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
  part: 'legs' | 'main'
  ask: string
  /** The stretch whose figure shows the answers. */
  figure: string
  answers: Answer[]
}
export const questions: Question[] = [
  {
    id: 'knees',
    part: 'legs',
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
    part: 'main',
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
        extra: 'Feet raised',
        why: 'You reach the floor, so raise your feet to go further.',
      },
    ],
  },
]
