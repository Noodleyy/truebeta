import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App.tsx'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root element')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

reloadOnNewVersion()
// Caches the whole app for offline use. A new version waits until no tab is busy (useApplyUpdate).
// Reloading is left to reloadOnNewVersion, which also reaches the tab of a first visit.
registerSW({ onNeedReload: () => {} })

/** Reloads this tab when a new version takes over, whichever tab asked for it. */
function reloadOnNewVersion() {
  const { serviceWorker } = navigator
  if (!serviceWorker) return
  // False on a first visit, where the first takeover needs no reload.
  let installed = serviceWorker.getRegistration().then((registration) => !!registration?.active)
  serviceWorker.addEventListener('controllerchange', () => {
    void installed.then((was) => {
      if (was) window.location.reload()
    })
    installed = Promise.resolve(true)
  })
}
