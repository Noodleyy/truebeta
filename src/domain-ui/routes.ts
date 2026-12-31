/** Path builders for every route (ADR 0002). */
export const paths = {
  home: () => '/',
  history: () => '/history',
  progress: () => '/progress',
  exerciseProgress: (id: string) => `/progress/${id}`,
  newRoutine: () => '/routines/new',
  routine: (id: string) => `/routines/${id}`,
  /** Of a Built-in plan. Until it has a page, it leads to Home as any unknown address does. */
  builtInPlan: (id: string) => `/plans/built-in/${id}`,
  /** Of a Plan of the athlete. Until it has a page, it leads to Home. */
  plan: (id: string) => `/plans/${id}`,
  session: (id: string) => `/sessions/${id}`,
  settings: () => '/settings',
  about: () => '/settings/about',
  summary: (id: string) => `/sessions/${id}/summary`,
  /** Of a Shared Routine, which stands after the `#`. */
  shared: () => '/shared',
}
