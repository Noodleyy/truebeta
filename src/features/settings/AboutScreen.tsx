import { paths } from '../../domain-ui/routes.ts'
import { Screen } from '../../domain-ui/Screen.tsx'
import { AboutText } from './AboutText.tsx'

export function AboutScreen() {
  return (
    <Screen title="About this app" back={paths.settings()}>
      <AboutText />
      <p className="text-center text-muted">Version {__APP_VERSION__}</p>
    </Screen>
  )
}
