/** For the navigation to Home, which says that the Routine of this name was added. */
export const addedState = (added: string) => ({ added })

export type AddedState = Partial<ReturnType<typeof addedState>> | null
