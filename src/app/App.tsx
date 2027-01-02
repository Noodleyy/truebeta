import { useEffect, useState } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { removeDeletedPhotos } from '../data/measurements.ts'
import { requestPersistenceAtStart } from '../data/storage.ts'
import { prepareTimerSignalsOnTap } from '../data/timerSignals.ts'
import { paths } from '../domain-ui/routes.ts'
import { HomeScreen } from '../features/home/HomeScreen.tsx'
import { BuiltInPlanScreen } from '../features/plans/BuiltInPlanScreen.tsx'
import { PlanScreen } from '../features/plans/PlanScreen.tsx'
import { EditRoutineScreen, NewRoutineScreen } from '../features/routine/RoutineScreen.tsx'
import { MeasureScreen } from '../features/pancake/MeasureScreen.tsx'
import { MeasurementScreen } from '../features/pancake/MeasurementScreen.tsx'
import { MeasurementsScreen } from '../features/pancake/MeasurementsScreen.tsx'
import { PancakeScreen } from '../features/pancake/PancakeScreen.tsx'
import { LogScreen } from '../features/session/LogScreen.tsx'
import { SharedScreen } from '../features/shared/SharedScreen.tsx'
import { AboutScreen } from '../features/settings/AboutScreen.tsx'
import { SettingsScreen } from '../features/settings/SettingsScreen.tsx'
import { AppShell } from './AppShell.tsx'
import { HistoryRoute } from './HistoryRoute.tsx'
import { ProgressRoute } from './ProgressRoute.tsx'
import { useAppearanceOnPage } from './appearance.ts'
import { RunningTimer } from './RunningTimer.tsx'
import { connectScreenTransitions } from './screenTransitions.ts'
import { useCheckForUpdates } from './useCheckForUpdates.ts'
import { InstallCard } from '../features/install/InstallCard.tsx'
import { InstallSetting } from '../features/install/InstallSetting.tsx'
import { IosInstallSteps } from '../features/install/InstallSteps.tsx'

function createAppRouter() {
  const router = createBrowserRouter([
    {
      element: <AppShell />,
      children: [
        { path: paths.home(), element: <HomeScreen installCard={<InstallCard />} /> },
        // One screen for a list and its items, which stand side by side from 1024 px.
        {
          element: <HistoryRoute />,
          children: [
            { path: paths.history(), element: null },
            { path: paths.summary(':id'), element: null },
          ],
        },
        {
          element: <ProgressRoute />,
          children: [
            { path: paths.progress(), element: null },
            { path: paths.exerciseProgress(':id'), element: null },
          ],
        },
        { path: paths.newRoutine(), element: <NewRoutineScreen /> },
        { path: paths.routine(':id'), element: <EditRoutineScreen /> },
        { path: paths.plan(':id'), element: <PlanScreen /> },
        { path: paths.pancake(), element: <PancakeScreen /> },
        { path: paths.newMeasurement(), element: <MeasureScreen /> },
        { path: paths.measurements(), element: <MeasurementsScreen /> },
        { path: paths.measurement(':id'), element: <MeasurementScreen /> },
        { path: paths.editMeasurement(':id'), element: <MeasureScreen /> },
        { path: paths.session(':id'), element: <LogScreen /> },
        { path: paths.settings(), element: <SettingsScreen installSetting={<InstallSetting />} /> },
        { path: paths.about(), element: <AboutScreen /> },
        { path: paths.shared(), element: <SharedScreen installSteps={<IosInstallSteps />} /> },
        { path: paths.builtInPlan(':id'), element: <BuiltInPlanScreen /> },
        { path: '*', element: <Navigate to={paths.home()} replace /> },
      ],
    },
  ])
  connectScreenTransitions(router)
  return router
}

export function App() {
  const [router] = useState(createAppRouter)
  useEffect(requestPersistenceAtStart, [])
  // A deleted photo whose Undo the athlete never saw the end of.
  useEffect(() => void removeDeletedPhotos(), [])
  useEffect(prepareTimerSignalsOnTap, [])
  useCheckForUpdates()
  useAppearanceOnPage()
  return (
    <>
      <RunningTimer />
      <RouterProvider router={router} />
    </>
  )
}
