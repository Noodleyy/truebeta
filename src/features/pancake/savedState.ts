/** For the navigation to the page of a measurement that was just saved. */
export const savedState = { saved: true }

export const savedIn = (state: unknown) => (state as Partial<typeof savedState> | null)?.saved
