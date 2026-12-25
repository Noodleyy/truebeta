import type { ComponentProps } from 'react'

export function TextField({ label, ...props }: ComponentProps<'input'> & { label: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-muted">{label}</span>
      <input
        type="text"
        autoComplete="off"
        className="min-h-12 w-full rounded-hold-wide border border-edge bg-card px-3 text-text"
        {...props}
      />
    </label>
  )
}
