# One link for all data, or several

Research for [ticket 102](https://github.com/Noodleyy/truebeta/issues/102), 29 December 2026. It gives facts and recommendations; the choice is the user's.

**[measured]**: run on one Windows 11 PC with the scripts in `docs/research/102/` (text files, see *How it was measured*). **[documented]**: the maker says so. **[source code]**: read in the program's code. **[third party]**: only a blog or a search summary says so. **[inferred]**: follows from the rest. **Nothing was tried on a phone or in a chat app.** Which chat apps the user has is not known, so the list below is an assumption.

(a) and (b) are the two open variants. In (a), GUIDs inside a record are worked out from the record's GUID and a number. In (b), every GUID travels.

## Short answer

- **One link that is tapped cannot carry everything.** Chat apps are the limit, not the browsers. Up to 2,000 characters should work in all of them except SMS [inferred]; Telegram stops at 4,096. A year is **16,401 characters in (a) and 40,035 in (b)**.
- **One text that is copied and pasted into the app can.** Signal sends 65,536 characters, which holds a year in both variants. Five years need two (a) or three (b).
- **As tapped links, a year is 9 (a) or 21 (b) links of 2,000 characters, or 5 or 10 in Telegram.** That is too many.
- **If there are ever several links, let each one work alone** and carry its own Exercises. Merge then takes them in any order, and a missing one costs only its own period.
- **Recommended**: one link for a Routine and for what is new; for everything, the same link as a text to paste, or the Export file. No series of links in v0.6.

## 1. The limit of one link

### Chat apps

| App | A link that is tapped | A text that is pasted into TrueBeta |
| --- | --- | --- |
| **Discord** | 2,000 [documented for bots: [API](https://github.com/discord/discord-api-docs/blob/391bea74b9b5850901ccc1c61443f7adf31ce5d1/developers/resources/message.mdx#L1122)]. A longer text becomes a file [third party: its help page refuses automated reading] | 2,000 |
| **Signal**, Android | 2,048. In a longer message the link is not tappable in the chat, only after "Read more" [source code: [limit](https://github.com/signalapp/Signal-Android/blob/c05596c69b6af86bd7383ff32c30090f6d80d0d2/lib/libsignal-service/src/main/java/org/whispersystems/signalservice/api/messages/SignalServiceMessageLimits.kt#L13), [link](https://github.com/signalapp/Signal-Android/blob/c05596c69b6af86bd7383ff32c30090f6d80d0d2/app/src/main/java/org/thoughtcrime/securesms/conversation/v2/items/V2ConversationItemUtils.kt#L51)] | 65,536 [source code: [Android](https://github.com/signalapp/Signal-Android/blob/c05596c69b6af86bd7383ff32c30090f6d80d0d2/app/src/main/java/org/thoughtcrime/securesms/util/MessageUtil.kt#L17), [PC](https://github.com/signalapp/Signal-Desktop/blob/2ad75a9dd52da7ff64b042232400183c406ed4a3/ts/util/shouldShowInvalidMessageToast.dom.ts#L17)] |
| **Signal**, PC | 4,096: a longer one is shown as plain text, on purpose [source code: [LinkPreview.std.ts](https://github.com/signalapp/Signal-Desktop/blob/2ad75a9dd52da7ff64b042232400183c406ed4a3/ts/types/LinkPreview.std.ts#L219)] | 65,536 |
| **Telegram** | 4,096, or 8,192 with Premium [source code: [AppGlobalConfig.java](https://github.com/DrKLO/Telegram/blob/4a0740dc2a41e53bbb563eee9dafdcf3999bb8d7/TMessagesProj/src/main/java/org/telegram/messenger/AppGlobalConfig.java#L191)]. A longer text is **cut into several messages**, also in the middle of a link [source code: [typed](https://github.com/DrKLO/Telegram/blob/4a0740dc2a41e53bbb563eee9dafdcf3999bb8d7/TMessagesProj/src/main/java/org/telegram/ui/Components/ChatActivityEnterView.java#L12309), [shared](https://github.com/DrKLO/Telegram/blob/4a0740dc2a41e53bbb563eee9dafdcf3999bb8d7/TMessagesProj/src/main/java/org/telegram/messenger/SendMessagesHelper.java#L10770)] | 4,096 per message |
| **Google Messages**, RCS | Set by the provider, in bytes [documented: [GSMA RCC.07](https://www.gsma.com/solutions-and-impact/technologies/networks/wp-content/uploads/2025/03/RCC.07-v15.0.pdf), 3.2.3.7]. Perhaps about 8,000: a [blog](https://www.choge-blog.com/programming/googlemessagelimit/) says 2,730 Japanese characters, of 3 bytes each [third party] | The same |
| **Google Messages**, SMS | 153 per SMS [source code: [SmsMessage.java](https://github.com/aosp-mirror/platform_frameworks_base/blob/1cdfff555f4a21f71ccc978290e2e212e2f8b168/telephony/java/android/telephony/SmsMessage.java#L106)], so 2,000 characters are 14 SMS. Not suitable | The same |
| **WhatsApp** | **Not found.** Only the API for companies has a figure: 4,096 [documented: [Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/text-messages)] | 65,536 [third party, repeated everywhere, no source from WhatsApp] |
| **Gmail** | **Not found** | **Not found** |

### After the tap, and on the clipboard

Browsers were measured on the PC, not on the phone.

| Step | Characters | How known |
| --- | --- | --- |
| Chrome, a link in a page | 2,097,152 | [measured], and [source code](https://github.com/chromium/chromium/blob/159.0.8154.112/url/url_constants.h#L71) |
| Firefox, a link in a page | About 1,048,500 | [measured], and [source code](https://github.com/mozilla-firefox/firefox/blob/9975a48108caefa3dcf47a16051709f4f54144ce/modules/libpref/init/StaticPrefList.yaml#L16761) |
| Firefox on Android, pasted in the **address bar** | Cut at 25,000 | [source code](https://github.com/mozilla-firefox/firefox/blob/9975a48108caefa3dcf47a16051709f4f54144ce/mobile/android/android-components/components/compose/browser-toolbar/src/main/java/mozilla/components/compose/browser/toolbar/ui/InlineAutocompleteTextField.kt#L792). A field in our own page has no such limit |
| Android, from app to app and on the clipboard | 1 MB for everything at one time | [documented](https://developer.android.com/reference/android/os/TransactionTooLargeException). A character takes one byte ([source code](https://github.com/aosp-mirror/platform_frameworks_base/blob/1cdfff555f4a21f71ccc978290e2e212e2f8b168/core/java/android/text/TextUtils.java#L833)), so count on 500,000 [inferred] |
| Chrome's share menu, in `url` | **16,384** | [source code](https://github.com/chromium/chromium/blob/159.0.8154.112/third_party/blink/renderer/modules/webshare/navigator_share.cc#L48); one more was refused [measured] |
| Chrome's share menu, in `text` | **122,880** on Android, 1,048,576 on a PC | [source code](https://github.com/chromium/chromium/blob/159.0.8154.112/third_party/blink/renderer/modules/webshare/navigator_share.cc#L44); PC [measured] |
| Firefox's share menu | No limit found in its code; the 1 MB above | [source code](https://github.com/mozilla-firefox/firefox/blob/9975a48108caefa3dcf47a16051709f4f54144ce/mobile/android/android-components/components/support/ktx/src/main/java/mozilla/components/support/ktx/android/content/Context.kt#L118) |
| Copy and paste inside a page | 2,000,000, whole | [measured] in Chromium and Firefox, with the clipboard of the test browser, not that of Windows |
| Windows, a desktop app opens a link | **32,500 arrived whole, 32,700 did not** | [measured], see below |

**The Windows limit is not settled.** Microsoft's [blog](https://devblogs.microsoft.com/oldnewthing/20031210-00/?p=41553) of 2003 says about 2,048, and [Electron](https://github.com/electron/electron/blob/54b8578b4db6f629df14f2ee884235863ef710c8/docs/api/shell.md#L63), on which Signal for PC is built, says 2,081 [documented]. Here `ShellExecuteEx`, the Windows function that such apps call, passed 32,500 characters to a test program [measured]. The test used a link type of its own, so that no real browser opened. Chromium and Firefox took a link of 32,000 as a start argument [measured].

### Two traps in Telegram

- **It changes text between two `__`** to italics and removes the marks. It spares links that you type or paste, but text that comes in through the share menu is not checked for links first [source code: [MediaDataController.java](https://github.com/DrKLO/Telegram/blob/4a0740dc2a41e53bbb563eee9dafdcf3999bb8d7/TMessagesProj/src/main/java/org/telegram/messenger/MediaDataController.java#L7750)]. That it damages our link is [inferred]. Our alphabet has `_`: two pairs of `__` occur in 8% of links of 2,000 characters and 25% of 4,060 [measured on random text]. The writer can prevent it by never letting `__` through.
- **It opens links in its own browser** unless its settings say otherwise [source code: [MessagesController.java](https://github.com/DrKLO/Telegram/blob/4a0740dc2a41e53bbb563eee9dafdcf3999bb8d7/TMessagesProj/src/main/java/org/telegram/messenger/MessagesController.java#L23640)]. The athlete's data is not there [inferred]. Pasting into the app avoids it.

## 2. How many links

Characters of the whole link, with the 32 of `https://truebeta.noodleyy.dev/r#`, an expiry and a check against damage. Mean of the 5 data sets of ticket 101. A reader was written this time: every link was read again and gave the same data. [measured]

| | No Sessions | A month (13) | A year (156) | Five years (780) |
| --- | --- | --- | --- | --- |
| **(a)** | 1,516 | 3,037 | **16,401** | 71,547 |
| **(b)** | 2,626 | 6,005 | **40,035** | 185,134 |
| (a), times in whole seconds | 1,450 | 2,886 | 15,423 | 66,953 |
| (b), times in whole seconds | 2,559 | 5,853 | 39,057 | 180,543 |

Number of links when one stream is cut, (a) / (b), the most of the 5 sets [measured]:

| Limit | No Sessions | A month | A year | Five years |
| --- | --- | --- | --- | --- |
| **2,000**: cautious, Discord, Signal | 1 / 2 | 2 / 4 | **9 / 21** | 37 / 96 |
| **4,096**: Telegram, Signal on a PC | 1 / 1 | 1 / 2 | **5 / 10** | 18 / 46 |
| 8,000: perhaps RCS, Telegram Premium | 1 / 1 | 1 / 1 | 3 / 6 | 10 / 24 |
| 16,384: Chrome's share menu in `url` | 1 / 1 | 1 / 1 | 2 / 3 | 5 / 12 |
| **65,536**: paste, through Signal and perhaps WhatsApp | 1 / 1 | 1 / 1 | **1 / 1** | 2 / 3 |
| 500,000: paste, the clipboard alone | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |

Only the last Sessions, with the Exercises they use: a week is 1,628 (a) or 2,951 (b), a month 2,940 or 5,906. [measured]

## 3. Several links

| | (i) One stream cut into parts | (ii) Links that each work alone |
| --- | --- | --- |
| **What belongs together** | Each part has a set id (the check of the whole), its number and the total: 13 bytes | Nothing to know: each link is a small set of whole records |
| **Wrong order** | No problem | No problem |
| **A double** | Ignored | Merge finds it unchanged |
| **A missing part** | **Nothing can be read.** The app can say "part 3 of 5 is missing" | The rest is in. The app cannot see that a period is missing, unless the link also says "3 of 7" |
| **An expired part** | The whole set is lost | Only that period; send that one again |
| **What the app must build** | Store half a set between taps, show it, clean it up | Nothing beyond one link |

The parts of (i) were put together in reverse order, with a double, a missing, an expired and a damaged one, and each was noticed. [measured]

What (ii) costs, links and total characters, one data set [measured]:

| | (i) | (ii), each with its Exercises | (ii), Exercises assumed |
| --- | --- | --- | --- |
| A year (a), limit 2,000 | 9 (16,994) | 47 (82,983) | 24 (45,572) |
| A year (a), limit 4,096 | 5 (16,796) | **7 (27,658)** | 7 (25,678) |
| A year (b), limit 4,096 | 10 (40,660) | 32 (124,066) | 22 (83,764) |
| A year (b), limit 2,000 | 21 (41,203) | Does not fit | Does not fit |

One link per calendar month of that year is 13 links of 1,306 to 3,079 characters in (a), and 2,095 to 6,175 in (b).

**When a record refers to something the receiver lacks:**

- **An Exercise**: `docs/export-format.md` says that an Exercise that a live Routine or Session refers to must be in the file. The code checks the file only, not the device (`src/data/importFile.ts`). If each link carries its Exercises, this rule stays as it is. If they are assumed, the rule must become "in the link or on the device", the order starts to matter, and a link that comes too early is refused as a whole. At 4,096 characters in (a) that saves no link at all, so carry them.
- **A Routine**: no problem. A Session keeps the GUID of its Routine for display only (ADR 0004).
- **Replace** must never be offered for a link that does not hold everything: it removes all local records first (ADR 0006). [inferred]

## 4. When it is too many

**My judgement, not a finding: 1 is good, 2 or 3 is acceptable for something rare, and from 4 it is too many.** Each link asks the sender for a message, and the receiver to go back to the chat, tap, and confirm the preview. Five links are some twenty actions, and one is easily forgotten.

So a year as tapped links is too many, in both variants. Better, in this order:

1. **Only what is new.** In (a) a month is one link in Telegram. This fits regular use.
2. **One long text to paste**, for the first time or after a long pause. It is the same link, copied instead of tapped.
3. **The Export file**, for five years, for a chat that cuts the text, or when a paste fails. It exists already.

## Recommendation, not a decision

1. **One link, no series, in v0.6.** Show its length in plain words: "can be tapped", or "copy this and paste it in TrueBeta".
2. **Choose (a) if the proof of concept works**: a month then fits in one Telegram message, in (b) it does not.
3. **Put a check in every link** (4 bytes here), so that the app can say "this link is not whole". Chat apps cut links, and `deflate-raw` does not notice.
4. **Share through `text`, not `url`**: a year in (a) is just over Chrome's 16,384. Avoid `__` in the link.
5. **Let the paste field find every link in a text.** Several copied messages can then go in at one time.
6. **If several links are wanted later, choose (ii)**, one per period, each with its Exercises.

## To try, most decisive first

Preparation: ask Claude to put `docs/research/102/test-page.html.txt` on `proto`. It makes links of a set length from random letters, and says **WHOLE**, **CUT** or **CHANGED** for one that you open or paste. Send only to yourself, such as Signal's "Note to Self".

1. **Paste, on the Pixel 9.** Choose 16,000, *Copy*, and send it in the chat app that you use. Copy the message there and paste it in the page. Then 60,000. *CUT at 16,000: a year cannot be pasted through that app, and "everything" becomes the Export file.*
2. **Tap, on the Pixel 9.** Send 1,900, 4,000 and 16,000 in the same app and tap each. *16,000 WHOLE: a year in (a) is one tap, and the advice above is too careful. 1,900 not WHOLE: tapped links are for a Routine only.* Also look where it opens: in Chrome, or inside the chat app?
3. **The share menu.** 16,000 and 30,000 with *Share as text*, then *Share as link*. *Expected: only "link" refuses 30,000.* With Telegram: 4,000 as text, five times. *CHANGED proves the `__` trap.*
4. **The PC.** Click the messages of 4,000 and 16,000 in the desktop chat program, not in the browser. *If 4,000 does nothing, everything on the PC goes by paste.*
5. **The feeling.** Send yourself five links of 4,000 and tap them one after another. *Fine for you? Then the limit of 3 above is too strict.*

## How it was measured, and its limits

- `format.mjs.txt` is the writer and reader, `test.mjs.txt` its test, `measure.mjs.txt` the sizes, `limits.mjs.txt` the browsers, and `windows-open.ps1.txt` Windows. Remove `.txt` to run them, beside `lib.mjs.txt` of ticket 101.
- The test also covers what the generator leaves out: tombstones, Archived records, changed ladders, Sessions without a Routine, mixed Sets. It was checked by breaking the reader in six ways; the test caught all six.
- Sizes are those of Node and Chromium 160, which are equal. Firefox 162 compresses about 1% worse: 16,779 against 16,562 for one year. Each wrote and read a year in under 0.1 second, under the app's CSP.
- **The data is invented.** With notes that hardly compress, a year in (a) is 20,160.
- The format needs real GUIDs, but the Export file accepts any text as an id. A record with another id cannot be sent this way yet.
- The source code is of December 2026 (Android's of March 2025), mostly unreleased versions. Chrome's is version 159.

## What this corrects in earlier tickets

- **Ticket 101**: its year of 13,550 characters used shortened record ids and whole seconds. With full GUIDs and times as they are stored now, (a) is 16,401; its estimates of 15,500 and 39,000 hold for whole seconds. The Firefox bug it cites for the clipboard is about pasting a picture in the address bar; the 1 MB limit itself is right.
- **Ticket 87**: a message of 64 KiB in Signal arrives whole, but its link is not tappable in the chat. Its Telegram limit of 4,096 is 8,192 with Premium.
