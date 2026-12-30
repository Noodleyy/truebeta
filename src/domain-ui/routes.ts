/** Path builders for every route (ADR 0002). */
export const paths = {
  home: () => '/',
  history: () => '/history',
  progress: () => '/progress',
  exerciseProgress: (id: string) => `/progress/${id}`,
  newRoutine: () => '/routines/new',
  routine: (id: string) => `/routines/${id}`,
  session: (id: string) => `/sessions/${id}`,
  settings: () => '/settings',
  about: () => '/settings/about',
  summary: (id: string) => `/sessions/${id}/summary`,
  /** Of a Shared Routine, which stands after the `#`. */
  shared: () => '/shared',
}
