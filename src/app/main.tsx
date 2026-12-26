import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App.tsx'
import './index.css'
import { followAppearance } from './appearance.ts'
import { reloadOnNewVersion } from './reloadOnNewVersion.ts'
import { followMotionLevel } from '../ui/motion.ts'
import { followLists } from '../ui/motionLists.ts'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root element')

// Also before the first render: Firefox reads the manifest link soon after the page has loaded, and
// only once.
followAppearance()
followMotionLevel()
followLists()

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

reloadOnNewVersion(() => window.location.reload())
// Caches the whole app for offline use. A new version waits until no tab is busy (useApplyUpdate).
// Reloading is left to reloadOnNewVersion, which also reaches the tab of a first visit.
registerSW({ onNeedReload: () => {} })
