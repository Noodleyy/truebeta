/** Past the sidebar to the content, for the keyboard. It shows only when it has the focus. */
export function SkipLink() {
  return (
    <a
      href="#content"
      className="sr-only rounded-hold-wide bg-accent font-bold text-on-accent focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-20 focus:px-4 focus:py-3"
      onClick={(event) => {
        // Following it would change the URL, and with it what the screen was opened with.
        event.preventDefault()
        const content = document.querySelector('main')
        if (!content) return
        content.tabIndex = -1
        content.focus()
      }}
    >
      Skip to content
    </a>
  )
}
