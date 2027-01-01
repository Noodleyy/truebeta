// What the app advises after a finished Cycle. It knows no plan by name: what it needs to know about
// one is in its content (builtInPlans.ts). Pure functions over the records.
import { builtInPlans, type BuiltInPlan } from './builtInPlans.ts'
import { isPlanThere, planCycles, planFrom, type CycleRecords } from './cycleRules.ts'
import { isDone } from './lastTime.ts'
import { isLive } from './live.ts'
import type { Plan, RoutineKind } from './plans.ts'
import type { Session } from './sessions.ts'

/** With the words that its content has for the buttons. */
type Advised =
  | { what: 'again' }
  | { what: 'change'; again: string }
  | { what: 'ask'; about: RoutineKind; yes: string; no: string }

/** The advice after one finished Cycle that still waits for an answer. */
export interface PendingAdvice {
  cycleId: string
  /** The Plan of that Cycle. */
  plan: Plan
  /** The Built-in plan it came from. */
  builtIn: BuiltInPlan
  /** The one to change to. */
  other: BuiltInPlan
  /** The athlete's Plan from `other`. Left out when they do not have it. */
  otherPlan?: { id: string; running: boolean }
  /** What is advised: another Cycle, the other plan, or to say whether they are getting better. */
  advised: Advised
  /** The sentence, or the question. */
  text: string
  /** The Session of the Cycle with a logged Set that started last. */
  lastSessionId?: string
}

/** The finished Cycles of all Plans from a Built-in plan, the one started first first. */
function finishedCycles(plans: Plan[], records: CycleRecords) {
  return plans
    .filter(isLive)
    .flatMap((plan) => {
      const builtIn = builtInPlans.find((each) => each.id === plan.builtIn)
      if (!builtIn) return []
      return planCycles(plan, records).flatMap(({ cycle, ended }, index) =>
        ended === 'finished' ? [{ plan, builtIn, cycle, latest: index === 0 }] : [],
      )
    })
    .sort((a, b) => a.cycle.createdAt - b.cycle.createdAt || a.cycle.id.localeCompare(b.cycle.id))
}

function lastSessionOf(cycleId: string, sessions: Session[]) {
  return sessions
    .filter((each) => isLive(each) && each.cycleId === cycleId && each.exercises.some(isDone))
    .sort((a, b) => b.startedAt - a.startedAt)[0]?.id
}

/**
 * For each Plan whose latest Cycle is finished and not answered. "In a row" counts finished Cycles
 * from the same Built-in plan, in the order in which they were started, over all Plans.
 */
export function pendingAdvice(plans: Plan[], records: CycleRecords): PendingAdvice[] {
  const finished = finishedCycles(plans, records)
  return finished.flatMap(({ plan, builtIn, cycle, latest }, at) => {
    if (!latest || cycle.adviceAnswered || plan.archived) return []
    if (!isPlanThere(plan, records.routines)) return []
    const other = builtInPlans.find((each) => each.id === builtIn.advice.other)!
    let count = 1
    while (finished[at - count]?.builtIn === builtIn) count++

    const { afterOne, afterMore } = builtIn.advice
    const [advised, text]: [Advised, string] =
      count === 1
        ? [{ what: 'again' }, afterOne]
        : 'ask' in afterMore
          ? [{ what: 'ask', ...afterMore }, afterMore.ask]
          : [{ what: 'change', again: afterMore.again }, afterMore.change(count)]
    const theirs = planFrom(other.id, plans, records)
    const lastSessionId = lastSessionOf(cycle.id, records.sessions)
    return {
      cycleId: cycle.id,
      plan,
      builtIn,
      other,
      ...(theirs && { otherPlan: { id: theirs.plan.id, running: !!theirs.running } }),
      advised,
      text,
      ...(lastSessionId && { lastSessionId }),
    }
  })
}

/** The Sessions that "what changed" looks at: when asked, those of the Routines asked about. */
export function askedAbout({ advised, plan }: PendingAdvice, sessions: Session[]) {
  if (advised.what !== 'ask') return sessions
  const asked = new Set(
    plan.routines.flatMap(({ routineId, kind }) => (kind === advised.about ? [routineId] : [])),
  )
  return sessions.filter((each) => each.routineId !== null && asked.has(each.routineId))
}
