/** Reloads this tab when a new version takes over, whichever tab asked for it. */
export function reloadOnNewVersion(reload: () => void) {
  const { serviceWorker } = navigator
  if (!serviceWorker) return
  // False on a first visit, where the first takeover needs no reload.
  let installed = serviceWorker.getRegistration().then((registration) => !!registration?.active)
  serviceWorker.addEventListener('controllerchange', () => {
    void installed.then((was) => {
      if (was) reload()
    })
    installed = Promise.resolve(true)
  })
}
