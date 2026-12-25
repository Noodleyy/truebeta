import { db } from '../data/db.ts'

/** The Sessions as they are stored, for a test that says nothing was written. */
export const storedSessions = () => db.sessions.toArray()
