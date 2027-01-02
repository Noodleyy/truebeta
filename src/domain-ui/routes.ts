/** Path builders for every route (ADR 0002). */
export const paths = {
  home: () => '/',
  history: () => '/history',
  progress: () => '/progress',
  exerciseProgress: (id: string) => `/progress/${id}`,
  newRoutine: () => '/routines/new',
  routine: (id: string) => `/routines/${id}`,
  /** The Pancake page, and below it its screens. */
  pancake: () => '/pancake',
  newMeasurement: () => '/pancake/measure',
  measurements: () => '/pancake/measurements',
  measurement: (id: string) => `/pancake/measurements/${id}`,
  editMeasurement: (id: string) => `/pancake/measurements/${id}/edit`,
  /** Of a Built-in plan. */
  builtInPlan: (id: string) => `/plans/built-in/${id}`,
  /** Of a Plan of the athlete. */
  plan: (id: string) => `/plans/${id}`,
  session: (id: string) => `/sessions/${id}`,
  settings: () => '/settings',
  about: () => '/settings/about',
  summary: (id: string) => `/sessions/${id}/summary`,
  /** Of a Shared Routine, which stands after the `#`. */
  shared: () => '/shared',
}

/** For the page of a Built-in plan, opened from the advice: it is filled in from that Plan. */
export const fromPlanState = (fromPlan: string) => ({ fromPlan })
