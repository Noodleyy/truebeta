import { useEffect, type ReactNode } from 'react'

export function Screen({ title, children }: { title: string; children?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} – Training Tracker`
  }, [title])

  return (
    <main className="flex-1 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      {children}
    </main>
  )
}
