import { db } from '../data/db.ts'
import type { Session } from '../data/sessions.ts'

/** The Sessions as they are stored, for a test that says nothing was written. */
export const storedSessions = () => db.sessions.toArray()

/** Puts Sessions on the device as they are, such as those of a Deload week. */
export const storeSessions = (sessions: Session[]) => db.sessions.bulkAdd(sessions)
