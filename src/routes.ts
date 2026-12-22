/** Path builders for every route (ADR 0002). */
export const paths = {
  home: () => '/',
  history: () => '/history',
  progress: () => '/progress',
  newRoutine: () => '/routines/new',
  routine: (id: string) => `/routines/${id}`,
}
