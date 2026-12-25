import { useLocation } from 'react-router'
import { paths } from '../../domain-ui/routes.ts'
import type { FromSummary } from './position.ts'

/** How the summary opened this screen, if it did. Back then leads there, not Home. */
export function useFromSummary(sessionId: string) {
  const from = useLocation().state as FromSummary | null
  return { from, back: from?.fromSummary ? paths.summary(sessionId) : paths.home() }
}
