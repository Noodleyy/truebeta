import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'

/** Copies the link of this page, to paste it in another browser or in the installed app. */
export function CopyLink() {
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
    <>
      <Button
        name={copied ? 'Copied' : 'Copy link'}
        Icon={copied ? Check : Copy}
        shape="wide"
        className="self-center px-4"
        onClick={() => void copy()}
      >
        {copied ? 'Copied' : 'Copy link'}
      </Button>
      <p role="status" className="sr-only">
        {copied ? 'Link copied' : ''}
      </p>
      {failed && <Alert>The link was not copied. Try again.</Alert>}
    </>
  )
}
