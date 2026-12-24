import { Plus, Shapes } from 'lucide-react'
import { Link } from 'react-router'
import { paths } from '../routes.ts'

/**
 * The hologram of the first Routine, where its card will appear: the whole card opens a new one
 * (docs/first-run-install-update.md). Only the decoration is faint, so the name keeps its contrast.
 */
export function FirstRoutine() {
  return (
    <Link
      to={paths.newRoutine()}
      className="relative flex min-h-24 items-center gap-3 overflow-hidden rounded-2xl border-2 border-dashed border-edge bg-card/50 p-4"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 animate-sheen sheen motion-reduce:animate-none"
      />
      <span
        aria-hidden
        className="flex size-12 shrink-0 items-center justify-center rounded-hold border-2 border-dashed border-edge opacity-50"
      >
        <Shapes className="size-6" />
      </span>
      <span className="relative min-w-0 flex-1 font-bold">Your first routine</span>
      <Plus aria-hidden className="relative size-8 shrink-0" />
    </Link>
  )
}
