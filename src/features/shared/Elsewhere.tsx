import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'

/** For a link that opened in another browser than the one with the athlete's data. */
export function Elsewhere() {
  // The link, so that "Copied" is not said of another one.
  const [copiedUrl, setCopiedUrl] = useState<string>()
  const [failed, setFailed] = useState(false)
  const copied = copiedUrl === window.location.href

  const copy = async () => {
    const url = window.location.href
    setFailed(false)
    try {
      // Nothing is waited for first: some browsers then refuse the clipboard.
      await navigator.clipboard.writeText(url)
      setCopiedUrl(url)
    } catch {
      setFailed(true)
    }
  }

  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <p>Already use TrueBeta somewhere else? Copy the link and paste it there.</p>
      <Button
        name={copied ? 'Copied' : 'Copy link'}
        Icon={copied ? Check : Copy}
        shape="wide"
        className="px-4"
        onClick={() => void copy()}
      >
        {copied ? 'Copied' : 'Copy link'}
      </Button>
      <p role="status" className="sr-only">
        {copied ? 'Link copied' : ''}
      </p>
      {failed && <Alert>The link was not copied. Try again.</Alert>}
    </div>
  )
}
