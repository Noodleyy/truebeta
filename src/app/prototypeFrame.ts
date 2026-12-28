// PROTOTYPE for issue 54, throwaway: "How does the logging screen fit from 640 px while resting?"
// The real app in a frame of a chosen height, with test data. Three layouts, `?variant=A|B|C`.
import { db } from '../data/db.ts'

const options = {
  variant: ['A', 'B', 'C'],
  height: ['640', '560', '700', '780', '850', 'full'],
  rest: ['running', 'nearly', 'range over', 'single', 'none'],
  name: ['short', 'long'],
  sets: ['5', '8'],
  measure: ['reps', 'seconds'],
  text: ['100%', '130%', '200%'],
  idle: ['compact', 'as now'],
}
type Key = keyof typeof options
type Choice = Record<Key, string>
const names: Record<string, string> = {
  A: 'A: time in the ring, words beside it',
  B: 'B: everything in the ring',
  C: 'C: time beside a small ring',
  nearly: '10 s to go',
  'range over': '10 s to done',
  idle: 'no rest, short screen',
}

export async function fill(raw: string) {
  const choice = JSON.parse(raw) as Choice
  const seconds = choice.measure === 'seconds'
  const measureType = seconds ? 'seconds' : 'reps'
  const now = Date.now()
  const stamp = { createdAt: now, updatedAt: now, deletedAt: null }
  const set = { measureType, value: seconds ? 20 : 8 } as const
  const count = Number(choice.sets)
  const range = { min: 90, max: 120 }
  const single = { min: 90, max: 90 }
  const prescription = {
    id: 'p1',
    exerciseId: 'e1',
    sets: { min: count, max: count },
    amount: seconds ? { min: 15, max: 25 } : { min: 6, max: 10 },
    rest: choice.rest === 'single' ? single : range,
    step: { from: 's2', to: 's2' },
  }
  const other = { ...prescription, id: 'p2', exerciseId: 'e2' }
  delete (other as { step?: unknown }).step
  await Promise.all([db.exercises.clear(), db.routines.clear(), db.sessions.clear()])
  await db.exercises.bulkAdd([
    {
      ...stamp,
      id: 'e1',
      name:
        choice.name === 'long' ? 'Bulgarian split squat with the rear foot raised' : 'Front lever',
      measureType,
      ladder: [
        { id: 's1', name: 'Tuck' },
        { id: 's2', name: 'Advanced tuck' },
        { id: 's3', name: 'Straddle' },
      ],
    },
    { ...stamp, id: 'e2', name: 'Pull-up', measureType },
  ])
  await db.routines.add({
    ...stamp,
    id: 'r1',
    name: 'Pull day',
    icon: 'strength',
    colour: 1,
    prescriptions: [prescription, other],
  })
  const exercises = (logged: number) =>
    ['1', '2'].map((n) => ({
      id: `x${n}`,
      exerciseId: `e${n}`,
      prescriptionId: `p${n}`,
      sets: Array.from({ length: count }, (_, i) => (n === '1' && i < logged ? set : null)),
      ...(n === '1' && { step: 's2', rpe: 7 }),
    }))
  const session = {
    ...stamp,
    note: '',
    routineId: 'r1',
    prescriptions: [prescription, other],
  }
  await db.sessions.bulkAdd([
    { ...session, id: 'before', startedAt: now - 2 * 86_400_000, exercises: exercises(count) },
    { ...session, id: 'now', startedAt: now - 600_000, exercises: exercises(2) },
  ])
  const passed = { running: 25, nearly: 80, 'range over': 110, single: 25 }[choice.rest]
  if (passed === undefined) localStorage.removeItem('rest-timer')
  else
    localStorage.setItem(
      'rest-timer',
      JSON.stringify({
        sessionId: 'now',
        sessionExerciseId: 'x1',
        set: 1,
        startedAt: now - passed * 1000,
        rest: prescription.rest,
      }),
    )
  window.location.replace('/sessions/now')
}

export function showFrame(root: HTMLElement) {
  const query = new URLSearchParams(window.location.search)
  const choice = Object.fromEntries(
    Object.entries(options).map(([key, values]) => {
      const asked = query.get(key)
      return [key, asked && values.includes(asked) ? asked : values[0]]
    }),
  ) as Choice

  const frame = document.createElement('iframe')
  frame.title = 'App'
  frame.className = 'mx-auto block w-full max-w-[412px] border-0'
  const look = () => {
    const html = frame.contentDocument?.documentElement
    if (html) {
      html.dataset.variant = choice.variant
      html.dataset.idle = choice.idle
      html.style.fontSize = choice.text
    }
    frame.style.height = choice.height === 'full' ? '100dvh' : `${choice.height}px`
  }
  frame.addEventListener('load', look)

  const bar = document.createElement('div')
  bar.className =
    'fixed inset-x-0 bottom-0 z-50 mx-auto max-w-[412px] bg-text p-1 text-sm text-surface'
  const panel = document.createElement('div')
  panel.hidden = true
  const line = document.createElement('div')
  line.className = 'flex items-center gap-1'
  const label = document.createElement('p')
  label.className = 'flex-1 text-center'
  const button = (text: string, name: string, onClick: () => void) => {
    const element = document.createElement('button')
    element.textContent = text
    element.ariaLabel = name
    element.className = 'min-h-10 min-w-10 border border-surface px-2 font-bold'
    element.addEventListener('click', onClick)
    return element
  }

  const change = (key: Key, value: string) => {
    choice[key] = value
    window.history.replaceState(null, '', `?${new URLSearchParams(choice)}`)
    look()
    if (!['variant', 'height', 'text', 'idle'].includes(key)) load()
  }
  const load = () => frame.contentWindow?.location.replace(seedUrl())
  const seedUrl = () => `/?seed=${encodeURIComponent(JSON.stringify(choice))}`
  const cycle = (by: number) => {
    const at = options.variant.indexOf(choice.variant) + by + 3
    change('variant', options.variant[at % 3]!)
  }

  for (const [key, values] of Object.entries(options) as [Key, string[]][]) {
    if (key === 'variant') continue
    const row = document.createElement('label')
    row.className = 'flex min-h-10 items-center justify-between gap-2 px-2'
    row.append(names[key] ?? key)
    const select = document.createElement('select')
    select.className = 'min-h-9 w-40 border border-surface bg-text px-2'
    for (const value of values) select.append(new Option(names[value] ?? value, value))
    select.value = choice[key]
    select.addEventListener('change', () => change(key, select.value))
    row.append(select)
    panel.append(row)
  }

  // What the frame measures now.
  setInterval(() => {
    const page = frame.contentDocument
    const height = frame.contentWindow?.innerHeight ?? 0
    const over = (page?.documentElement.scrollHeight ?? 0) - height
    const ring = Math.round(page?.querySelector('.proto-ring')?.getBoundingClientRect().width ?? 0)
    label.textContent = `${names[choice.variant]} · ${height} px, ${
      over > 0 ? `scrolls ${over}` : 'fits'
    }${ring ? `, ring ${ring}` : ''}`
  }, 300)

  line.append(
    button('‹', 'Previous layout', () => cycle(-1)),
    label,
    button('›', 'Next layout', () => cycle(1)),
    button('↻', 'Start again', load),
    button('⚙', 'Options', () => (panel.hidden = !panel.hidden)),
  )
  // In the app itself these keys choose a Set, so only while the focus is outside the frame.
  window.addEventListener('keydown', ({ key, target }) => {
    if (target instanceof HTMLSelectElement) return
    if (key === 'ArrowLeft') cycle(-1)
    if (key === 'ArrowRight') cycle(1)
  })
  bar.append(panel, line)
  root.replaceChildren(frame, bar)
  frame.src = seedUrl()
  look()
}
