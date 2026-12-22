import { useState } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { paths } from './routes.ts'
import { HistoryScreen } from './screens/HistoryScreen.tsx'
import { HomeScreen } from './screens/HomeScreen.tsx'
import { ProgressScreen } from './screens/ProgressScreen.tsx'
import { AppShell } from './shell/AppShell.tsx'

function createAppRouter() {
  return createBrowserRouter([
    {
      element: <AppShell />,
      children: [
        { path: paths.home(), element: <HomeScreen /> },
        { path: paths.history(), element: <HistoryScreen /> },
        { path: paths.progress(), element: <ProgressScreen /> },
        { path: '*', element: <Navigate to={paths.home()} replace /> },
      ],
    },
  ])
}

export function App() {
  const [router] = useState(createAppRouter)
  return <RouterProvider router={router} />
}
