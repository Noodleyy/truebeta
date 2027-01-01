// PROTOTYPE for ticket 202, throwaway. What the bar chooses. It stays until the tab closes.
import { useSyncExternalStore } from 'react'

export const pages = {
  A: 'Workout first',
  B: 'Photo first',
  C: 'Two parts',
} as const
export const cards = {
  '1': 'A row',
  '2': 'Large',
  '3': 'With the angle',
} as const
export const situations = {
  none: 'Nothing yet',
  measured: 'Only measured',
  new: 'New plan, never done',
  resting: 'Resting, day 2',
  ready: 'Day 5, 8 measurements',
  suggest: 'Just deeper: a suggestion',
  worse: 'Last one less deep',
  stuck: 'Stuck on a stretch',
  back: 'After 20 days',
  archived: 'Archived plan',
} as const
export type Page = keyof typeof pages
export type HomeCard = keyof typeof cards
export type Situation = keyof typeof situations
interface Options {
  page: Page
  card: HomeCard
  /** Whether Progress has a row for the angle. */
  progress: 'yes' | 'no'
  situation: Situation
}

const KEY = 'PROTOTYPE-202'
const asked = new URLSearchParams(location.search)
const kept = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<Options>
const first = <T extends string>(from: object, given: (string | null | undefined)[], other: T) =>
  (given.find((each) => each && Object.keys(from).includes(each)) ?? other) as T
let options: Options = {
  page: first<Page>(pages, [asked.get('v'), kept.page], 'A'),
  card: first<HomeCard>(cards, [asked.get('c'), kept.card], '1'),
  progress: first<'yes' | 'no'>({ yes: 1, no: 1 }, [asked.get('p'), kept.progress], 'yes'),
  situation: first<Situation>(situations, [asked.get('s'), kept.situation], 'ready'),
}
const keep = () => sessionStorage.setItem(KEY, JSON.stringify(options))
keep()
const listeners = new Set<() => void>()
export function setOptions(change: Partial<Options>) {
  options = { ...options, ...change }
  keep()
  listeners.forEach((each) => each())
}
export const startSituation = options.situation
export const useOptions = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => options,
  )
