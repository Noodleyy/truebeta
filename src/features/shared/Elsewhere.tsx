import { CopyLink } from './CopyLink.tsx'

/** For a link that opened in another browser than the one with the athlete's data. */
export function Elsewhere() {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <p>Already use TrueBeta somewhere else? Copy the link and paste it there.</p>
      <CopyLink />
    </div>
  )
}
