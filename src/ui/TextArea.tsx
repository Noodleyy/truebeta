import type { ComponentProps } from 'react'

export function TextArea({ label, ...props }: ComponentProps<'textarea'> & { label: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-muted">{label}</span>
      <textarea
        rows={3}
        className="w-full rounded-hold-wide border border-edge bg-card px-3 py-2 text-text"
        {...props}
      />
    </label>
  )
}
