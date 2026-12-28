import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './index.css'
import { followAppearance } from './appearance.ts'
import { fill, showFrame } from './prototypeFrame.ts'
import { followMotionLevel } from '../ui/motion.ts'
import { followLists } from '../ui/motionLists.ts'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root element')

// Also before the first render: Firefox reads the manifest link soon after the page has loaded, and
// only once.
followAppearance()
followMotionLevel()
followLists()

// PROTOTYPE (issue 54): the page holds the controls, and the app in a frame. No service worker.
const seed = new URLSearchParams(window.location.search).get('seed')
if (window.top === window) showFrame(root)
else if (seed) void fill(seed)
else
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
