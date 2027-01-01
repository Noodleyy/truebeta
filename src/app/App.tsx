import { useEffect, useState } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { requestPersistenceAtStart } from '../data/storage.ts'
import { prepareTimerSignalsOnTap } from '../data/timerSignals.ts'
import { paths } from '../domain-ui/routes.ts'
import { HomeScreen } from '../features/home/HomeScreen.tsx'
import { BuiltInPlanScreen } from '../features/plans/BuiltInPlanScreen.tsx'
import { PlanScreen } from '../features/plans/PlanScreen.tsx'
import { EditRoutineScreen, NewRoutineScreen } from '../features/routine/RoutineScreen.tsx'
import { LogScreen } from '../features/session/LogScreen.tsx'
import { SharedScreen } from '../features/shared/SharedScreen.tsx'
import { AboutScreen } from '../features/settings/AboutScreen.tsx'
import { SettingsScreen } from '../features/settings/SettingsScreen.tsx'
import { StretchesScreen } from '../prototype208/StretchesScreen.tsx'
import { MakePlan } from '../prototype206/MakePlan.tsx'
import { MeasureForm } from '../prototype202/MeasureForm.tsx'
import { CompareScreen, MeasurementScreen } from '../prototype202/MeasurementScreen.tsx'
import { PancakePage } from '../prototype202/PancakePage.tsx'
import { PrototypeBar } from '../prototype202/PrototypeBar.tsx'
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
        { path: paths.session(':id'), element: <LogScreen /> },
        { path: paths.settings(), element: <SettingsScreen installSetting={<InstallSetting />} /> },
        { path: paths.about(), element: <AboutScreen /> },
        { path: paths.shared(), element: <SharedScreen installSteps={<IosInstallSteps />} /> },
        { path: paths.builtInPlan(':id'), element: <BuiltInPlanScreen /> },
        // PROTOTYPE for tickets 202, 206 and 208, on this branch only.
        { path: '/pancake', element: <PancakePage /> },
        { path: '/pancake/measure', element: <MeasureForm /> },
        { path: '/pancake/measure/:id', element: <MeasureForm /> },
        { path: '/pancake/measurements/:id', element: <MeasurementScreen /> },
        { path: '/pancake/compare', element: <CompareScreen /> },
        { path: '/pancake/plan', element: <MakePlan /> },
        { path: '/pancake/stretches', element: <StretchesScreen /> },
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
  useEffect(prepareTimerSignalsOnTap, [])
  useCheckForUpdates()
  useAppearanceOnPage()
  return (
    <>
      <RunningTimer />
      {import.meta.env.MODE !== 'test' && <PrototypeBar />}
      <RouterProvider router={router} />
    </>
  )
}
