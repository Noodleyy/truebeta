import { useState } from 'react'
import { useLocation, useParams } from 'react-router'
import { useSessions } from '../data/sessions.ts'
import { HistoryScreen } from '../features/history/HistoryScreen.tsx'
import type { Finished } from '../features/session/position.ts'
import { SummaryScreen } from '../features/session/SummaryScreen.tsx'
import { ListDetail } from './ListDetail.tsx'

/** History and the summary of a Session: `/history` and `/sessions/:id/summary`. */
export function HistoryRoute() {
  const { id } = useParams()
  const sessions = useSessions()
  const ids = sessions?.map((session) => session.id) ?? []

  // The summary right after finishing stands alone, for as long as it is open. The navigation
  // that says so is replaced on arrival.
  const finishedNow = (useLocation().state as Finished | null)?.finished === true
  const [finished, setFinished] = useState<string>()
  if (finishedNow && finished !== id) setFinished(id)
  else if (finished !== undefined && finished !== id) setFinished(undefined)
  const alone = id !== undefined && (finishedNow || finished === id)

  return (
    <ListDetail
      urlId={id}
      ids={ids}
      splits={!alone && ids.length > 0}
      list={(markedId) => <HistoryScreen markedId={markedId} />}
      // Another Session is another summary, with fields of its own.
      detail={(shown) => <SummaryScreen key={shown} id={shown} />}
    />
  )
}
