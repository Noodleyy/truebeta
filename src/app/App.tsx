import { useEffect, useState } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { requestPersistenceAtStart } from '../data/storage.ts'
import { paths } from '../domain-ui/routes.ts'
import { HistoryScreen } from '../features/history/HistoryScreen.tsx'
import { HomeScreen } from '../features/home/HomeScreen.tsx'
import { ExerciseProgressScreen } from '../features/progress/ExerciseProgressScreen.tsx'
import { ProgressScreen } from '../features/progress/ProgressScreen.tsx'
import { EditRoutineScreen, NewRoutineScreen } from '../features/routine/RoutineScreen.tsx'
import { LogScreen } from '../features/session/LogScreen.tsx'
import { SummaryScreen } from '../features/session/SummaryScreen.tsx'
import { AboutScreen } from '../features/settings/AboutScreen.tsx'
import { SettingsScreen } from '../features/settings/SettingsScreen.tsx'
import { AppShell } from './AppShell.tsx'
import { useAppearanceOnPage } from './appearance.ts'
import { RunningTimer } from './RunningTimer.tsx'
import { useCheckForUpdates } from './useCheckForUpdates.ts'
import { InstallCard } from '../features/install/InstallCard.tsx'
import { InstallSetting } from '../features/install/InstallSetting.tsx'

function createAppRouter() {
  return createBrowserRouter([
    {
      element: <AppShell />,
      children: [
        { path: paths.home(), element: <HomeScreen installCard={<InstallCard />} /> },
        { path: paths.history(), element: <HistoryScreen /> },
        { path: paths.progress(), element: <ProgressScreen /> },
        { path: paths.exerciseProgress(':id'), element: <ExerciseProgressScreen /> },
        { path: paths.newRoutine(), element: <NewRoutineScreen /> },
        { path: paths.routine(':id'), element: <EditRoutineScreen /> },
        { path: paths.session(':id'), element: <LogScreen /> },
        { path: paths.summary(':id'), element: <SummaryScreen /> },
        { path: paths.settings(), element: <SettingsScreen installSetting={<InstallSetting />} /> },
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
  useAppearanceOnPage()
  return (
    <>
      <RunningTimer />
      <RouterProvider router={router} />
    </>
  )
}
