import { Plus, Shapes } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

/**
 * A card that is not there yet, where the real one will appear: the whole card is one link that
 * makes it (docs/first-run-install-update.md). Only the decoration is faint, so the name keeps its
 * contrast.
 */
export function HologramLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="relative flex min-h-24 items-center gap-3 overflow-hidden rounded-hold-wide border-2 border-dashed border-edge bg-card/50 p-4"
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
      <span className="relative min-w-0 flex-1 font-bold">{children}</span>
      <Plus aria-hidden className="relative size-8 shrink-0" />
    </Link>
  )
}
