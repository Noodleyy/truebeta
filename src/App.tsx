import { useEffect, useState } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { requestPersistenceAtStart } from './data/storage.ts'
import { paths } from './routes.ts'
import { HistoryScreen } from './screens/HistoryScreen.tsx'
import { HomeScreen } from './screens/HomeScreen.tsx'
import { ExerciseProgressScreen } from './screens/progress/ExerciseProgressScreen.tsx'
import { ProgressScreen } from './screens/progress/ProgressScreen.tsx'
import { EditRoutineScreen, NewRoutineScreen } from './screens/routine/RoutineScreen.tsx'
import { LogScreen } from './screens/session/LogScreen.tsx'
import { SummaryScreen } from './screens/session/SummaryScreen.tsx'
import { AboutScreen } from './screens/settings/AboutScreen.tsx'
import { SettingsScreen } from './screens/settings/SettingsScreen.tsx'
import { AppShell } from './shell/AppShell.tsx'
import { useCheckForUpdates } from './update/useCheckForUpdates.ts'

function createAppRouter() {
  return createBrowserRouter([
    {
      element: <AppShell />,
      children: [
        { path: paths.home(), element: <HomeScreen /> },
        { path: paths.history(), element: <HistoryScreen /> },
        { path: paths.progress(), element: <ProgressScreen /> },
        { path: paths.exerciseProgress(':id'), element: <ExerciseProgressScreen /> },
        { path: paths.newRoutine(), element: <NewRoutineScreen /> },
        { path: paths.routine(':id'), element: <EditRoutineScreen /> },
        { path: paths.session(':id'), element: <LogScreen /> },
        { path: paths.summary(':id'), element: <SummaryScreen /> },
        { path: paths.settings(), element: <SettingsScreen /> },
        { path: paths.about(), element: <AboutScreen /> },
        { path: '*', element: <Navigate to={paths.home()} replace /> },
      ],
    },
  ])
}

export function App() {
  const [router] = useState(createAppRouter)
  useEffect(requestPersistenceAtStart, [])
  useCheckForUpdates()
  return <RouterProvider router={router} />
}
