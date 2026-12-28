# Whether two devices can exchange all data without a server

Research for [#88](https://github.com/Noodleyy/truebeta/issues/88), part of map [#86](https://github.com/Noodleyy/truebeta/issues/86). Done on 28 December 2026. It gives facts and trade-offs; the choice is the user's.

Each claim is marked **[documented]** (a spec, official docs or browser source says so), **[measured]** (run on one Windows PC, see *What was measured*), or **[inferred]**. **Nothing here was tried on a real phone or between two devices.**

## Short answer

**Yes, it is possible, but no route covers every pair of devices.**

- **All data is small.** A made-up but valid year (208 Sessions of 6 exercises and 4 sets) is 804 kB of JSON and **65 kB compressed**; a month is 8 kB. [measured]
- **A series of QR codes** is the most predictable route for a device with a camera. In a simulated camera a year took 8 to 17 seconds. Real hands and light will be slower: plan for about a minute until tried. It needs one direction of scanning, no network, and one header change. It cannot go from the phone to a PC without a camera.
- **WebRTC** works without STUN or TURN, and our CSP does not stop it. But it needs **two scans, one in each direction**, so it also fails for a PC without a camera. It depends on the Wi-Fi network, and on Android 17 probably on a permission that a WebRTC connection does not ask for.
- **A file** (the Export file through Quick Share, a USB cable or anything else) is the only route found that works in both directions with a PC without a camera. It needs no new code.

**Recommendation, not a decision:** keep the file as the route that always works, make a series of QR codes the route by scanning, and leave WebRTC out unless a try on the real devices shows that the QR series is too slow.

## How much data

Sizes of generated data that passes `exportFileSchema` (version 3): 15 Exercises, 4 Routines, notes on some Sessions. [measured]

| Contents | JSON | `deflate-raw` |
| --- | --- | --- |
| Exercises and Routines only | 11 kB | 2.7 kB |
| The same with 1 Session | 15 kB | 3.2 kB |
| With 17 Sessions (a month) | 76 kB | 8.3 kB |
| With 208 Sessions (a year) | 804 kB | 65 kB |
| With 1,040 Sessions (5 years) | 3,977 kB | 311 kB |

- The browser compresses this itself: `CompressionStream('deflate-raw')` is in Chrome 103+, Firefox 113+ and Safari 16.4+. Brotli is not in Chrome's. [documented: [MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/CompressionStream.json)]
- The random ids are a floor: 7 new UUIDs per Session are 23 kB of the 65 kB for a year. A tighter format can win perhaps a third, not a factor of ten. [inferred]
- Longer notes and more exercises make it larger. The real number should be checked once there is real data.
- **Sending only what changed lately** makes a transfer much smaller. Merge works on whole records with an `updatedAt` (ADR 0006), so a partial set could be merged by the same rules. The Export file is defined as always complete (`docs/export-format.md`), so this would be another kind of file. [inferred]

## WebRTC data channels

### Does it work without STUN or TURN on the same Wi-Fi?

By design, yes. ICE connects with *host* candidates, the device's own addresses, and needs a STUN server only to learn a public address. [documented: [RFC 8445](https://www.rfc-editor.org/rfc/rfc8445)] Under the app's exact headers, two pages connected with no ICE servers in all four combinations of Chromium and Firefox. [measured, same PC]

### How many scans, in which direction?

**Two: A shows the offer and B scans it, then B shows the answer and A scans it.** The second scan cannot be removed:

- Each side must know the other's certificate fingerprint and end the connection on a mismatch. [documented: [RFC 8122](https://www.rfc-editor.org/rfc/rfc8122)] The browser makes the certificate, so B's fingerprint is not known in advance. [inferred]
- Choosing the ICE name and password in advance (editing the SDP) works in both browsers today [measured], but only shortens the answer; the fingerprint must still come back.
- The first scan can be done by the phone's own camera app if the offer is in a link. The second needs a camera inside the app that is waiting. [inferred]

**A PC without a camera cannot do this.** The answer is about 90 bytes, or some 145 letters and digits to type. There is no serverless way back from the phone except a file, and then the file might as well hold the data. [inferred]

### How large are the codes?

| | Chromium 160 | Firefox 162 |
| --- | --- | --- |
| Offer as SDP text | 587 bytes (429 compressed) | 716 bytes (465 compressed) |
| Answer as SDP text | about 585 bytes | about 715 bytes |
| Only the needed fields, one hidden address | 81 bytes, QR version 5 (37×37) | 93 bytes, QR version 6 (41×41) |

Two pages also connected with SDP rebuilt from only those fields: ICE name and password, fingerprint, addresses and ports. [measured] So the codes are small and easy to scan. As SDP text it would be about version 15 to 20 (77 to 97 modules wide).

### mDNS candidates

To hide the local IP address, browsers put a random name ending in `.local` in the candidate, which the other side looks up by multicast on the network. [documented: [IETF draft](https://datatracker.ietf.org/doc/html/draft-ietf-mmusic-mdns-ice-candidates-03)]

| Browser | What it puts in the code |
| --- | --- |
| Chrome on PC | A `.local` name. Real addresses once the site has camera permission [measured, and [source](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/platform/p2p/filtering_network_manager.cc)] |
| Chrome on Android | Real addresses: its mDNS code is [not built for phones](https://chromium.googlesource.com/chromium/src/+/main/net/features.gni) [read from source, untested] |
| Firefox on PC | A `.local` name [measured]. Real addresses while the camera is in use or allowed, says the [source](https://github.com/mozilla-firefox/firefox/blob/main/dom/media/webrtc/jsapi/PeerConnectionImpl.cpp); a fake camera did not trigger that in the test |
| Firefox on Android | The same code and [the same default](https://github.com/mozilla-firefox/firefox/blob/main/modules/libpref/init/all.js) as on PC [read from source, untested] |

- **One usable address is enough.** The side that can reach the other sends first, and the other learns the address from that packet (a *peer-reflexive* candidate, RFC 8445 section 7.3.1.3). With the addresses removed from one side it still connected in 3 of 4 tries; Firefox to Chromium failed. [measured] So a network that blocks multicast need not stop it, as the scanning side has camera permission and gives real addresses. [inferred]
- Android has looked up `.local` names in its normal resolver [since November 2021](https://source.android.com/docs/core/ota/modular-system/dns-resolver). [documented]

### Guest networks and mobile data

- **Guest networks** often stop devices from reaching each other (client isolation). Then nothing connects without a TURN server, whatever the code holds. The browser reports only a failure, not this cause. [inferred]
- **Mobile data on one side**: no connection to expect. Without STUN the code holds only local addresses. [inferred]
- **The phone's hotspot** puts both devices on one network without Wi-Fi. That should work, but Chrome may give the wrong address unless it has camera permission, because without it only the default route is used ([RFC 8828](https://www.rfc-editor.org/rfc/rfc8828), mode 2). [inferred]
- **A VPN** on either device can break it in the same way. [inferred]

### New: permission for the local network

This is the largest risk for the Pixel 9.

- **Android 17 blocks local network traffic**, UDP and `.local` lookups included, for apps that target it and lack the `ACCESS_LOCAL_NETWORK` permission. [documented: [Android](https://developer.android.com/privacy-and-security/local-network-permission)]
- **Firefox for Android targets it** [since July 2026](https://github.com/mozilla-firefox/firefox/commits/main/build/moz.configure/android-sdk.configure). It asks for the permission in its [TCP connection code](https://github.com/mozilla-firefox/firefox/blob/main/netwerk/base/nsSocketTransport2.cpp); a code search found no such request for WebRTC. [read from source, untested]
- **Chrome** has [target 37 as its default](https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/build/config/android/config.gni) in the source of stable 159, but a [comment](https://chromium.googlesource.com/chromium/src/+/main/ui/android/ui_android_features.h) still speaks of target 37 reaching Stable as something to come. So it is unclear whether the version in the Play Store is affected. The request found in its source belongs to [URL loading](https://chromium.googlesource.com/chromium/src/+/main/content/browser/storage_partition_impl.cc), not WebRTC. [read from source, untested]
- **What this means**: WebRTC may simply fail on the phone until the user allows it under Android Settings → Apps → the browser → Permissions → Nearby devices. The app cannot trigger the question with a `fetch`, because `connect-src 'self'` blocks that. [inferred]
- **Chrome's own prompt** (Local Network Access) covers `fetch`, WebSockets and WebTransport. The one for WebRTC is [proposed, without a date](https://chromestatus.com/feature/5065884686876672), and [off by default](https://chromium.googlesource.com/chromium/src/+/main/services/network/public/cpp/features.cc) in the source. Expect one more question later. [documented]

### Time limit between the two scans

- Between two Firefox browsers the connection failed when the answer came back after 8 seconds or more; 4 seconds worked. With Chromium on either side, 20 seconds worked, and with Chromium on both, 30. [measured]
- Holding back the addresses of the offer, or its end-of-candidates line, did not help. [measured]
- Scanning a second code within 8 seconds is hard, so two Firefox browsers would need an attempt that starts again. One run each, so take the numbers as rough.

### Speed

4 MB took 0.1 to 0.2 seconds in the runs with Firefox and 3 to 5.6 seconds between two Chromium browsers, all on one PC. [measured] That says nothing about Wi-Fi, but a year of 65 kB is not a problem.

## A series of QR codes

The sender splits the compressed data over many codes and shows them one after another. The receiver keeps its camera on them until it has enough.

### Fountain codes or a plain loop?

With a plain loop the receiver waits for the few codes it missed. A fountain code mixes the parts, so almost any new code helps. For 65 kB, 60 simulated runs with 30% of codes missed [measured, with `luby-transform`]:

| Bytes per code | Parts | Fountain: codes shown (median / 95%) | Loop: codes shown (median / 95%) |
| --- | --- | --- | --- |
| 400 | 163 | 305 / 353 | 805 / 975 |
| 800 | 82 | 145 / 189 | 324 / 487 |
| 1,200 | 55 | 104 / 131 | 202 / 339 |

So a fountain code is worth it for "everything". For a Routine that fits in one code it adds nothing.

### Speed and reliability

Chromium read a simulated camera image (1280×720, slightly turned, blurred and noisy) under the app's CSP, at 10 codes a second. The data came out identical whenever it completed. [measured]

| Bytes per code | QR version | `qr` 0.7.2 | `zxing-wasm` 3.1.9 | `jsqr` 1.4.0 |
| --- | --- | --- | --- | --- |
| 500 | 16 (81×81) | 17.1 s | 17.1 s | 22.9 s |
| 1,000 | 23 (109×109) | 8.3 s | 8.3 s | not completed in 18 s |
| Time per image | | 2 to 3 ms | 3 ms | 39 to 45 ms |

- **This is a best case**: no moving hand, focus hunting, glare, moiré from the screen, or half-changed codes.
- **An estimate for real use** [inferred]: 500 bytes per code, 5 codes a second and 30% missed gives about 50 seconds for a year, about 8 seconds for a month, and about 4 minutes for 5 years.
- The largest code holds 2,953 bytes (version 40, 177×177). That is a limit on paper, not a size to scan from a screen by hand.
- It goes one way. For both devices to end up with everything, the scan is done twice, once in each direction.
- Unlike WebRTC, sender and receiver never talk, so the sender cannot know when to stop. The user has to see that on the receiver. [inferred]
- Anyone who films the screen has the data. [inferred]

### Flashing and WCAG

Codes that change 10 times a second may count as flashing (success criterion 2.3.1, level A). WCAG exempts a fine pattern with squares smaller than 0.1 degree. [documented: [WCAG 2.2](https://www.w3.org/TR/WCAG22/#dfn-general-flash-and-red-flash-thresholds)] At its 0.0213 degrees per CSS pixel that is under about 4.7 CSS pixels per module. Larger modules are not automatically a failure, but they need a check, and there should be a way to pause. [inferred]

## Other routes

| Route | What it is | Works from phone to PC without camera |
| --- | --- | --- |
| **Quick Share** | Built into Android, and an app for Windows 10 and later, 64-bit, not on ARM. Bluetooth and Wi-Fi on, within 5 metres, no Google account needed. Files land in Downloads → Quick Share. [documented: [Google](https://support.google.com/android/answer/9286773?hl=en), [Windows app](https://www.android.com/better-together/quick-share-app/)] | Yes |
| **USB cable** | Copy the file from the phone's Downloads. Clumsy, but it depends on nothing else [inferred] | Yes |
| **Share menu from the app** (`navigator.share` with a file) | Saves the step through Downloads. Firefox cannot share files, on any platform [documented: [MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json)]. Chrome does not allow `.json` but does allow `.txt` ([desktop](https://chromium.googlesource.com/chromium/src/+/main/chrome/browser/webshare/share_service_impl.cc) and [Android](https://chromium.googlesource.com/chromium/src/+/main/components/browser_ui/webshare/android/java/src/org/chromium/components/browser_ui/webshare/ShareServiceImpl.java) source) | Chrome only |
| **Receiving from the share menu** (`share_target`) | An installed app can appear in the share menu of another app. Chrome on Android only; Firefox reads the setting but does nothing with it [documented: [MDN data](https://github.com/mdn/browser-compat-data/blob/main/manifests/webapp/share_target.json)] | Not relevant |
| **Mail, chat or a cloud drive** | Works, but passes someone else's server | Yes |

`navigator.canShare()` cannot be used to test for this: Chromium answered `true` for a `.json` file [measured], while its source refuses that file in `share()`.

## Headers and libraries

### What each route needs from `security-headers.ts`

| Route | CSP | `Permissions-Policy` |
| --- | --- | --- |
| WebRTC connection | Nothing: `connect-src` does not cover it. The CSP has a separate `webrtc` directive to block it, which we do not set [documented: [CSP](https://w3c.github.io/webappsec-csp/#directive-webrtc)]. The tested Chromium and Firefox ignored `webrtc 'block'` [measured] | Nothing |
| Scanning inside the app | Nothing with a decoder in plain JavaScript: showing the camera through `srcObject` worked under the present CSP [measured] | `camera=()` must become `camera=(self)`. Chromium refused the camera until then [measured]. Firefox does not support this header [documented: [MDN data](https://github.com/mdn/browser-compat-data/blob/main/http/headers/Permissions-Policy.json)] |
| Scanning with a WebAssembly decoder | `'wasm-unsafe-eval'` in `script-src`. Without it WebAssembly did not compile in either browser [measured]. That loosens the CSP for a library, which the file forbids | The same |
| Showing codes, files | Nothing | Nothing |

A change to these headers makes a PR a draft that is hard to reverse (`AGENTS.md`).

### Libraries

Sizes are minified and gzipped with the repo's Vite. [measured] Versions and dates are from npm and GitHub on 28 December 2026.

| Library | For | Size | Maintenance |
| --- | --- | --- | --- |
| [`qr`](https://github.com/paulmillr/qr) 0.7.2 | Making and reading codes | 21 kB for both, 6 kB for making only | Active (December 2026), no dependencies, MIT or Apache-2.0. Still 0.x |
| [`uqr`](https://github.com/unjs/uqr) 0.1.3 | Making codes only | 4 kB | Last release April 2026, no dependencies, MIT |
| [`jsqr`](https://github.com/cozmo/jsQR) 1.4.0 | Reading | 47 kB | 97 open issues; slowest and weakest here |
| [`zxing-wasm`](https://github.com/Sec-ant/zxing-wasm) 3.1.9 | Reading | 13 kB + 416 kB WebAssembly | Active, but needs `'wasm-unsafe-eval'` |
| [`qr-scanner`](https://github.com/nimiq/qr-scanner) 1.4.2 | Reading | not measured | Last release 2022 |
| [`luby-transform`](https://github.com/antfu/luby-transform) 0.3.0 | Fountain code | 16 kB, most of it `pako`, which `CompressionStream` could replace | Release October 2026, MIT |
| [`simple-peer`](https://github.com/feross/simple-peer) 9.11.1 | WebRTC | not measured | Last push 2024. Not needed: the browser API is enough |

- **The browser's own `BarcodeDetector`** is in Chrome on Android, and needs Google Play services there ([source](https://chromium.googlesource.com/chromium/src/+/main/services/shape_detection/android/java/src/org/chromium/shape_detection/BarcodeDetectionProviderImpl.java)). It is not in Firefox, nor in Chrome on Windows. [documented: [MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/BarcodeDetector.json), Windows also measured] So a library is needed anyway.
- It returns text only, never bytes. [documented: [spec](https://wicg.github.io/shape-detection-api/)] To keep it usable, the codes must hold text. Base45 was made for this and costs about 3% in a QR code. [documented: [RFC 9285](https://www.rfc-editor.org/rfc/rfc9285); the 3% is calculated]

## Comparison

| | QR series | WebRTC | File |
| --- | --- | --- | --- |
| **Steps for the athlete** | 1. *Send* on A. 2. *Receive* on B, allow the camera. 3. Hold B in front of A until it is full. 4. Confirm. Again the other way round for both | 1. *Connect* on A. 2. Scan on B, allow the camera. 3. Scan B's code with A, allow the camera, quickly. 4. Confirm on both | 1. Export on A. 2. Share it from Downloads. 3. Accept on B. 4. Choose the file in B. 5. Confirm |
| **Phone to phone** | Yes | Yes, on the same Wi-Fi | Yes |
| **PC to phone** | Yes, also when the PC has no camera | Only with a camera on the PC | Yes |
| **Phone to PC without a camera** | **No** | **No** | **Yes** |
| **Both directions at once** | No | Yes | No |
| **Needs a network** | No | Yes, one that lets devices reach each other | Depends on the route |
| **Main limits** | Grows with the data; steady hands; flashing | Android 17 permission, guest Wi-Fi, a time limit in Firefox, unclear errors | More steps, outside the app |
| **New code** | Camera screen, decoder, fountain code | Camera screen, decoder, connection and its failures | None; perhaps a share button |
| **Header change** | `camera=(self)` | `camera=(self)` | None |
| **How sure** | Fairly: the whole chain ran in a simulated camera. Real speed unknown | Works in principle; doubtful on Android 17 | Sure of the file itself; Quick Share untested here |

A QR series and a single code for a Routine share the camera, the decoder and the format. That fits the map's wish for one method. WebRTC needs all of that too, and more.

## What to try on the real devices first

1. **QR series, PC screen to Pixel 9**, in Chrome and in Firefox: 65 kB at 500 and at 1,000 bytes per code, at 5 and at 10 codes a second. Then Pixel 9 to the PC's webcam, if it has one. *This decides whether the recommendation holds.*
2. **Does the PC have a camera?** If not, only a file goes from the phone to the PC.
3. **WebRTC between the Pixel 9 and the PC** on the home Wi-Fi, in both browsers, first without and then with *Nearby devices* allowed for the browser. Look at what the phone's candidates hold.
4. **Quick Share of an Export file** both ways, and whether the app's file picker finds it on both.

A page for 1 and 3 must be served over HTTPS or through `adb reverse`, because the camera needs a secure context.

## What was measured, and its limits

- Windows 11, Playwright's Chromium 160.0.8195.19 and Firefox 162.0, headless, with throwaway scripts outside the repo. The pages were served with the headers of `security-headers.ts`.
- **Both ends ran on the same PC.** That shows that the CSP allows it, that the codes are complete and how large they are. It does not show anything about Wi-Fi, multicast between devices, firewalls, client isolation, Android permissions or the prompts of installed browsers. A page on `localhost` also escapes checks for local network access.
- Most connection tests ran once.
- The camera was a video file fed to Chromium. Firefox was not tested with it, and the decoding times are those of a PC, not a phone.
- The training data was generated.
- Browser source was read on the main branch unless a version is named, so a released version may differ.
