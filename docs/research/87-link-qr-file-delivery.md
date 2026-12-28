# How a link, QR code or file reaches the installed app

Research for [ticket 87](https://github.com/Noodleyy/truebeta/issues/87), 28 December 2026. It gives facts, trade-offs and recommendations; the decisions belong to tickets 89 to 94.

How sure each claim is:

- **[D]** documented, or read in a specification, the browser's source or its bug tracker (link given). Source files were read on their main branch, so a released version may differ slightly.
- **[M]** measured here with a script.
- **[I]** inferred from the above.
- **[U]** untested: needs a try on a real phone. Nothing in this file was tried on one.

## Short answer

- **A Routine fits everywhere.** A Routine with 8 Exercises, without ids, is a link of about 450 to 660 characters. That fits in a QR code of moderate density and in one chat message.
- **A year of Sessions does not.** It is about 55 kB compressed, or a link of 75,000 characters: 19 times the largest QR code even as bare bytes, and past the limit of chat apps. "Everything" needs a file or another route (ticket 88).
- **A link opens in the phone's default browser, and that decides whose data it reaches.** With Chrome as default and the app installed from Chrome, it should open the installed app. With Firefox, a link opens a normal tab, but with the same data as the app. If the app is installed from a browser that is *not* the default, the data ends up in the wrong place, and the app cannot detect or repair that by itself.
- **So the installed app needs a way in that does not depend on links**: paste a link, or open a file. Both work in every browser, with no change to the security headers.
- **The part after `#` is not sent to our host.** The chat service, the browser history and anyone who gets the link can still read it.
- **The phone's own camera app is enough** to scan a QR code that holds a link. Scanning inside the app is only needed to get past the wrong-browser problem, or to scan with a PC's webcam. It requires a changed `Permissions-Policy` and a decoder library.
- **Sharing a link through the share menu works in Chrome and Firefox on Android. Sharing a file only works in Chrome**, and not as `.json`: `.txt` is allowed. Receiving from the share menu (`share_target`) works only in a Chrome install.
- **Nothing in the CSP blocks links, showing QR codes, sharing or compression.** Only the camera is blocked today, by `Permissions-Policy`.

Recommendation: one link that carries the Routine after the `#`, shown as a QR code and offered to the share menu and the clipboard, plus "paste a link" in the app. Use the file for everything. Leave `share_target`, `file_handlers` and scanning in the app for later.

## Links: installed app or browser tab?

| Where the link is tapped | What opens | Data it reaches |
| --- | --- | --- |
| Android, default Chrome, app installed from Chrome | The installed app [D, U] | Chrome's, the same for app and tab |
| Android, default Firefox, app added from Firefox | A normal Firefox tab [D] | Firefox's, the same for app and tab [I] |
| Android, default Firefox, app installed from Chrome | A Firefox tab [I, U] | **Firefox's: the wrong one** |
| Android, default Chrome, app added from Firefox | A Chrome tab [I] | **Chrome's: the wrong one** |
| Android, inside a chat app's own WebView | A page in that app [I] | **That app's own: lost to the athlete** |
| PC, Chrome 139 or later, link clicked in Chrome | The installed app, unless the user opted out [D] | Chrome's profile |
| PC, Firefox (web apps on Windows since 143) | A normal tab [D] | That Firefox profile [I]; an app made in a container has that container's |
| iPhone, app on the Home Screen | Expected to be Safari, not the app [I, U] | **Safari's: apart from the app's [D]** |

Evidence:

- **Chrome on Android** installs a real Android package (WebAPK) that registers for every URL in the app's scope, and it uses the current Chrome profile for storage, so app and tab share data ([web.dev, WebAPKs](https://web.dev/articles/webapks)). Typing the address in Chrome opens a tab; that is by design (same page).
- **The default browser comes first.** Since Android 12 a WebAPK is not a verified app, so Android opens the default browser. Chrome then passes the link on to the WebAPK itself, as a workaround. The source says so in a comment ([ExternalNavigationHandler.java](https://github.com/chromium/chromium/blob/main/components/external_intents/android/java/src/org/chromium/components/external_intents/ExternalNavigationHandler.java), at `crbug.com/1232514`; [bug](https://crbug.com/1232514)). From this follows that with Firefox as default, Chrome never gets the chance [I].
- **The athlete can change this per app.** Android lets a user link an unverified app to a domain: *Open by default*, then *Add link* ([Android, Verify App Links](https://developer.android.com/training/app-links/verify-applinks)). That this works for our WebAPK, also with Firefox as default, is inferred [I, U]. Chrome's source also respects the user's choice there to switch link handling off ([ExternalNavigationDelegateImpl.java](https://github.com/chromium/chromium/blob/main/chrome/android/java/src/org/chromium/chrome/browser/externalnav/ExternalNavigationDelegateImpl.java)).
- **Firefox for Android** installs no package, but a pinned shortcut that starts Firefox with an intent of its own ([WebAppShortcutManager.kt](https://github.com/mozilla-firefox/firefox/blob/main/mobile/android/android-components/components/feature/pwa/src/main/java/mozilla/components/feature/pwa/WebAppShortcutManager.kt), [WebAppIntentProcessor.kt](https://github.com/mozilla-firefox/firefox/blob/main/mobile/android/android-components/components/feature/pwa/src/main/java/mozilla/components/feature/pwa/intent/WebAppIntentProcessor.kt)). Switching from a link to the installed web app is an open request ([bug 1807437](https://bugzilla.mozilla.org/show_bug.cgi?id=1807437)).
- **Chrome on a PC**: see [Navigation management](https://developer.chrome.com/docs/capabilities/pwa-navigation-management). A link clicked in another program, such as a desktop mail client, goes to the default browser first [I].
- **Firefox on a PC**: links within an app's scope open in a normal tab; opening the app instead is a request from November 2026 ([bug 2096372](https://bugzilla.mozilla.org/show_bug.cgi?id=2096372)). Web apps are tied to the container they are made in ([Firefox docs](https://firefox-source-docs.mozilla.org/browser/components/taskbartabs/docs/index.html)). For the version, see [Mozilla support](https://support.mozilla.org/en-US/kb/web-apps-firefox-windows).
- **iPhone**: the data of Home Screen web apps is "kept isolated from Safari" ([WebKit](https://webkit.org/tracking-prevention/)). No primary source was found for where a tapped link opens.
- **In-app browsers**: a chat app may use a Custom Tab, which shares the browser's state, or a WebView, which does not ([Chrome, Custom Tabs](https://developer.chrome.com/docs/android/custom-tabs)). Which chat app uses which was not checked [U].

### What the app can do about the wrong browser

- It **cannot see** that the athlete's data is in another browser. The page can only see that this browser has no data, which looks the same as a new user.
- Chrome on Android can tell a page that the PWA is installed (`getInstalledRelatedApps`, [MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json)), but only about Chrome itself, where the data is shared anyway. It adds little.
- What does work: when there is no data yet, the receiving page can say so in one line and offer **Copy link**; the installed app then offers **Paste a link**. A plain text field needs no permission and works in all browsers, also on an iPhone.

### Opening a link while the app is running

- On a phone, only one app window exists. The default `launch_handler` value `auto` then reuses it ([Chrome, Launch Handler](https://developer.chrome.com/docs/web-platform/launch-handler)). So a link can navigate away from an open Session [I, U].
- If only the part after `#` differs from the open page, the browser does not load the page again, so the app must also listen for `hashchange` [I].
- `launchQueue`, which would let the app decide, is not available in Chrome on Android ([MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/LaunchQueue.json)).

## Length and privacy of a link

| Limit | Characters | Source |
| --- | --- | --- |
| Chrome, whole URL | 2 MB | [D] [Chromium URL guidelines](https://chromium.googlesource.com/chromium/src/+/main/docs/security/url_display_guidelines/url_display_guidelines.md#url-length) |
| Firefox, whole URL | 1,048,576 | [D] `network.standard-url.max-length` in [StaticPrefList.yaml](https://github.com/mozilla-firefox/firefox/blob/main/modules/libpref/init/StaticPrefList.yaml) |
| Safari | No documented figure found | |
| Android, everything passed between two apps at one time | 1 MB in total | [D] [TransactionTooLargeException](https://developer.android.com/reference/android/os/TransactionTooLargeException) |
| Telegram message | 4,096 | [D] for bots: [Bot API](https://core.telegram.org/bots/api#sendmessage); [I] for people |
| Signal message, kept in the message itself | 2 KiB | [D] [SignalServiceMessageLimits.kt](https://github.com/signalapp/Signal-Android/blob/main/lib/libsignal-service/src/main/java/org/whispersystems/signalservice/api/messages/SignalServiceMessageLimits.kt) |
| Signal message, sent as a long text | 64 KiB | [D] [MessageUtil.kt](https://github.com/signalapp/Signal-Android/blob/main/app/src/main/java/org/thoughtcrime/securesms/util/MessageUtil.kt) |
| WhatsApp message | 65,536 is widely repeated, but only by third parties | [U] |

- **Aim for a link under 2,000 characters.** That stays within every limit above, and every Routine measured below fits when ids are left out.
- No documentation was found on what chat apps do with one very long link: whether all of it stays tappable is [U]. Two risks to test: an app that reads `_` or `*` as markup, and one that drops a `-` or `_` at the end. The base64url alphabet has both `-` and `_`, so end the link with a letter or digit [I].
- If a chat or social app replaces the link by a short one of its own, that service stores the whole link, data included [I]. A redirect normally keeps the fragment ([RFC 9110, section 10.2.2](https://www.rfc-editor.org/rfc/rfc9110#section-10.2.2)).

### Does the fragment stay off the server?

- **Yes, off ours.** Fragments "are not sent in requests" ([RFC 9110, section 17.11](https://www.rfc-editor.org/rfc/rfc9110#section-17.11)), and the browser must leave them out of the `Referer` (section 10.1.3). The host sees only the path, such as `/r`, and with the service worker installed usually nothing at all [I].
- **A preview shows no Routine.** A chat app that fetches the page gets our generic `index.html`, without the fragment, and without running the app [I]. So the card can never name the Routine; the sender's text can.
- **It is not secret.** It is in the chat, in clipboard history, in the browser's history (and that of synced devices), and readable by extensions and scripts on the page (same RFC section). `history.replaceState` can take it out of the address bar after reading; whether that also cleans the history entry everywhere is [U].
- Data in the *query* (`?r=…`) would be sent to the host. Never use that.

## QR codes

### Capacity

Bytes for the whole link in byte mode, at error correction L and M. Module counts and the maximum come from [DENSO WAVE](https://www.qrcode.com/en/about/version.html), the values in between from the `qrcode` package [M]. The last column is the size of one module when the code, including its white edge of 4 modules, is shown 60 mm wide.

| Version | Modules | L | M | Module at 60 mm |
| --- | --- | --- | --- | --- |
| 10 | 57 | 271 | 213 | 0.92 mm |
| 15 | 77 | 520 | 412 | 0.71 mm |
| 20 | 97 | 858 | 666 | 0.57 mm |
| 25 | 117 | 1,273 | 997 | 0.48 mm |
| 30 | 137 | 1,732 | 1,370 | 0.41 mm |
| 40 | 177 | 2,953 | 2,331 | 0.32 mm |

- Google's scanner library asks for at least 2 camera pixels per module, and warns about poor focus ([ML Kit](https://developers.google.com/ml-kit/vision/barcode-scanning/android)). On paper even version 40 then fits in a full HD image. In practice focus, glare, moiré and a shaking hand decide [I].
- **Working limit to test: version 20, about 850 bytes at L.** This is a judgement, not a documented limit [U]. A PC screen can show the code larger than a phone can.
- A code on a screen does not get dirty or torn, so level L is a sensible choice [I].
- Always draw it dark on white with its edge of 4 modules ([DENSO WAVE](https://www.qrcode.com/en/howto/code.html)), also in dark mode [I].
- Writing the data in the QR code as decimal digits is denser than base64url: 326 bytes of data go from version 14 to version 12 [M]. The app would then have to read two spellings of a link. Probably not worth it for a Routine.

### Is the phone's camera app enough?

- **Yes, for a code that holds an `https` link.** Pixel Camera recognises it and shows a link to tap; *Camera scan suggestions* must be on. Quick Settings has a scanner too ([Pixel Camera Help](https://support.google.com/pixelcamera/answer/16561572)).
- The tap then follows the rules for links above, so the default browser decides. That the Google scanner passes on a link of 500 or more characters whole is [U].
- A code that holds bare data instead of a link is useless to a camera app [I]. Always put a link in it.

### Scanning inside the app

| | |
| --- | --- |
| `BarcodeDetector` | Chrome on Android (needs Google Play services), ChromeOS and macOS. **Not Chrome on Windows or Linux, not Firefox, not Safari** by default ([MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/BarcodeDetector.json), [Chrome](https://developer.chrome.com/docs/capabilities/shape-detection)) |
| A library in plain JavaScript | [`qr`](https://github.com/paulmillr/qr): MIT or Apache-2.0, no dependencies, encodes and decodes; 11.5 kB for both according to its README. No `eval` or WebAssembly found in its source, so it should pass our CSP [I]. [`jsqr`](https://github.com/cozmo/jsQR) only decodes |
| A library in WebAssembly, such as `zxing-wasm` | Blocked by our CSP: it needs `'wasm-unsafe-eval'` ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src)). Avoid |
| Camera | `getUserMedia` asks for permission. Showing the live picture through `srcObject` should need no `media-src`, because it is not a fetched URL [I, U] |

A way without camera permission: `<input type="file" accept="image/*" capture>` opens the phone's camera app and returns one photo to decode. It needs a decoder, but no header change [I, U].

**Phone to PC**: a PC without a webcam cannot scan at all, and Chrome on Windows has no `BarcodeDetector`. QR codes work well from PC to phone and poorly the other way.

## Files and the share menu

### Sending with `navigator.share`

| | Text and URL | Files |
| --- | --- | --- |
| Chrome on Android | Yes | Yes, from 76 |
| Firefox on Android | Yes | **No** ([bug 1635700](https://bugzilla.mozilla.org/show_bug.cgi?id=1635700)) |
| Chrome on a PC | Yes, on all systems from 128 | Yes, from 89 |
| Firefox on a PC | No: off by default, on Windows on in Nightly only | No |
| Safari on iOS | Yes | Yes, from 14 |

Sources: [MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json) and, for Firefox on a PC, `dom.webshare.enabled` in [StaticPrefList.yaml](https://github.com/mozilla-firefox/firefox/blob/main/modules/libpref/init/StaticPrefList.yaml).

- **File types**: Chrome has a fixed list. It has `.txt`, `.csv`, `.html`, `.pdf`, images, audio and video. **It has no `.json`, `.zip` or `.gz`**, nor an extension of our own. At most 10 files and 50 MB ([ShareServiceImpl.java](https://github.com/chromium/chromium/blob/main/components/browser_ui/webshare/android/java/src/org/chromium/components/browser_ui/webshare/ShareServiceImpl.java) for Android, [share_service_impl.cc](https://github.com/chromium/chromium/blob/main/chrome/browser/webshare/share_service_impl.cc) for the rest).
- So `docs/export-format.md` is still right that `.json` cannot be shared, but the same content named `.txt` can, in Chrome. A check with `navigator.canShare({ files })` decides whether to show the button; the download stays for the others.
- Both Android browsers paste text and URL together with a space: Chrome as text then URL ([ShareParams.java](https://github.com/chromium/chromium/blob/main/components/browser_ui/share/android/java/src/org/chromium/components/browser_ui/share/ShareParams.java)), Firefox as URL then text ([ShareDelegate.kt](https://github.com/mozilla-firefox/firefox/blob/main/mobile/android/android-components/components/feature/prompts/src/main/java/mozilla/components/feature/prompts/share/ShareDelegate.kt)). "Paste a link" must therefore find the link inside other text.
- It needs a tap, and it needs HTTPS ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)). Copying the link is the fallback everywhere.

### Receiving

| | Chrome Android | Chrome PC | Firefox | Safari |
| --- | --- | --- | --- | --- |
| `share_target` (app is in the share menu) | Yes, installed | Yes, installed | No ([bug 1476515](https://bugzilla.mozilla.org/show_bug.cgi?id=1476515)) | No |
| `file_handlers` (open a file with the app) | **No** | Yes, from 102 | No | No |
| File picker in the app | Yes | Yes | Yes | Yes |

Sources: MDN data for [`share_target`](https://github.com/mdn/browser-compat-data/blob/main/manifests/webapp/share_target.json) and [`file_handlers`](https://github.com/mdn/browser-compat-data/blob/main/manifests/webapp/file_handlers.json).

What `share_target` would cost ([Chrome's guide](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target)):

- **Text**: a GET puts the shared link in the *query* of our URL. If the service worker is not running the page, the shared data goes to our host, fragment and all. Use POST.
- **Files, or POST**: the service worker must catch the request. Ours is generated by Workbox and has no such code, so it needs a custom part. Before the service worker is there, the POST would reach the host.
- The shared link arrives in `text`, not in `url`, on Android (same guide).
- `accept` can name `application/json` and `.json`: the list of allowed types limits sending only. Whether WhatsApp or the Files app labels the file that way is [U].
- It must be in all eight manifests, and an installed app picks up a changed manifest slowly: at most one check a day, then when closed, charging and on Wi-Fi ([web.dev](https://web.dev/articles/manifest-updates)).
- `form-action 'none'` covers forms submitted from our pages ([CSP](https://w3c.github.io/webappsec-csp/#directive-form-action)), so it should not stop a share that the browser starts [I, U].

Its real gain: sharing *to* the app from a chat reaches the installed app whatever the default browser is.

## Compression and sizes

`CompressionStream` and `DecompressionStream` are in all target browsers. The formats differ ([MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/CompressionStream.json)):

| Format | Chrome | Firefox | Safari |
| --- | --- | --- | --- |
| `gzip`, `deflate` | 80 | 113 | 16.4 |
| `deflate-raw` | 103 | 113 | 16.4 |
| `brotli` | **No** | 147 | 18.4 |

Use `deflate-raw`: it is the smallest that works everywhere, with no header or checksum. Without a checksum a damaged link may unpack to rubbish or to a cut-off text, so validation, or a short checksum of our own, has to catch it [I]. A small link can also unpack to something huge: stop reading the stream past a limit.

### Measured [M]

A Node 26 script with invented data in the shapes of `src/data/exportFormat.ts` (version 3): random UUIDs, minified JSON, zlib raw deflate. On a sample file, `CompressionStream('deflate-raw')` gave the same size as zlib. Bytes; base64url is the length of the data in a link.

| What | Raw | Deflate | Base64url | Brotli | Whole link in a QR code |
| --- | --- | --- | --- | --- | --- |
| Routine, 6 Exercises, Export file shape with ids | 3,441 | 1,160 | 1,547 | 1,058 | version 29 |
| Routine, 6 Exercises, plain JSON without ids | 1,372 | 413 | 551 | 371 | version 16 |
| Routine, 8 Exercises, Export file shape with ids | 4,625 | 1,473 | 1,964 | 1,330 | version 33 |
| **Routine, 8 Exercises, plain JSON without ids** | **1,821** | **477** | **636** | **429** | **version 18** |
| Routine, 8 Exercises, short arrays without ids | 706 | 326 | 435 | 298 | version 14 |
| Routine, 12 Exercises, plain JSON without ids | 2,587 | 550 | 734 | 490 | version 19 |
| Routine, 12 Exercises, short arrays without ids | 976 | 398 | 531 | 358 | version 16 |
| 20 Exercises and 4 Routines, no Sessions | 12,146 | 3,098 | 4,131 | 2,741 | does not fit |
| One Session of 7 Exercises | 4,052 | 1,174 | 1,566 | 1,062 | version 29 |
| 20 Exercises, 4 Routines, 13 Sessions (a month) | 63,328 | 7,921 | 10,562 | 6,502 | does not fit |
| Everything, 104 Sessions (2 a week) | 424,178 | 38,539 | 51,386 | 28,773 | does not fit |
| **Everything, 156 Sessions (3 a week, a year)** | **629,609** | **56,056** | **74,742** | **41,222** | **does not fit** |
| Everything, 260 Sessions (5 a week) | 1,041,300 | 90,350 | 120,467 | 65,436 | does not fit |

QR versions are at level L with a link that starts with 22 characters of address. Four runs with new random data differed by about 3% for the year and 5% for a Routine.

Assumptions:

- 20 Exercises, 5 of them with a Progression ladder of 5 steps, 4 Routines of 6 to 8 Exercises, 3 or 4 Sets each.
- Added weight on two thirds of the Exercises, rest on all, tempo on some.
- An RPE on half of the Session exercises, a short note on one in six, and a note on one in four Sessions. Notes were built from a small word list, so real notes compress worse. No tombstones.
- "Plain JSON without ids" is the Export field names, with each Exercise written inside its Prescription and ladder steps pointed to by position. "Short arrays" has no field names. Both shapes are sketches to measure with, not proposals for the format.

What stands out:

- **Ids are what makes a shared Routine large.** Random UUIDs do not compress. Leaving them out cuts the link by two thirds, and moves the QR code from version 33, which is doubtful, to 18.
- Short arrays save another third of the link, but only 4 QR versions. Readable JSON is affordable.
- In a year of data, 1,285 different UUIDs take about 20 kB of the 56 kB. They are needed for Merge (ADR 0003), so they cannot simply be dropped.
- Dropping the copy of the Prescriptions in each Session saves almost half of the raw size but only 7% after compression.
- **A year as a series of QR codes**: 56,056 bytes is at least 66 codes of version 20, or 45 of version 25, before any overhead. Ticket 88 looks at that route.
- A year as a file is small: 630 kB as it is, 56 kB compressed.

## What our headers block today

From `security-headers.ts`:

| Feature | Blocked? |
| --- | --- |
| Reading a link's fragment, `CompressionStream`, clipboard, file picker, download | No |
| Showing a QR code as SVG or canvas made in the page | No; as an image it needs `data:` or `blob:`, which `img-src` allows |
| `navigator.share` | No. The `web-share` policy is not in our header, and its default allows our own pages ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/web-share)) |
| **Camera in the app** | **Yes, in Chrome and Edge, by `camera=()`.** It would become `camera=(self)`. Firefox and Safari do not support this header ([MDN data](https://github.com/mdn/browser-compat-data/blob/main/http/headers/Permissions-Policy.json)), so there the camera is not blocked today |
| WebAssembly decoder | Yes, by `script-src 'self'`; keep it so |
| `share_target`, `file_handlers` | No header blocks them [I]; they need manifest changes, and `share_target` a service worker change |

A change of `Permissions-Policy` counts as hard to reverse under `AGENTS.md`, so its PR would be a draft for the user to merge.

## Options side by side

| | Reaches the right browser | Routine | Everything | Extra work |
| --- | --- | --- | --- | --- |
| Link in a chat | Only if it is the default | Yes | No | Small |
| QR code, camera app | Only if it is the default | Yes, about 850 bytes | No | QR encoder |
| QR code, scanned in the app | Yes | Yes | Only as a series | Header change, camera screen, decoder |
| Paste a link in the app | Yes | Yes | No, too long for chats | Small |
| File, picked in the app | Yes | Yes | Yes | Exists for everything |
| Share menu into the app | Yes, Chrome install only | Yes | Yes, as a file | Manifests, service worker |

## To try on the Pixel 9

In this order; the first two could change the plan. Test links and QR codes can be made by hand for the dev site.

1. Tap a link to the dev site in WhatsApp and in Signal, with the app installed from Chrome. Once with Chrome as default browser and once with Firefox: what opens, and is the data there? With Firefox as default, does *Open by default*, *Add link* send it to the app?
2. Scan QR codes with a link of about 300, 650, 850, 1,300 and 1,700 characters from a PC screen, and from another phone, with the Pixel camera. Which are quick, and does the whole link arrive?
3. Send links of 650, 2,000 and 4,000 characters through the chat apps in use, with `-` and `_` inside. Does the whole link stay tappable, and what does the preview show?
4. Tap a link while a Session with a running Rest timer is open in the app. What happens to the Session?
5. Share an Export file named `.txt` from Chrome to a chat, save it on the other side, and open it with the app's file picker.
6. Only if `share_target` or scanning in the app is chosen: whether shared files arrive with a usable type, and whether the camera picture works under the CSP.
