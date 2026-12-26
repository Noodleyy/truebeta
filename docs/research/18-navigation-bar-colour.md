# What colours the navigation bar of an installed app on Android

Research for [#18](https://github.com/Noodleyy/truebeta/issues/18) (map [#17](https://github.com/Noodleyy/truebeta/issues/17)), read on 2026-12-26. Nothing was run on a phone.

**V** = read in source or official docs. **I** = inferred from them. **U** = unknown.

Versions read: Chrome `159.0.8154.112` (and flags in `160.0.8195.60`), Firefox for Android `release` branch at `e23cd165`, version 162.0.3.

## Answer

| | Navigation bar | Status bar |
| --- | --- | --- |
| Chrome (installed WebAPK) | the manifest's `theme_color`, **as baked into the installed APK** | the page's `theme-color` tag, live |
| Firefox | black or white, by whether `background_color` is dark | `theme_color` |

The hypothesis holds in the code: Chrome paints the bar `surface` (our `theme_color`), and the tab bar is `card`. It is not the only possible cause, because Chrome's baked colour can also belong to another mode or Palette than the one on screen.

## Chrome

- **V** An installed app's navigation bar takes the toolbar colour from the install data, which is the manifest's `theme_color`. No custom colour means the platform default. The page's `theme-color` tag, `background_color`, `color-scheme` and page content are not read. The flag `WebAppNavigationBarThemeColor` is on by default ([WebappIntentDataProvider][wip], [WebApkIntentDataProviderFactory][factory], [flags][flags]).
- **V** This is new. Before, Chrome left the bar at the platform default ([commit 0a6ab4f0][c1], 2026-08-06). The code is in the tags from `153.0.7996.0`, not in `153.0.7993.0`; 154 reached stable in early October 2026 ([releases][rel]).
- **V** The status bar is different: inside the app's scope it follows the page's theme colour ([SharedActivityCoordinator][sac], [BrowserServicesThemeColorProvider][tcp]). This explains a right status bar above a wrong navigation bar.
- **V** A light navigation bar also gets a divider of 12% black; a dark one gets none ([CustomTabNavigationBarController][nav]). **I** In light mode this is a hairline under the tab bar even with matching colours.
- **V** Chrome's manifest parser reads no dark colour ([manifest_parser.cc][parser]). **I** So the bar cannot follow the phone's or the app's light/dark: it keeps the colour of the manifest that was current at install or at the last update.
- **V** No code path here tells gesture from three-button navigation. When the activity is edge-to-edge for Android's sake, Chrome draws the colour itself and turns off Android's contrast scrim ([EdgeToEdgeSystemBarColorHelper][helper]). **I** Both navigation modes show the same colour.

### Drawing behind the bar

- **V** A standalone installed app does not draw behind the bar by default. The path that would is behind `WebAppShortEdgesCutoutMode` (off) and its `enable_standalone` parameter (false) ([BaseCustomTabActivity][bcta], [ChromeFeatureList][cfl], [flags][flags]). The only other edge-to-edge path for this kind of window is the Custom Tabs media viewer ([BaseCustomTabRootUiCoordinator][root]).
- **I** So `viewport-fit=cover` changes nothing at the bottom and `env(safe-area-inset-bottom)` is 0. A browser tab behaves differently.
- **U** Whether Google turns the flag on for some users from its server. If it does, the tab bar's `card` background would fill the bar by itself (the bar turns transparent), and the top of every screen would have to handle `env(safe-area-inset-top)` too.

### When a change arrives

- **V** Colours are baked into the APK. On a launch, at most once a day (30 days after failures), Chrome fetches the manifest; a changed `theme_color` or `background_color` schedules an update that waits for unmetered network and charging ([WebApkUpdateManager][upd], [WebappDataStorage][store]). It also needs the app closed ([web.dev][webdev]).
- **V** A changed manifest URL is accepted when the manifest `id` is the same, as ours is (`/`) ([webapk_update_data_fetcher.cc][fetcher]). [web.dev][webdev] still advises against changing it. This replaces the worry under *System bars* in `docs/first-run-install-update.md`.
- **I** With mode System and a phone that switches light/dark, each daily check may compare a different manifest and rebuild the APK again, always one step behind.
- **V** `about://webapks` shows the installed theme colour and the last check, and its Update button skips the wait for charging ([about_webapks.ts][about], [WebApkUpdateManager][upd]).

## Firefox

- **V** The bar is `#000000` if `background_color` is dark, else `#ffffff`; `theme_color` goes to the status bar. Without both manifest colours, Firefox sets neither ([WebAppManifest.kt][manifest]). Mode, Palette and phone theme matter only through which manifest is stored.
- **V** The content is padded by the system bars, not drawn behind them ([ExternalAppBrowserFragment][fragment], [Window.kt][window]), and the colours are painted on the window behind ([Window.kt][window]). **I** `env(safe-area-inset-bottom)` is 0 and `viewport-fit=cover` changes nothing.
- **V** Android 15 puts an 80% opaque layer behind **three-button** navigation unless an app turns it off ([Android docs][a15]). **U** Whether Firefox's installed apps end up with it. Gesture navigation has none.
- **V** A fetched manifest with the same start URL replaces the stored one ([ManifestUpdateFeature][mupd]); the colours are set from the stored one when the app's session is created ([WebAppIntentProcessor][intent]). **I** A change shows after the app is opened once and then fully closed and opened again.
- **V** [Bug 1796435](https://bugzilla.mozilla.org/show_bug.cgi?id=1796435) (navigation bar colour for web apps) is still open. [1813875](https://bugzilla.mozilla.org/show_bug.cgi?id=1813875) did not fix it. 1927184, 1981861 and 1971473 are about Firefox's own screens and Custom Tabs.
- **I** In light mode, white equals `card` in both Palettes, so Firefox should already match there. In dark it is black against `#231735` (Sunset) or `#1e202c` (Pastel).

## Options

Target: status bar `surface`, navigation bar `card`.

1. **Manifest `theme_color` = `card` for Chrome; keep the page's `theme-color` tags at `surface`.** **I** Chrome then shows `surface` above and `card` below. Limits: the bar stays as baked (wrong after a change of mode or Palette until Chrome updates, and it never follows the phone with mode System); a hairline in light mode; the splash screen's status bar becomes `card`.
   - Firefox takes its status bar from the same field, so it needs its own manifest with `theme_color` = `surface`, picked by the app (user agent), or it gets a `card` status bar.
2. **No `theme_color` in Chrome's manifest.** **V** The bar is then the platform default. **I** It follows the phone's light/dark. **U** Its exact colour, so whether it can pass for `card`.
3. **Wait for edge-to-edge.** The only route to an exact, live match. Already prepared: `viewport-fit=cover` and the tab bar's inset padding. Not ours to switch on.
4. **Firefox:** nothing to do. Black or white, already accepted in #17.

## Checklist for the phone

Set the phone and the app to **dark**, Sunset: `card` `#231735`, `surface` `#150c22` and black are then three different colours. Take screenshots and read the pixel colour of the navigation bar.

1. Note the Chrome and Firefox versions and whether navigation is gesture or three-button. Chrome below 154: update and start again.
2. Chrome, `about://webapks`: is TrueBeta listed (if not, it is only a shortcut)? Note Theme color, Manifest URL and Last Update Check Time.
3. Open the installed app. Bar = `#150c22`: Chrome works as built; the cause is `surface` against `card`.
4. Bar = the Theme color of step 2 but another colour than the current `surface` (such as `#fbf5f7`): stale or other-mode baked colour. Press Update, open the app, close it, wait, then reopen and repeat step 2.
5. Bar is neither: note the colour. Also check `chrome://flags` for a web app cutout or edge-to-edge override.
6. Reinstall from the app in dark mode (a clean baseline), then switch the app to light. Expected: status bar changes at once, navigation bar does not.
7. Firefox, installed from the app in dark: expected `#000000`. From light: `#ffffff`. Dark grey or tinted with three buttons: Android's contrast layer. White while dark: the stored manifest is the light one.
8. Switch between gesture and three-button navigation and repeat 3 and 7. Expected: same colours.

[wip]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/android/java/src/org/chromium/chrome/browser/webapps/WebappIntentDataProvider.java
[factory]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/android/java/src/org/chromium/chrome/browser/webapps/WebApkIntentDataProviderFactory.java
[flags]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/browser/flags/android/chrome_feature_list.cc
[cfl]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/browser/flags/android/java/src/org/chromium/chrome/browser/flags/ChromeFeatureList.java
[c1]: https://github.com/chromium/chromium/commit/0a6ab4f0e2ce17e572b05400ae6eacd7fc5389f0
[rel]: https://chromiumdash.appspot.com/releases?platform=Android
[sac]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/android/java/src/org/chromium/chrome/browser/browserservices/ui/SharedActivityCoordinator.java
[tcp]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/android/java/src/org/chromium/chrome/browser/customtabs/features/toolbar/BrowserServicesThemeColorProvider.java
[nav]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/android/java/src/org/chromium/chrome/browser/customtabs/features/CustomTabNavigationBarController.java
[parser]: https://github.com/chromium/chromium/blob/160.0.8195.60/third_party/blink/renderer/modules/manifest/manifest_parser.cc
[helper]: https://github.com/chromium/chromium/blob/159.0.8154.112/ui/edge_to_edge/android/java/src/org/chromium/ui/edge_to_edge/EdgeToEdgeSystemBarColorHelper.java
[bcta]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/android/java/src/org/chromium/chrome/browser/customtabs/BaseCustomTabActivity.java
[root]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/android/java/src/org/chromium/chrome/browser/customtabs/BaseCustomTabRootUiCoordinator.java
[upd]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/android/java/src/org/chromium/chrome/browser/webapps/WebApkUpdateManager.java
[store]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/android/java/src/org/chromium/chrome/browser/webapps/WebappDataStorage.java
[fetcher]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/browser/android/webapk/webapk_update_data_fetcher.cc
[about]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/browser/resources/webapks/about_webapks.ts
[webdev]: https://web.dev/articles/manifest-updates
[manifest]: https://github.com/mozilla-firefox/firefox/blob/e23cd165345170b3e6c355b50937a8b0247c94d6/mobile/android/android-components/components/feature/pwa/src/main/java/mozilla/components/feature/pwa/ext/WebAppManifest.kt
[fragment]: https://github.com/mozilla-firefox/firefox/blob/e23cd165345170b3e6c355b50937a8b0247c94d6/mobile/android/fenix/app/src/main/java/org/mozilla/fenix/customtabs/ExternalAppBrowserFragment.kt
[window]: https://github.com/mozilla-firefox/firefox/blob/e23cd165345170b3e6c355b50937a8b0247c94d6/mobile/android/android-components/components/support/ktx/src/main/java/mozilla/components/support/ktx/android/view/Window.kt
[mupd]: https://github.com/mozilla-firefox/firefox/blob/e23cd165345170b3e6c355b50937a8b0247c94d6/mobile/android/android-components/components/feature/pwa/src/main/java/mozilla/components/feature/pwa/feature/ManifestUpdateFeature.kt
[intent]: https://github.com/mozilla-firefox/firefox/blob/e23cd165345170b3e6c355b50937a8b0247c94d6/mobile/android/android-components/components/feature/pwa/src/main/java/mozilla/components/feature/pwa/intent/WebAppIntentProcessor.kt
[a15]: https://developer.android.com/about/versions/15/behavior-changes-15
