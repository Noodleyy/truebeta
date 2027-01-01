# First run, install and updates

How the app welcomes a new user, gets installed, shows that data is local and safe, and updates itself. Decided in [First run, install and update experience](https://github.com/Noodleyy/truebeta-archive/issues/26). The principles of `docs/screens.md` apply: very little text, icons first, one thing at a time. Quoted UI texts are examples, not final copy.

## First run

There is no welcome screen, tour, consent button or sample data. The empty screens do the work.

### Home without Routines

- A **hologram** of the first Routine, in the place where the real card will appear: a translucent card with a dashed outline, a faint icon, a plus sign and a short invitation as its name ("Your first routine"). A slow sheen in the colours of the Palette moves across it.
- The whole card is one button that opens a new Routine. It is not a sample Routine and cannot be started. After saving, the real, coloured card takes its place.
- The sheen stands still with `prefers-reduced-motion`. The text and the plus sign must meet AA contrast, however faint the rest of the card is.
- Exercises can be created while making the Routine, so nobody has to visit another screen first.
- Below it stand the cards of the Built-in plans ("Training plans", `docs/screens.md`), so that someone can start without making anything.
- Below those, a smaller button opens a backup, for someone who is changing devices.
- A lock icon with one sentence: "Everything stays on this device." It disappears once there is a Routine or a Session.

### Empty History and Progress

The same style, but quieter: a faint Session row in History and a faint chart line in Progress. No sheen and no button, so the hologram on Home is the only one that asks for action.

## Installing

| Where | What the app does |
| --- | --- |
| Browsers with `beforeinstallprompt` (Chrome, Edge) | The card starts the browser's own install dialog |
| Firefox for Android | The card opens a short picture guide: menu → add to Home Screen. Firefox has no `beforeinstallprompt`, so the app cannot start the install itself |
| iPhone and iPad, not installed | A screen before any data is entered, see below |
| Firefox on desktop, other browsers without the event, and the installed app | Nothing |

- **The card** appears on Home after the first finished Session, meaning its summary has shown, as a Session has no status. It can be dismissed and then never comes back. Installing stays available in Settings wherever the table offers it.
- **iPhone and iPad**: the first visit shows the install steps and the reason: Safari deletes a tab's data after 7 days without use, and data probably does not move to the installed app. A small option continues without installing. It is not a hard block, because we cannot test on a real iOS device.
- **A Shared Routine on an iPhone or iPad** shows before anything about installing: `/shared` comes before the screen of the first visit, which every other address still shows. "Add to my routines" then opens a sheet: a button that copies the link, the install steps with their reason, where to paste the link in the installed app ("New routine", then "Paste a shared routine"), and a small "Add without installing". That adds the Routine and counts as the choice to go on without installing. The sheet shows only while the screen of a first visit would, and meanwhile the page has no line about using TrueBeta somewhere else, as the sheet has it. The installed app and someone who chose before add at once. Not tried on a real device.

## System bars

In the installed app, the status bar has the colour of the screen (`surface`). In Chrome the navigation bar has the colour of the tab bar right above it (`card`). The page cannot colour the navigation bar: that takes the manifest, and the browsers read it differently.

| | Status bar | Navigation bar |
| --- | --- | --- |
| **Chrome** on Android | The page's `theme-color` tags | `theme_color` of the manifest |
| **Firefox** for Android | `theme_color` of the manifest. It ignores the page's tags | Black or white, depending on whether `background_color` is dark. No other colour is possible |

So there are two sets of manifests. Firefox gets its own by the user agent, every other browser the default one. A manifest holds one set of colours, so each set has a file for every Palette and mode:

| Palette, mode | Default: `theme_color` is `card` | Firefox: `theme_color` is `surface` |
| --- | --- | --- |
| Sunset, light | `manifest.webmanifest` | `manifest-firefox.webmanifest` |
| Sunset, dark | `manifest-dark.webmanifest` | `manifest-dark-firefox.webmanifest` |
| Pastel, light | `manifest-pastel.webmanifest` | `manifest-pastel-firefox.webmanifest` |
| Pastel, dark | `manifest-pastel-dark.webmanifest` | `manifest-pastel-dark-firefox.webmanifest` |

- `background_color` is `surface` in all eight, and so are the `theme-color` tags of the page, which also colour the bar in a browser tab (`docs/colours.md`).
- They differ in colours only. `id`, `start_url` and `scope` must stay the same: Firefox ignores an updated manifest with another start URL, and another `id` is another app.
- The default set keeps its file names, because installed apps know them.
- The app points its manifest link at the file that fits, at start and when the Palette, the mode or the phone's setting changes. The `theme-color` tags follow too.
- Firefox reserves the space of both bars, so the app cannot draw behind them.

Accepted limits:

- **Firefox**: after a change of colours, the bars are right only once the app has been opened again, possibly twice.
- **Chrome**: after a change of Palette or mode, the navigation bar keeps its old colour until Chrome updates the installed app, which a page cannot trigger. Chrome checks for a new manifest at most once a day, and applies it only with every window of the app closed, the phone charging and on Wi-Fi ([web.dev](https://web.dev/articles/manifest-updates)). A new version of the app with other colours arrives in the same way, without reinstalling. The same page advises against changing the manifest's URL, so an update after a change of Palette or mode is not certain.
- **Chrome** is expected to draw a thin grey line above a light navigation bar, and to show the status bar in `card` while the app starts.

What Chrome does has not been checked on a phone yet.

The display mode stays `standalone`: fullscreen would hide the clock and battery.

## Trust signals

### Settings

Short status lines, each with an icon:

- **Storage**: whether the browser granted persistent storage (`persisted()`). If not: "This browser may clear your data when storage is full", with a button to ask again and the backup button next to it.
- **Works offline**, with a check mark once the service worker has cached the app. There is no message elsewhere, and none when the device is offline, because everything keeps working.
- Installing, and saving and opening a backup.
- **Appearance**: the Palette and the mode (`docs/colours.md`).

When `persist()` is requested is set in ADR 0003. Firefox's permission prompt follows the first write, without an explanation beforehand.

### About this app

A screen of its own, opened from Settings, with little text:

- What the app is, in one sentence.
- Privacy: everything stays on this device until you share it yourself; no account, no server, no tracking.
- Share links: a link holds the Routine itself, so the app it is sent with has it too. After its last day TrueBeta no longer opens it, but it can still be read.
- Offline: the app works without internet.
- The credit of the Built-in plans, with links to the video and the article. It also stands on the page of each plan.
- The downside: clearing the browser's data or losing the device means losing the data, so make a backup.
- The version number.

### Backup notice

One notice on Home, with a button that makes a backup right away. It only appears when something has changed since the last backup.

| | Persistent storage granted | Refused |
| --- | --- | --- |
| Never backed up | 30 days after the first data | After 3 Sessions or 7 days after the first data, whichever comes first |
| Backed up before | Last backup more than 30 days ago | Last backup more than 14 days ago |
| Text | Suggests a backup | Also names the risk that the browser clears the data |

Dismissing it hides it for 14 days.

- **A change** is anything saved or deleted since then. A Session that was started and left empty is not one. A Merge is one when it brought something in and the device also held something the file lacks, however old the records are.
- **An opened backup counts as a backup**, made on the date of the file: after a Replace, and after a Merge when the device held nothing that the file lacks. So a new device does not ask at once. The date by the backup button in Settings does not change.
- The notice appears when Home is opened or the app comes back to the foreground, not while the athlete is looking at it.

There are no push notifications. A browser gives no warning before it clears data, so the app cannot know that it is about to happen, and a push message to a closed app needs a server.

### One card at a time

Home never shows more than one of these two cards. The backup notice goes first; the install card waits until Home is free.

The cards [after a break and after a Cycle](screens.md#home) do not count: they are about what to do next and stand at the top, also beside the backup or install card. An unanswered one cannot hold back the backup notice.

The dismissals and dates behind these cards are device-only state and are not in the export file.

## Updates

A new version takes over by itself, without a message, and never during a Session or while editing.

- The app checks for a new version when it opens and when it returns to the foreground.
- The new service worker is downloaded and **waits**. The app activates it and reloads when the user is on Home with no sheet open, and no other tab is busy.
- A tab is **busy** when it shows a Session, an editor, an import or an open sheet. After activation every tab reloads, so all tabs run the same version.
- When every tab is closed, the waiting version takes over at the next start, which is the browser's normal behaviour.
- A **Share link from a newer version** asks for the update itself: the page of the Shared Routine looks for one, lets it take over as Home does and reads the link again after the reload. It never reloads a tab twice for one link, and gives up after 15 seconds (`docs/share-link.md`).

### Implementation notes

- `vite-plugin-pwa` with `registerType: 'prompt'`, not `'autoUpdate'`: that one forces `skipWaiting`, which takes over in the middle of a Session. Instead of showing a prompt, the app sends the waiting worker `SKIP_WAITING` itself: `updateServiceWorker()` does nothing when it is called before registration has finished.
- Each tab reloads on `controllerchange`. The plugin's own reload skips the tab of a first visit.
- Screens mark their tab as busy with the `useBusy()` hook; every sheet does so by itself.
- Registration goes through `virtual:pwa-register`, which is bundled with the app and so passes the CSP. Set `injectRegister: false`, so it is not registered twice.
- The busy check: each busy tab holds a shared Web Lock, and the update asks for the same lock exclusively with `ifAvailable`. While a version waits on Home, it asks again every second.
- An old tab must not be left running against a database that a new version has migrated (ADR 0003). The rule that all tabs reload together covers this.
- Playwright should cover: an update waits during a Session, and is applied on Home.
