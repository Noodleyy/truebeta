# Picking, shrinking and storing photos in the browser

Research for [#195](https://github.com/Noodleyy/truebeta/issues/195), part of the map [#191](https://github.com/Noodleyy/truebeta/issues/191). Read on 1 January 2027. This is advice, not a decision: what the backup does with photos is for [#196](https://github.com/Noodleyy/truebeta/issues/196).

How sure each claim is:

- No mark: a primary source says it, and the link is next to it.
- **[tried]**: I ran it on a PC in headless Chromium 160, with our own CSP and `Permissions-Policy` headers. Not in Firefox, Safari or on a phone.
- **[own reasoning]**: it follows from the sources, but no source says it.
- **[phone]**: it needs a try-out on a real phone. The list is at the end.

## The answer

Yes, all of it works in the browser, without a server, without a new dependency and without a change to our CSP or `Permissions-Policy`.

| Question | Short answer |
| --- | --- |
| Camera with `camera=()` | Not blocked. That header is about live camera video in the page, not about a file field |
| Does the file field offer the camera? | iPhone: yes. Firefox for Android: yes, when Firefox may use the camera. Chrome on Android 13 and later: **no**, only with the `capture` attribute, and then it offers *only* the camera |
| HEIC | Safari 17 and later can open it. Chrome and Firefox cannot, so a HEIC file on a PC or Android gives an error that the app must explain |
| Turning upright | The browser does it by itself |
| Removing place and other hidden data | Drawing the photo on a canvas and saving that as a new JPEG removes it **[tried]** |
| Size and format | JPEG, longest side 1600 px, quality 0.8: about 100 to 200 kB a photo **[tried]** |
| Storing | In a table of its own, as an `ArrayBuffer` and **not** as a Blob: Safari has open bugs with Blobs |
| Space | No problem: 100 photos are about 15 to 20 MB, and the limit is in gigabytes |
| Backup | A zip without compression needs only about 60 lines of our own code. 200 photos made a zip of 20 MB **[tried]** |

### Recommendation

1. **Two buttons**: "Take a photo" (`accept="image/*" capture="environment"`) and "Choose a photo" (`accept="image/*"`). This is the only way to offer both in Chrome on Android without also allowing other files. On a PC `capture` does nothing, so one button is enough there.
2. **Make a new, small JPEG at once** and keep only that. Never store the file that was picked: it is large and can hold the place where it was taken.
3. **Store the bytes as an `ArrayBuffer`**, with the type, width and height, in a table `photos` with only `id` as index. The measurement points to the photo by `id`. Lists and charts then never load photos by accident.
4. **If photos go in the backup**: a zip with the same JSON file and one JPEG per photo, written by our own small code. An old `.json` backup still opens. See [Backup](#photos-in-a-backup-file) for the other options.
5. **Show a clear message** when a file cannot be read ("This photo cannot be opened here. Save it as JPEG first.") and when the storage is full (`StorageFullError` exists already).

## Picking a photo

### The camera and our Permissions-Policy

Our header says `camera=()` (`security-headers.ts`). It does not touch a file field:

- The policy is defined in the Media Capture and Streams spec. It "determines whether any content in that document is allowed to use `getUserMedia`" ([W3C, section 14](https://www.w3.org/TR/mediacapture-streams/#permissions-policy-integration)).
- The `capture` attribute has a spec of its own, [HTML Media Capture](https://www.w3.org/TR/html-media-capture/), and that one does not mention Permissions Policy.
- The code that opens the picker in [Firefox for Android](https://github.com/mozilla-firefox/firefox/blob/main/mobile/android/android-components/components/feature/prompts/src/main/java/mozilla/components/feature/prompts/file/FilePicker.kt) and in [Chromium for Android](https://github.com/chromium/chromium/blob/main/ui/android/java/src/org/chromium/ui/base/SelectFileDialog.java) looks at the *Android* camera permission of the browser, not at the header of the page.

So the header can stay. **[phone]** to be certain.

### What each browser shows

| Browser | `accept="image/*"` | With `capture="environment"` too |
| --- | --- | --- |
| **Firefox for Android** | A chooser with the camera and the files. The camera is there only when Firefox has the Android camera permission; it asks for that first. When all permissions are refused, the Android photo picker opens, without a camera ([FilePicker.kt](https://github.com/mozilla-firefox/firefox/blob/main/mobile/android/android-components/components/feature/prompts/src/main/java/mozilla/components/feature/prompts/file/FilePicker.kt), [MimeType.kt](https://github.com/mozilla-firefox/firefox/blob/main/mobile/android/android-components/components/feature/prompts/src/main/java/mozilla/components/feature/prompts/file/MimeType.kt)) | The camera at once |
| **Chrome on Android 13 and later** | The Android photo picker. Chrome adds no camera to it ([`showPhotoPicker` and `preferAndroidMediaPicker`](https://github.com/chromium/chromium/blob/main/ui/android/java/src/org/chromium/ui/base/SelectFileDialog.java)) | The camera at once (`captureImage()` in the same file) |
| **Safari on iPhone and iPad** | A menu: take a photo, photo library, or files ([web.dev](https://web.dev/articles/media-capturing-images)) | The camera at once (supported since iOS 10, [MDN data](https://github.com/mdn/browser-compat-data/blob/main/html/elements/input.json)) |
| **A PC** | A normal file window | The same: desktop browsers ignore `capture` ([web.dev](https://web.dev/articles/media-capturing-images)) |

- The web.dev article also says that Chrome on Android gives a choice with the camera. The current Chromium code says otherwise for Android 13 and later, and I trust the code more. **[phone]**
- Chrome does show the camera with files when `accept` is left out or also names another kind of file. Then every kind of file can be picked, so that is a poor fix.
- **A photo taken through the app may exist only in the app.** Android writes it to the place the browser asked for ([`ACTION_IMAGE_CAPTURE`](https://developer.android.com/reference/android/provider/MediaStore#ACTION_IMAGE_CAPTURE)), and Firefox uses a temporary file (`MimeType.kt`). The spec even forbids the browser to save it elsewhere ([HTML Media Capture](https://www.w3.org/TR/html-media-capture/#the-capture-attribute)). So it is probably not in the gallery, and our copy is then the only one. This makes the backup question of #196 more important. **[phone]**
- **[own reasoning]** For a photo from the side the athlete needs a self-timer or another person. Taking it in the normal camera app and then choosing it is likely the main route.

### Which file types arrive

- **Firefox for Android** asks the camera for a `.jpg` file (`MimeType.kt`). A chosen file arrives as it is.
- **Chrome and Firefox cannot show HEIC.** Chromium's [list of image types](https://github.com/chromium/chromium/blob/main/third_party/blink/common/mime_util/mime_util.cc) does not have it. Firefox has an [open request since 2017](https://bugzilla.mozilla.org/show_bug.cgi?id=1402293). `createImageBitmap` then fails with an `InvalidStateError` **[tried]**, with a file that had only a HEIC header.
- **Safari 17 and later can show HEIC** ([WebKit](https://webkit.org/blog/14445/webkit-features-in-safari-17-0/)). Our canvas step then makes a JPEG of it.
- **What iOS hands over changed.** Before, it always turned HEIC into JPEG. Since a fix of March 2024 it does so only when `accept` names image types without HEIC ([WebKit 267277](https://bugs.webkit.org/show_bug.cgi?id=267277)). I could not confirm in which iOS version that arrived. With `image/*` both cases work for us.
- **Do not add `image/heic` to `accept`.** Safari then turned PNG and JPEG files *into* HEIC. This was fixed in January 2026 ([WebKit 303803](https://bugs.webkit.org/show_bug.cgi?id=303803)), but older iPhones still have it.
- The chance of a HEIC file is greatest on a PC, with a photo copied from an iPhone. Decoding HEIC ourselves would take a large extra library. I did not look into one, because the problem is small: saving as JPEG solves it.
- I found no official Google page that says whether the Pixel camera saves JPEG or HEIC by default. **[phone]**

## Upright, smaller and without hidden data

One short route does all three, and nothing in it is a network request or needs another CSP rule **[tried]**:

1. `createImageBitmap(file)` reads the photo.
2. Draw it on a `<canvas>` of the new size, with the same scale for width and height, or the angle changes.
3. `canvas.toBlob(..., 'image/jpeg', 0.8)` gives the new file. Then `arrayBuffer()` gives the bytes to store.

- **Upright**: `createImageBitmap` follows the EXIF orientation by default, with the option `from-image` ([HTML spec](https://html.spec.whatwg.org/multipage/imagebitmap-and-animations.html#dom-createimagebitmap), [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap)). `<img>` does too ([CSS Images](https://drafts.csswg.org/css-images-3/#the-image-orientation)). A test photo of 3648×2736 marked as "turned" came out as 2736×3648 in both **[tried]**. So do **not** read EXIF and turn the photo ourselves: it would be turned twice.
- **Hidden data**: a canvas holds only pixels. I put an EXIF block with a GPS part in a photo, and neither was in the new JPEG or WebP **[tried]**. The spec says that the new file holds the pixels of the canvas, and does not forbid extra data in so many words ([HTML spec](https://html.spec.whatwg.org/multipage/canvas.html#serialising-bitmaps-to-a-file)). A Playwright test that looks for `Exif` in the result can guard this in all three browser engines.
- Android already hides the place from most apps: "the system hides location information by default" ([Android](https://developer.android.com/training/data-storage/shared/media)). Do not rely on it, as this depends on the route and the Android version.
- **What is in the picture stays**: a face, a room. Only cropping changes that.
- **Smooth shrinking**: Firefox ignores `imageSmoothingQuality` ([MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/CanvasRenderingContext2D.json)). It has known `resizeQuality: 'high'` of `createImageBitmap` since version 149 ([MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/_globals/createImageBitmap.json)). This is about looks only.
- **Limit on iPhone**: a canvas can be at most 4096×4096 ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas#maximum_canvas_size)). Ours is smaller, so this is fine as long as the full photo is never drawn at full size.
- **Privacy modes add noise.** Firefox changes the pixels a little when a canvas is read, in private windows and with strict tracking protection ([Mozilla](https://support.mozilla.org/en-US/kb/firefox-protection-against-fingerprinting), [`CanvasRandomization`](https://github.com/mozilla-firefox/firefox/blob/main/toolkit/components/resistfingerprinting/RFPTargetsDefault.inc)). Safari does the same in private browsing, and calls the noise "extremely small" ([WebKit](https://webkit.org/blog/15697/private-browsing-2-0/)). It should not matter for an angle, but I could not see it myself. **[phone]**, with strict protection on.
- **Speed**: reading, shrinking and saving took 0.1 to 0.2 seconds for photos of 9 to 24 megapixels **[tried]**, on a PC. A phone is slower. **[phone]**

## Which size and format

I shrank six freely licensed photos of people stretching (from Wikimedia Commons, 2 to 12.6 MB each) **[tried]**:

| Longest side | Quality | JPEG: average (smallest to largest) | WebP: average |
| --- | --- | --- | --- |
| 1280 px | 0.8 | 104 kB (68 to 136) | 55 kB |
| **1600 px** | **0.8** | **151 kB (100 to 193)** | 76 kB |
| 1600 px | 0.9 | 246 kB (175 to 312) | 148 kB |
| 2048 px | 0.8 | 233 kB (158 to 305) | 111 kB |
| 2048 px | 0.9 | 389 kB (291 to 509) | 231 kB |

A photo with a busy background or a lot of noise can be larger. The same quality number does not mean the same look in JPEG and WebP.

**JPEG, not WebP.** Safari cannot *make* WebP ([MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/HTMLCanvasElement.json)); it then gives a PNG, as the [spec](https://html.spec.whatwg.org/multipage/canvas.html#serialising-bitmaps-to-a-file) says, and that is much larger. JPEG also opens everywhere outside the app.

**What the size does to the angle [own reasoning]**, when the line from hip to shoulder is 300 px long in a photo of 1600 px:

- A point that is 1 px off changes the angle by about 0.2°.
- Both points 3 px off, in opposite directions, change it by about 1.1°.
- On a phone of 412 CSS px wide, 1 CSS px is about 4 px of the photo. So the finger and where someone thinks the hip is matter far more than the number of pixels.

So 1600 px is enough for measuring. 2048 px is the safer choice if the prototype of [#194](https://github.com/Noodleyy/truebeta/issues/194) zooms in more than about 1.5 times, and costs about 80 kB more a photo. A tilted phone or a photo that is not from the side causes larger errors, and no size repairs those.

**How much in total**, at 1600 px and 0.8: 100 photos are about 15 MB. One photo a week for 5 years is 260 photos, about 40 MB.

## Storing in IndexedDB with Dexie

### As a Blob or as bytes

IndexedDB can hold both ([spec](https://www.w3.org/TR/IndexedDB-3/#value-construct)). Dexie says: store images, but never index them ([Dexie](https://dexie.org/docs/Version/Version.stores())). I recommend an `ArrayBuffer`, because every known problem below is about Blobs:

| Browser | Problem with Blobs | State on 1 January 2027 |
| --- | --- | --- |
| Safari | A Blob read from the database and stored again can become unreadable ([235687](https://bugs.webkit.org/show_bug.cgi?id=235687), [240216](https://bugs.webkit.org/show_bug.cgi?id=240216)) | Open since 2022 |
| Safari | Storing a *slice* of a Blob stores the whole Blob ([337402](https://bugs.webkit.org/show_bug.cgi?id=337402)). Reading photos out of a zip with `slice()` would do just that | Open, a fix is proposed |
| Safari | After storing, reading and deleting a Blob in one transaction, the next Blob can hold the wrong bytes ([333363](https://bugs.webkit.org/show_bug.cgi?id=333363)) | Open |
| Safari | Reading Blobs through an index crashed in iOS 18.4 ([292142](https://bugs.webkit.org/show_bug.cgi?id=292142)) | Fixed in 2025 |
| Safari | Storing Blobs failed in private browsing ([268037](https://bugs.webkit.org/show_bug.cgi?id=268037)) | Fixed in iOS 17.4 |
| Firefox | Storing a slice of a Blob that came from the database stores the whole file ([2106253](https://bugzilla.mozilla.org/show_bug.cgi?id=2106253), [2112072](https://bugzilla.mozilla.org/show_bug.cgi?id=2112072)) | Open, a fix is in review |

- Most of the open ones give no error while storing, so a damaged photo would show only much later.
- **The cost of an `ArrayBuffer`**: the bytes are in memory as soon as the record is read. With 150 kB a photo and a table of their own that is no problem. Reading 200 photos of 100 kB at once took 33 ms **[tried]**.
- **To show it**: `new Blob([data], { type })`, `URL.createObjectURL` and an `<img>`. Our CSP allows `blob:` in `img-src`. Revoke the URL when the photo leaves the screen.
- **Tests**: `fake-indexeddb` runs under jsdom here. Copying a jsdom Blob with Node's `structuredClone` gave an empty object, while an `ArrayBuffer` was copied well **[tried]**. So Blobs would need a workaround in Vitest.
- **Dexie**: do the slow work (shrinking, `arrayBuffer()`) *before* the transaction starts. Waiting for something else inside one needs [`Dexie.waitFor()`](https://dexie.org/docs/Dexie/Dexie.waitFor()), which Dexie itself calls CPU-intensive.
- **Deleting**: ADR 0003 already says that media is in a table of its own and may really be deleted. It speaks of "Media Blobs" and says that they are not in the export; both words may need a change after #196.
- **Our code**: `readEverything` in `exportFile.ts` names each table, so a new table is not exported by itself. `replaceWithImportFile` clears only the tables in `tables()`, so without a change photos would stay behind without their measurement.

### How much space there is

| Browser | Limit for our app | Source |
| --- | --- | --- |
| Firefox, without persistent storage | 10% of the disk, at most 10 GiB | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) |
| Firefox, with persistent storage | 50% of the disk, at most 8 TiB | same |
| Chrome and Edge | 60% of the disk | same |
| Safari 17 and later, and the installed app | about 60% of the disk | [WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/) |

So a full disk is more likely than a full quota. Over the quota, storing fails with a `QuotaExceededError` (same MDN page), which `write()` in `storage.ts` already turns into a `StorageFullError`. I did not check that every browser gives that same error when the disk itself is full.

### When a browser throws data away

- **Always everything of the app at once**, not only photos ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)).
- **When the device is nearly full**: the site that was used longest ago goes first. A site with persistent storage is skipped (same page). Our app already asks for that.
- **Safari, in a tab**: after 7 days of using Safari without touching our site ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)). The installed app has its own count, and WebKit does not expect it to lose data. Safari gives persistent storage by rules of its own, such as whether the app is installed ([WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/)).
- **When the user clears the browser's data**: always, also with persistent storage.
- **[own reasoning]** Photos hardly raise this risk, as 40 MB is little. But they do raise what is lost: an old photo cannot be taken again.

## Photos in a backup file

### The options

| | How | For | Against |
| --- | --- | --- | --- |
| **A. Zip, own code** | The JSON file plus `photos/<id>.jpg`, stored without compression | No dependency. Photos can be opened outside the app. Photos are read one at a time | About 60 lines of exact byte work, to be tested well |
| **B. Zip, with a library** | `fflate` or `client-zip` | Less code of our own | A new production dependency, so a draft PR by `AGENTS.md` |
| **C. Photos as text in the JSON** | base64 in the same file | The least work, and still one JSON file | One third larger, all in memory at once, and no longer readable by a person |
| **D. Two files** | The JSON as now, and a zip with photos apart | The small backup stays small and holds no pictures of someone's body | Two things to keep and to open |

D can also be a choice while saving: with or without photos. That is for #196.

### What the browser can do by itself

- **No browser has a function for zip files.** It does have the compression that a zip uses: `CompressionStream` and `DecompressionStream` with `deflate-raw`, in Chrome 103, Firefox 113 and Safari 16.4 ([MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/CompressionStream.json)).
- **We do not need compression.** A JPEG hardly gets smaller, and the zip format allows files that are only stored ([method 0, section 4.4.5](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT)). What is left is a header per file, a list at the end and a checksum (CRC-32).
- **I wrote such a writer and reader in about 40 dense lines** **[tried]**. Python's `zipfile` opened the result with 201 files and found no fault.
- Reading should also accept `deflate`, because someone may unpack the backup and zip it again with another program. `DecompressionStream` does that.

### The libraries

| | Licence, own dependencies | Note |
| --- | --- | --- |
| [`fflate`](https://github.com/101arrowz/fflate) 0.8.4 | MIT, none | About 8 kB, plus 3 kB for zip, by its own README. Its asynchronous functions start a worker from a `blob:` address ([worker.ts](https://github.com/101arrowz/fflate/blob/master/src/worker.ts)), which our `worker-src 'self'` blocks. Only the synchronous ones and the streams fit |
| [`client-zip`](https://github.com/Touffy/client-zip) 2.6.0 | MIT, none | 3.6 kB gzipped. It can only *make* zips, not read them |
| [`zip.js`](https://github.com/gildas-lormeau/zip.js) 2.33.0 | BSD-3-Clause, none | Does everything, and is much larger than we need |
| [`jszip`](https://www.npmjs.com/package/jszip) 3.10.2 | MIT or GPL-3.0, four | No advantage over the others here |

Versions and licences are from the npm registry. If we take one, it is `fflate`, because it also reads.

### Can a phone handle an import of this size

- **Yes, very likely [own reasoning].** A picked file stays on disk, and `slice()` reads only a part ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Blob/slice)). So the app reads the list at the end, then the JSON, and then one photo at a time. Read each part with `await part.arrayBuffer()` and store those bytes, never the slice (see the bugs above).
- **Measured on a PC**, 200 photos of 100 kB **[tried]**: making the zip of 20 MB took 56 ms, and reading, checking and storing all photos 224 ms. A phone is slower, and 40 MB is still small. **[phone]**
- **All or nothing** (`docs/export-format.md`) gets harder: one transaction cannot wait for reading the next photo. The simplest way is to read all photos first and then write everything in one transaction. That needs the whole size in memory once: about 40 MB for 260 photos, which should be fine.
- **Base64 (option C)** makes 20 MB into 26.7 MB **[tried]**. The longest text that Chrome can hold is about 512 million characters ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/length)), so that is no limit here. The memory is: the text, the parsed JSON and the bytes exist at the same time.

### Saving and opening the file

- The route of today also works for a zip: a Blob, a `blob:` address and a link with `download` **[tried]**. The file chooser needs `.zip,application/zip` added (`OpenBackup.tsx` now has `.json,application/json`). To tell the two apart, look at the first bytes (`PK`), not at the name.
- **Sharing instead of downloading stays impossible**: Firefox for Android cannot share files ([MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json)), and Chromium's [list of allowed files](https://github.com/chromium/chromium/blob/main/chrome/browser/webshare/share_service_impl.cc) has no `.zip` or `.json`. It does have `.jpg`.
- **Safari on a Mac may unpack the zip by itself** after the download. It has a setting 'Open "safe" files after downloading' ([Apple](https://support.apple.com/guide/safari/general-ibrw1072/mac)). That page does not say whether a zip is "safe", so I could not confirm it. If it is, the athlete has a folder and no zip.
- The `formatVersion` has to go up (ADR 0006), because the JSON would then name photos.

## Not confirmed

- Everything marked **[tried]** was in Chromium only. Firefox and Safari should be covered in CI by Playwright once there is code.
- The iOS version in which HEIC stopped being turned into JPEG.
- Whether the Pixel camera makes JPEG or HEIC by default.
- Whether Safari on a Mac unpacks a downloaded zip.
- Everything on a real iPhone or iPad: nobody here has one.

## To try on a real phone

With Firefox on the Pixel 9, in the **installed** app, on a preview with our real headers. The first five also in Chrome, if it is on the phone:

1. "Choose a photo" (`accept="image/*"`): which menu appears, is the camera in it, and which permissions does the browser ask for?
2. "Take a photo" (`capture="environment"`): does the camera open in spite of `camera=()`? Is the self-timer there?
3. After taking one through the app: is it in the gallery or not? Is the app still where it was, or did Android close it meanwhile?
4. The type and size of what arrives (JPEG or HEIC), and whether a photo taken upright and one taken sideways are both the right way up.
5. How long shrinking takes, also for a photo of 50 megapixels if the camera can make one.
6. The result with strict tracking protection on: is the noise visible?
7. Save a zip of about 40 MB, find it in the downloads and open it again. Is a `.zip` greyed out in the file chooser?
