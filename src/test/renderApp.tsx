import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../app/App.tsx'

/** The main test seam: the whole app at a URL, operated as an athlete would. */
export function renderApp(path = '/') {
  window.history.replaceState(null, '', path)
  return { user: userEvent.setup(), ...render(<App />) }
}
