# Which signals Android allows when a rest is over

Research for [issue #57](https://github.com/Noodleyy/truebeta/issues/57), 27 December 2026. Facts only: what the app should do is decided in [#58](https://github.com/Noodleyy/truebeta/issues/58).

Read from source: Firefox for Android 162.0.3 and Chrome for Android 159 (both stable). Nothing was tried on a phone.

Marks: **[S]** a primary source says it. **[I]** inferred from sources. **[P]** only a test on the Pixel 9 can settle it.

## Answer

- **Firefox cannot vibrate.** `navigator.vibrate` no longer exists there. Chrome can, but only with the app in view.
- **Sound is the only signal that a page can time itself in both browsers**, with the app in view, after any earlier tap. It follows the media volume, not the ringer. A short sound made with Web Audio does not pause or lower music.
- **With another app in view or the screen off, no signal is dependable in either browser.** The page is stopped, so nothing runs when the rest ends. There is no way to schedule a notification ahead without a server.
- **A notification works in both browsers with permission**, but only when code runs at that moment, so in practice with the app in view.
- The Rest timer keeps the screen on, so "app in view" is the normal case. The lock is lost as soon as the app is hidden or the screen is switched off by hand [S: [Screen Wake Lock][s-wake]].

## At a glance

| Signal | Browser | App in view | Another app in view | Screen off or locked |
| --- | --- | --- | --- | --- |
| Vibration | Firefox | **No** [S] | No [S] | No [S] |
| Vibration | Chrome | **Yes**, after a tap [S] | No [S] | No [S] |
| Sound (Web Audio) | Firefox | **Yes**, after a tap [S] | Not dependable [I], [P] | Not dependable [I], [P] |
| Sound (Web Audio) | Chrome | **Yes**, after a tap [S] | Not dependable [I], [P] | Not dependable [I], [P] |
| Notification | Firefox | **Yes**, with permission [S] | Only if code still runs [I], [P] | Only if code still runs [I], [P] |
| Notification | Chrome | **Yes**, with permission [S] | Only if code still runs [I], [P] | Only if code still runs [I], [P] |

## Vibration

**Firefox for Android: gone.**

- It has not vibrated since version 79 (2020), and [bug 1653318][b1653318] on bringing it back is still open, at low priority [S].
- [Bug 1900037][b1900037] then switched the API off in version 129 (2024), because a call that does nothing breaks feature detection [S].
- In 162 the method is [behind the setting `dom.vibrator.enabled`][ff-webidl], which is [off on every platform][ff-prefs] and [not turned on for Android][ff-gvprefs] [S]. So `'vibrate' in navigator` is false [I].
- [MDN's compatibility data][bcd] still says for Firefox for Android that the call returns `true` and does nothing. That matches 79 to 128, not the current source [I].

**Chrome for Android: works, with limits.**

| Question | Answer |
| --- | --- |
| Permission | None. The page needs one earlier tap at any time since it opened, not a recent one [S: [source][cr-vib], [spec][s-vib]] |
| Hidden page | The call returns `false`, and a running vibration stops [S: [source][cr-vib]] |
| Phone on **Mute** | Chrome skips the vibration [S: [source][cr-vibj]] |
| Phone on **Vibrate** | Not blocked by Chrome [S: same source] |
| Do Not Disturb | "Total silence" and "alarms only" also set the ringer to silent; the ordinary (priority) mode does not [S: [Android source][a-zen]]. What that does to Chrome's vibration: [P] |
| Touch feedback off in Android | Chrome 159 passes no purpose with its vibration. Android then treats a short one as [touch feedback][a-vibsvc], so with touch feedback off it is probably dropped [I]. [Newer Chrome source][cr-vibmain] says so (up to 1000 ms) and fixes it by marking it as media; that is not in 159 [S] |
| Vibration off in Android, or battery saver | Android blocks it [S: [source][a-vibset]] |

## Sound

| Question | Firefox | Chrome |
| --- | --- | --- |
| Needed first | One earlier tap in the page [S: [source][ff-auto]] | One earlier tap in the page [S: [source][cr-auto]] |
| Web Audio and playing music | Does not claim the sound output, so music plays on [I from [this][ff-dest] and [this][ff-ctrl]] | "Completely ignored for Android audio focus", so music plays on [S: [session][cr-session], [context][cr-ctx]] |
| `<audio>`, short | Under 3 s: as Web Audio [S: [source][ff-elem]] | Up to 5 s: [music is lowered][cr-session], then comes back [S: [length][cr-type], [Android][a-focus]] |
| `<audio>`, longer | From 3 s: [takes over the output][ff-focus], so music fades out and is not asked to resume [S: [Android][a-focus]] | Over 5 s, or of unknown length: the same [S] |

- **Silent mode**: Android has separate volumes for media and for ring and notifications, and "Mute" is about calls and notifications [S: [Android Help][a-volume]]. So a page's sound probably still plays on Mute or Vibrate, and is silent when the media volume is zero [I], [P].
- **Do Not Disturb**: media is an own switch in its settings [S: [Pixel Help][a-dnd]]. Only "total silence", or a mode that does not allow media, mutes it [S: [Android source][a-zen]].
- After a reload, HTML carries the earlier tap over [S: [HTML][s-act]]. After the app was closed and opened again, a new tap is needed [I].

## Another app in view, or screen off

What stops the page:

- **Chrome** freezes a hidden, silent page after 1 minute [S: [switch][cr-feat], [delay][cr-sched]].
- **Firefox** for Android suspends a page that is not active, unless Web Audio is running or media is playing [S: [rule][ff-suspend], [Web Audio][ff-ctx]]. It counts as not active once its view is gone, such as with another app in front [I from [GeckoView][ff-gv]].
- **Android 14 and later** freezes an app's process 10 seconds after it becomes "cached" [S: [AOSP][a-freeze]]. When a browser reaches that state: [P].

Why sound does not get around it:

- An audio context left running keeps a Firefox page awake, and audible sound keeps a Chrome page from being frozen [S: [Firefox][ff-ctx], [Chrome][cr-sched]].
- But **Android 17** silences apps in the background without a foreground service, without an error [S: [Android][a-bg]]. In Firefox that service comes with controllable media (3 s or longer), not with Web Audio [I from [this][ff-svc] and [this][ff-ctrl]]. In Chrome, Web Audio does not join the media session either, so probably the same [I], [P].
- Playing a long track for the whole rest might survive, but it takes over the output, so it stops the athlete's music [I].

## Notification

| Question | Firefox | Chrome |
| --- | --- | --- |
| Permission | Asked once, and only [from a tap][bcdn] [S] | Asked once; a tap is not required [S: [MDN data][bcdn]] |
| Android's own permission | Needed for the browser or installed app since Android 13 [S: [Android][a-perm]]. Which one it is for the installed app: [P] | The same |
| How to show it | From the page or the service worker [S: [MDN data][bcdn]] | Only `registration.showNotification()`; `new Notification()` throws [S: [MDN data][bcdn]]. The page may call it, no push needed |
| Sound | Channel of [default importance][ff-notif]: makes a sound, does not pop up [S: [Android][a-chan]] | [The same][cr-chan] [S] |
| Own vibration pattern | Not supported [S: [setting off][ff-prefs]] | No effect since Android 8 [S: [MDN data][bcds]] |
| Vibrates at all | Decided by the phone and the channel's settings [P] | The same [P] |

- **Silent mode**: no sound on Vibrate or Mute, and no vibration on Mute [S: [Android][a-ringer]].
- **Do Not Disturb**: mutes notifications in every mode, unless the user allows that app [S: [Android source][a-zen], [Pixel Help][a-dnd]].
- **Playing music**: whether it is lowered for the notification sound: [P].
- **Scheduling ahead**: Chrome tried this (Notification Triggers) and lists it under "No longer pursuing" [S: [Chrome][trig]]; in 159 it is still [experimental][cr-flags] [S]. Nothing like it was found in Firefox.
- **A timer in the service worker** is no substitute: both browsers stop an idle worker after about 30 seconds [S: [Firefox][ff-alljs], [Chrome][cr-sw]].
- Web push reaches a closed app, but needs a server.

## What TrueBeta's headers block

From `docs/deployment.md`:

| Header | Effect |
| --- | --- |
| CSP `default-src 'none'`, no `media-src` | **Blocks every `<audio>` source**, also the app's own files, `data:` and `blob:` [S: [CSP][s-csp]]. `media-src 'self'` would allow own files |
| CSP `connect-src 'self'` | Allows fetching an own sound file and playing it with Web Audio [S: [CSP][s-cspconn]]. A `data:` URL is blocked, and Vite inlines small assets as `data:` [I] |
| (none) | A tone generated with Web Audio loads nothing, so the CSP does not touch it [I] |
| `Permissions-Policy` | Names only camera, microphone and geolocation. It blocks none of the three signals, nor the wake lock [I] |

A sound file also has to be in the service worker's precache to work offline [I].

## Only the Pixel 9 can settle

1. **Sound in view**: is a short Web Audio tone heard on Mute, on Vibrate and in ordinary Do Not Disturb, in both browsers? Does music really play on, also over Bluetooth?
2. **Chrome vibration**: is it felt in Vibrate mode, in Do Not Disturb, and with touch feedback off? Does it differ below and above 1 second?
3. **Hidden**: with another app in view, and with the screen locked, does anything still arrive after 10 seconds, 90 seconds and 3 minutes? Try a sound scheduled ahead in Web Audio, and a notification from a timer.
4. **Notification in view**: does it sound or vibrate, and does it lower the music?
5. **Permission**: which app name does Android ask for, the browser or TrueBeta?

[bcd]: https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json
[bcdn]: https://github.com/mdn/browser-compat-data/blob/main/api/Notification.json
[bcds]: https://github.com/mdn/browser-compat-data/blob/main/api/ServiceWorkerRegistration.json
[b1900037]: https://bugzilla.mozilla.org/show_bug.cgi?id=1900037
[b1653318]: https://bugzilla.mozilla.org/show_bug.cgi?id=1653318
[ff-webidl]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/dom/webidl/Navigator.webidl#L141-L148
[ff-prefs]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/modules/libpref/init/StaticPrefList.yaml
[ff-gvprefs]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/mobile/android/app/geckoview-prefs.js
[ff-suspend]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/docshell/base/BrowsingContext.cpp#L3558-L3568
[ff-gv]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/mobile/android/geckoview/src/main/java/org/mozilla/geckoview/GeckoView.java
[ff-ctx]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/dom/media/webaudio/AudioContext.cpp
[ff-dest]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/dom/media/webaudio/AudioDestinationNode.cpp
[ff-elem]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/dom/media/mediaelement/HTMLMediaElement.cpp
[ff-ctrl]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/dom/media/mediacontrol/MediaController.cpp
[ff-auto]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/dom/media/autoplay/AutoplayPolicy.cpp
[ff-focus]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/mobile/android/android-components/components/feature/media/src/main/java/mozilla/components/feature/media/focus/AudioFocusControllerV26.kt
[ff-svc]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/mobile/android/android-components/components/feature/media/src/main/java/mozilla/components/feature/media/service/MediaSessionServiceDelegate.kt
[ff-notif]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/mobile/android/android-components/components/feature/webnotifications/src/main/java/mozilla/components/feature/webnotifications/WebNotificationFeature.kt
[ff-alljs]: https://github.com/mozilla-firefox/firefox/blob/cd01a6e725b0006ca5104f4e65cc1633f2c473ef/modules/libpref/init/all.js
[cr-vib]: https://github.com/chromium/chromium/blob/159.0.8154.112/third_party/blink/renderer/modules/vibration/vibration_controller.cc
[cr-vibj]: https://github.com/chromium/chromium/blob/159.0.8154.112/services/device/vibration/android/java/src/org/chromium/device/vibration/VibrationManagerAndroid.java
[cr-vibmain]: https://github.com/chromium/chromium/blob/30de15b2467a5279fbb971d5f260c601c51aa17e/services/device/vibration/android/java/src/org/chromium/device/vibration/VibrationManagerAndroid.java
[cr-feat]: https://github.com/chromium/chromium/blob/159.0.8154.112/third_party/blink/common/features.cc#L2235-L2247
[cr-sched]: https://github.com/chromium/chromium/blob/159.0.8154.112/third_party/blink/renderer/platform/scheduler/main_thread/page_scheduler_impl.cc
[cr-session]: https://github.com/chromium/chromium/blob/159.0.8154.112/content/browser/media/session/media_session_impl.cc
[cr-type]: https://github.com/chromium/chromium/blob/159.0.8154.112/media/base/media_content_type.cc
[cr-ctx]: https://github.com/chromium/chromium/blob/159.0.8154.112/third_party/blink/renderer/modules/webaudio/audio_context.cc
[cr-auto]: https://github.com/chromium/chromium/blob/159.0.8154.112/third_party/blink/renderer/core/html/media/autoplay_policy.cc
[cr-chan]: https://github.com/chromium/chromium/blob/159.0.8154.112/chrome/browser/notifications/android/java/src/org/chromium/chrome/browser/notifications/channels/SiteChannelsManager.java
[cr-flags]: https://github.com/chromium/chromium/blob/159.0.8154.112/third_party/blink/renderer/platform/runtime_enabled_features.json5
[cr-sw]: https://github.com/chromium/chromium/blob/159.0.8154.112/third_party/blink/public/mojom/service_worker/service_worker.mojom
[trig]: https://developer.chrome.com/docs/web-platform/notification-triggers
[a-vibset]: https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/services/core/java/com/android/server/vibrator/VibrationSettings.java
[a-vibsvc]: https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/services/core/java/com/android/server/vibrator/VibratorManagerService.java
[a-zen]: https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/services/core/java/com/android/server/notification/ZenModeHelper.java
[a-ringer]: https://developer.android.com/reference/android/media/AudioManager#RINGER_MODE_SILENT
[a-volume]: https://support.google.com/android/answer/9082609
[a-dnd]: https://support.google.com/pixelphone/answer/6111295
[a-focus]: https://developer.android.com/media/optimize/audio-focus
[a-bg]: https://developer.android.com/about/versions/17/changes/bg-audio
[a-freeze]: https://source.android.com/docs/core/perf/cached-apps-freezer
[a-chan]: https://developer.android.com/develop/ui/views/notifications/channels
[a-perm]: https://developer.android.com/develop/ui/views/notifications/notification-permission
[s-vib]: https://www.w3.org/TR/vibration/
[s-wake]: https://www.w3.org/TR/screen-wake-lock/
[s-act]: https://html.spec.whatwg.org/multipage/interaction.html#sticky-activation
[s-csp]: https://www.w3.org/TR/CSP3/#directive-media-src
[s-cspconn]: https://www.w3.org/TR/CSP3/#directive-connect-src
