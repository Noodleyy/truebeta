# Screens and logging flow

The v0.1 screens and how they behave. Decided in [Mobile-first screens and logging flow](https://github.com/Noodleyy/truebeta-archive/issues/15). The clickable prototype is `prototypes/15-logging-flow/round-2.html` on the branch `prototype/15-logging-flow`; it is throwaway code, so rebuild from this document and use the prototype for look and feel only.

## Principles

- **Simple enough for anyone, without technical knowledge.** One thing at a time, one obvious main button per screen. Details sit behind a button.
- **Icons first, little text.** Actions and tabs show an icon without a visible word. The [desktop layout](#desktop-layout) has room for more words.
- Every icon-only control has an accessible name (`docs/ui.md`), so those names still need translating if the app ever gets a second language. A mouse or the keyboard shows it in a tooltip.
- Text stays where an icon cannot carry the meaning: names, values with their unit, screen and sheet titles, form labels, and the backup choices.

## Navigation

Three tabs: **Home**, **History** and **Progress**. Settings opens from Home. Smaller choices open in a bottom sheet (`<dialog>`), and closing it returns focus to the control that opened it.

That is the mobile layout. From 1024 px there is the [desktop layout](#desktop-layout).

## Moving between screens

How it moves is in `docs/ui.md`, *Motion*.

- A new screen opens at the top. Going back, by the app's Back button or the browser's, restores the place in the screen, also while its list is still loading. After a reload there is no place to restore.
- The app's **Back** button goes back in the history when the previous screen is the one it leads to, so that Android's back gesture does not reopen the screen just left. Otherwise, such as after a reload, it leads to its usual screen as a link does. It opens in a new tab as a link too.
- Since it can go back, the screen before is as the athlete left it, also a message with Undo that it showed.

## Desktop layout

Decided in [the desktop frame](https://github.com/Noodleyy/truebeta-archive/issues/127). The screens and their URLs are the same; this is the frame around them. Only the width counts. Crossing 1024 px keeps the screen mounted, so nothing typed, open or running is lost.

- A **sidebar** that stays in view, on every screen, logging included. From the top: logo and name, Home, History, Progress; at the bottom Settings, and below it today's Session card. The current item is filled. A Routine and logging mark Home, a summary marks History. It replaces the tabs and the Settings button on Home.
- **Today's Session card**, in the Routine colour, leads to the Session and says "Continue", or "Rest 1:30" while its Rest timer runs, to the same bound as the ring, with "You can go" after the lower one. It is there under the same condition as Continue on Home, which it replaces.
- The content is one large surface beside it. A single column in it is at most 42rem, centred. Sidebar and content are one centred block of at most 82rem.
- Every sheet is a dialog in the middle of the window that scrolls inside when it is taller than the window.
- The back button shows an arrow and "Back".
- A message with Undo floats at the bottom centre of the window, in inverted colours, without a timer. Errors stay where they are.
- A "Skip to content" link shows when it has the focus. Tab goes through sidebar, header and content.
- The first-visit install screen on iOS keeps the mobile layout, without the sidebar.

### History and Progress on desktop

Decided in [Home, History and Progress](https://github.com/Noodleyy/truebeta-archive/issues/128).

- One surface with a line between the list on the left (34%, at least 17rem, at most 22rem) and the summary or the charts on the right. The list stays in view and scrolls by itself, and the row of what is shown is marked, also in the Archived group.
- The URLs are the same. `/history` shows the newest Session and `/progress` the first Exercise that is not Archived. A Session that is being edited stays, also when another becomes the newest, until the athlete navigates.
- No "Done" and no "Back" beside the list. Choosing a row keeps the focus on it.
- After deleting a Session the newest one shows, with the Undo message at the bottom of the window.
- The charts are 22rem tall instead of 16rem.
- The summary right after finishing stands alone in the single column.
- Without a Session, or without anything logged, there is no split: the hint stands alone.
- One main area and one document title, that of the URL. The list's name is the heading of the screen, and that of what is beside it one level below.

## Home

- The current week as seven days, with a check mark on days with a logged Session.
- A list of Routines, each a card of its own: icon, name, date last done, and a play button that starts a Session in one tap. Tapping the row opens the Routine.
- **Continue**, shown when a Session was started today.
- Actions for a new Routine and for an empty Session.
- Without Routines, a hologram of the first one. At most one card at a time, for a backup or for installing. See `docs/first-run-install-update.md`.

From 1024 px ([desktop Home](https://github.com/Noodleyy/truebeta-archive/issues/128)) there are two columns. The main one has the Routines, then the Archived group, or what an empty Home has. Beside it, in 20rem, are the week in a card and below it "New routine" and "Start empty session", with their words, under each other. The backup or install card lies above both, over the full width. Continue is the sidebar's card.

## Logging a Session

One Exercise fills the screen:

- Progress through the Session's Exercises as round holds, the Exercise name, and small hints: the prescribed range, last time's value for this Set, and the rest.
- One large number with minus and plus. It can also be typed. No unit stands under it: its accessible name has it. An Exercise without a Prescription and without history therefore shows none.
- The Sets as circles: a logged Set shows its value, an empty one its number. Tapping one selects it for editing; a plus adds a Set.
- Added weight, Progression step, RPE and a note on this Exercise as buttons that open a sheet.
- An Exercise that does not use Added weight (*Editing*) has no button for it, and a new Session exercise of it starts without Added weight, whatever last time or the Prescription says: on starting a Routine, on adding and on swapping. A Session exercise that already holds an Added weight keeps its button, also when an old Session is edited, so that it can be seen and taken off. The button goes once the Added weight is taken off, and the focus goes to the check button.
- RPE is optional: a whole number from 1 to 10. Choosing one closes the sheet, which can also clear it again. The "last time" hint shows last time's RPE beside its value, such as "Last time: 8 reps · RPE 7".
- One main check button. It logs the Set and moves to the next empty Set, then to the next Exercise, then to the summary.
- A logged Set that is selected can be taken back with a button beside the check button. Its place stays, empty, and the rest of the Exercise stays as it was. There is no question first: a short message offers to undo it, until a Set is logged or that Exercise is swapped. Removing and taking back share that message, so it holds the last one only.
- A list button opens all Exercises of the Session: jump to one, add, swap, remove, or finish early. None of this changes the Routine.
- An added Exercise has no Prescription, so it starts with one empty Set. Swapping keeps what was already logged or noted for the old Exercise and puts the new one after it. Removing takes the logged Sets and note along, and can be undone from a short message until the next Set is logged.
- A Session without Exercises, such as an empty one, opens with choosing an Exercise.

**On a short screen** (below 1024 px wide and up to 45rem, that is 720 px, high) the dose, rest and "Last time" share one line also while not resting, and the button of the Hold timer stands beside the number, so that every button is in view. With a very long name, two rows of Sets, the Undo message or larger text the page may scroll.

Below 1024 px the check button stays in view above the tab bar, also when the page has to scroll, and what gets the focus is scrolled clear of it.

The large number is a **suggestion**: last time's value for the same Set, otherwise last time's final Set, otherwise the lower bound of the prescribed range. "Last time" is the latest earlier Session in which something of this Exercise was logged; a Session where nothing of it was logged does not count. The Set stays empty in the data until the check button is pressed. This refines the pre-fill rule of the [domain model](https://github.com/Noodleyy/truebeta-archive/issues/9), where the field was shown empty.

### Desktop

Decided in [logging on desktop](https://github.com/Noodleyy/truebeta-archive/issues/129) and [mouse, keyboard and focus](https://github.com/Noodleyy/truebeta-archive/issues/131).

- The logging screen is as above, with all Exercises of the Session beside it in 20rem: their logged count, the current one marked, a click to jump, swap and remove on each, and "Add exercise" and "Finish" below, with their words. It replaces the list button and its sheet. Adding and swapping open the choice list as a dialog. A Session without Exercises is as on a phone.
- Choosing an Exercise there, also by adding or swapping, moves the focus to the check button. Removing moves it to Undo, or to the check button when there is nothing to undo.
- The summary right after finishing stands alone in the single column.

### Keyboard

On the logging screen, at any width:

| Key | Does |
| --- | --- |
| ↑ / ↓ | The number 1 up or down |
| ← / → | The previous or next Set |
| Enter | Logs the Set |

- They work with the focus nowhere (also on the content after "Skip to content"), on the number field, on the check button or on a Set. On anything else a key does what it always does.
- In the number field ← and → move the text cursor. Enter on the selected Set logs it, on another Set it selects that one.
- Off while a sheet or the Hold timer is open, and with Ctrl, Alt or Cmd. Held down, ↑ and ↓ keep counting and Enter logs once.
- Beside the Exercises, a quiet line below "Finish" reads "↑↓ number · ←→ set · Enter log", only when a mouse is used.

## Rest timer

Decided in [the timer prototype](https://github.com/Noodleyy/truebeta-archive/issues/107).

- Logging an empty Set starts the rest of its Prescription, also when the next Set is of another Exercise. Logging during a rest starts it again, and a Set without a rest stops it. The last empty Set of the Session starts none. Correcting a logged Set changes nothing.
- It shows on the logging screen as a ring in the hold shape that fills as the rest passes, with the time left inside it and **Skip rest**. It lies over nothing: the number, the Sets and the check button stay usable below it. Meanwhile the number is smaller, the dose, rest and "Last time" share one line, and the Added weight and note buttons are hidden.
- **Below 1024 px** it is one row: the words on the left, the ring in the middle with only the time in it, and Skip rest on the right, its icon above the word. Skip rest stays at the same place until the timer is gone. The ring takes the height that is left, between 7rem and 12rem and at most 46% of the row's width, so that it gives way first: from 640 px of app height the whole screen fits while resting. A very long name, two rows of Sets, the Undo message or larger text can still need a little scrolling; the check button stays in view then.
- **From 1024 px** it is large, in the middle, with the words inside the ring and Skip rest below it.
- With a range, both ends are written out ("min 1:30", "max 2:00"), the one being counted to in bold, with a line in the ring at the minimum. It counts down to the minimum, then shows "You can go" and counts down to the maximum. A single rest value ends there ("rest 1:30").
- It ends with **Rest done**, which stays until it is closed or a Set is logged. The button then says Close, and below 1024 px the ring holds a check mark. A screen reader hears "Rest done", also on another screen, and not the seconds. While the Timer signals switch is off it ends quietly.
- With the switch on it gives the "go" signal at the minimum of a range and "finished" at the maximum or at a single rest value ([Timer signals](#timer-signals)). A range that starts at 0 gives no "go". During the 5 seconds to take position of a Hold timer it gives none.
- Taking back the Set that started it stops it, and undoing brings it back.
- On Skip rest, on Close and when that Set is taken back, the ring shrinks and fades while the rest of the screen glides to its place (`docs/ui.md`, *Motion*). The focus goes to the check button, or to Undo after taking back.
- It shows on the logging screen of its Session only (on desktop the sidebar card shows the time left on every screen), and keeps running elsewhere, also over a reload. Only its start is kept, on the device: nothing goes into the database or the Export file, and the time is worked out from the clock.
- While it counts, the screen stays on, on every screen of the app, unless its Session is deleted. A device that refuses that has the same timer.

## Hold timer

Decided in [the timer prototype](https://github.com/Noodleyy/truebeta-archive/issues/107).

- An Exercise with Hold time as its Measure type has a button to start it, below the number, and beside it while the Rest timer shows or on a short screen. The number can still be typed.
- The large number is the **target**: it can be changed before the start. Without a number that can be logged it does not start.
- One tap starts **5 seconds** to take position, over the whole screen. A tap cancels, which changes nothing, also not a running rest.
- Then it counts up in large digits, from 1024 px large enough to read across a room, and a running Rest timer ends.
- At the target the whole screen takes the Routine colour, with a large check mark and the running time below it. It flashes once, not with reduced motion. A screen reader hears "Target reached", and not the seconds.
- A tap anywhere stops it, as does Escape. Stopped before the target, the measured time is filled in (whole seconds, at least 1). After it, the target is filled in, and a button offers the measured time.
- It never logs: only the check button does.
- With the Timer signals switch on, it gives "go" after the 5 seconds to take position and "finished" at the target.
- While it runs, the screen stays on. It is not kept over a reload.

## Timer signals

A bell, with a vibration where the browser can do it, for the athlete who does not watch the screen. Two kinds: **go** and **finished**. The switch is in [Settings](#settings).

- Only when a timer gets there by itself: not on Skip rest, Close, logging or taking back a Set, or stopping or cancelling a Hold timer.
- On every screen while the app is in view. A timer whose Session was deleted gives none.
- Never late: nothing while the app is hidden, nothing on coming back or after a reload for a moment that has passed, and nothing more than 1 second late.
- A browser gives sound only after a tap, so after a reload there is no sound before one.
- What is on the screen and what a screen reader hears are the same with and without them.

## Finishing

- Climbing holds fall over the summary of a Session that was just finished, from 0.3 s on, so that on a phone the summary has slid in first.
- A Session still has no status. The summary lists what was logged, with the RPE, offers a note, and its main button only goes Home.
- Below 1024 px "Edit session" and "Done" stay in view above the tab bar, however long the summary is, and what gets the focus is scrolled clear of them.
- A Session without a logged Set and without a note, also none on an Exercise, is discarded when the user leaves it, and never shows up in History. An RPE alone does not keep it.
- Deleting a Session can be undone from a short message, instead of asking for confirmation first.

## History

A list of Sessions, newest first, each a card of its own: Routine icon, name and date. Opening one shows the same summary, where every Exercise can still be edited. The start date and time can be changed there too.

- Each Exercise in the summary opens it on the logging screen, whose back button returns to the summary. Exercises with nothing logged are listed apart, so that they can be filled in too. A button opens the logging screen too, so that an Exercise can be added, also to a Session without any.
- The summary has a button to delete the Session. History then says so, with a way to undo it, and focus moves to that button.

## Progress

- A list of Exercises, each a card of its own, with the latest result and a small trend line.
- **Every Exercise gets the same chart**, flexibility included: the domain model does not mark an Exercise as flexibility, so the app cannot treat it differently.
- The chart shows the best Set per Session over the whole history, in reps or seconds. When Added weight was used, a second chart shows the weight.
- With a Progression ladder, the line breaks at each change of step, because values on different steps cannot be compared. Each stretch is named, and the small trend line in the list breaks too. A Session that did the Exercise on two steps gives one point, on the harder one. Its Added weight is the heaviest used on that step.
- The best result shown is the best Set on the current Progression step. It does not take Added weight into account.
- A button switches to a table with the same data.
- This is good enough for v0.1 and may change later. Known weak spot: an Exercise used in two Routines with different weights gives a zigzag line.

## Editing

- **Order**: the Exercises of a Routine and the Progression steps are put in order by dragging a row (by touch: its handle), or with "Move up" and "Move down", which a tap on the handle opens (`docs/ui.md`, *Components*).
- **Routine**: name, icon, colour, and its Prescriptions in order. A Prescription is edited in a sheet, with minus and plus for both ends of each range. Added weight (kg, steps of 0.5) and rest (seconds, steps of 15) can also be typed and may be left empty, as may the four-digit tempo.
- **Exercise**: name, Measure type as two large choices (Reps or Seconds, only while it has not been logged), and an optional Progression ladder. A step that a Routine or Session holds can be renamed and moved, but not removed.
- **Uses added weight** is a switch in the sheet of a Prescription, above the Added weight field, on for a new Exercise. It belongs to the Exercise: it holds in every Routine and is stored at once, not with the Routine. Off hides the field, and the button on the logging screen (*Logging a Session*). The planned Added weight stays, unused, in the Routine and shows again when the switch goes on; what was typed and cannot be stored counts as not typed. History, the summary and the Progress charts do not look at the switch.

### Editing a Routine on desktop

Decided in [the Routine editor and Settings](https://github.com/Noodleyy/truebeta-archive/issues/130). From 1024 px what is being edited stands in a panel of 24rem beside the draft instead of in a sheet.

- The main column holds the name, the icon button, the list of Exercises, "Add exercise" and "Save routine". "Share routine" and "Archive routine" or "Delete routine" stay in the header. All of these have their words.
- The panel shows one thing at a time: a Prescription with its Progression ladder below it, the icon and colour, or choosing and creating an Exercise. When nothing was chosen it is the first Exercise, and in a Routine without Exercises the choice list. Adding an Exercise opens its Prescription. The row of an open Prescription is marked.
- There is no "Done": a change goes into the draft at once, and "Save routine" stores it. A typed Exercise name is stored when its field is left, the ladder and "Uses added weight" at once.
- While something typed cannot be stored, such as a range that ends below its start, the panel stays on that Prescription: choosing something else or saving shows what is wrong. Removing the Prescription still works.
- Rows are dragged to reorder, with a grab cursor and a hover. The handle's "Move up" and "Move down" work as on a phone.
- Choosing a row moves the focus to the panel, and Escape brings it back to the row.
- Leaving an unsaved Routine through the sidebar works as leaving it on a phone, without a warning.
- What was chosen or used in the panel is still open as a sheet below 1024 px, and the other way round.

### Routine icon

Each Routine has an icon, chosen from a small fixed set. It is part of the Routine record and of the export file. Store our own key for the icon, not the Lucide name, so a renamed icon in the library never touches the data. The set must not reuse icons that already mean an action in the app.

## Sharing a Routine

The editor of a saved Routine has a **Share routine** button in its header, beside "Archive routine" or "Delete routine": an icon, with its words from 1024 px. A new Routine and Home have none.

It unfolds a card below the header, which pushes the editor down. The button tells whether the card is open. The button closes it, and so does Escape on the button or in the card; the focus then goes to the button. The card holds:

- That exercises, sets, weights and ladders go along, and results and notes do not.
- "The link works for" 1, 7 or 30 days, with 7 chosen.
- "Share link", only where the browser has a share menu, and beside it "Copy link". The share menu gets the link alone, as text. Cancelling it does nothing.
- "Copy link" then says "Copied", and a screen reader hears "Link copied". When sharing or copying fails, an alert says so, and the other button still works.
- Until which day TrueBeta opens the link.

While the draft differs from what is stored, the card holds only "You changed this routine. Save it first, so that the link holds what you see." with **Save and go on**, which saves, stays in the editor and brings the choices back, with the focus on the card. So does taking the change back. Something in the panel that cannot be stored counts as a change. "Save and go on" refuses what "Save routine" refuses.

A Routine without Exercises has only "This routine has no exercises yet. Add one first." in its card, and one whose link would be longer than 4,096 characters only "This routine is too big for a link. Shorter names or fewer exercises make it fit."

The link holds the Routine as it is stored (`docs/share-link.md`). It is made before the tap, and anew when the days, the Routine, one of its Exercises or the day changes.

## A Shared Routine

A Share link opens `/shared`, a page inside the app with its tabs or sidebar, called "Shared routine". It counts as Home, as a Routine does, and has no back button. It stores nothing before the tap on "Add to my routines". A second link opened in the same tab takes the place of the first.

It shows the icon and name, and one list in the order of the Routine: each Exercise with its dose, Added weight, rest and tempo, and a tag "Yours" or "New". A new one also shows its Progression ladder. "Add to my routines" stays in view at the bottom, in the Routine colour.

- **Without data on this device**, that is without an Exercise, Routine or Session that is not deleted, there are no tags, and the page starts with "TrueBeta is a free tracker for climbing training. It works in your browser, without an account."
- **What adding changes** is said under the Exercise it is about, at its first place when the Routine holds it twice. Which Exercise counts as theirs: `docs/share-link.md`.
  - "Comes back from Archived"
  - "Adds the step “Advanced tuck” to your ladder", or "Adds the steps “Tuck” and “Straddle” to your ladder" for more steps or a whole ladder
  - "You have added weight off, so its planned weight stays hidden"
  - "You have one in reps. This one is in seconds, so it is added separately", and the other way round
- **A name that is taken** is said beforehand: "You already have a routine “Pull day”. This one is added as Pull day (2)."
- **Without data on this device** the list is also followed by "Already use TrueBeta somewhere else? Copy the link and paste it there.", with **Copy link**, which copies the address of the page and then says "Copied"; a screen reader hears "Link copied". When copying fails, an alert says so. The installed app leaves this out, and so does an iPhone or iPad while adding asks to install.
- **On an iPhone or iPad** that has not chosen to go on without installing, "Add to my routines" first opens a sheet about installing (`docs/first-run-install-update.md`).
- **Adding** makes a copy (`docs/share-link.md`) and leads to Home, which says "“Pull day” is added to your routines.", without Undo. Home takes the place of the page in the history, so that Back does not return to it. When the device is full, the page stays, with the message for that, and nothing is stored.
- **During a Session** it is the same page without a warning. Logged Sets and the Rest timer stay, and the Session does not change.

A link that does not work shows an icon, a heading, one sentence and "Go to Home":

| | Heading | Sentence |
| --- | --- | --- |
| Damaged, cut off or without data | This link is not complete | A part of it is missing. Copy the whole link again, or ask for a new one. |
| Expired | This link has expired | Ask the person who sent it for a new one. |
| From a newer version, when updating did not work | This link needs a newer TrueBeta | Updating did not work just now. Connect to the internet and open the link again. |

A link from a newer version first says "Looking for an update…" and opens after the reload (`docs/share-link.md`).

## Pasting a Share link

For a link that opened in another browser than the app, or that sits in a chat message. While a new Routine has no Exercises, "New routine" starts with **Paste a shared routine**, with its words at any width. A saved Routine never has it.

It opens the sheet "Paste a link": a field and, where the browser can read the clipboard, a **Paste** button. A link in what is pasted, also inside a whole message and from another address of the app, goes straight to the page of the Shared Routine; with two links it is the first (`docs/share-link.md`). Anything else says "This is not a link to a TrueBeta routine." When the browser refuses the clipboard, the field stays to paste in by hand.

## Archiving and deleting

A used Exercise or Routine can only be Archived, an unused one only deleted (a soft delete). An Exercise is used when a Routine or Session refers to it, a Routine when a Session was started from it. A Session that no screen shows does not count.

- A Routine: one button at the top of its editor.
- An Exercise: a button on its row in the list of Exercises in the Routine editor, and on its Progress screen. The lists during a Session offer neither.
- Both can be undone from a short message, which belongs to that visit of the screen and has no timer. In the list of Exercises it holds the last one only.
- An Archived one is gone from the choice lists and from Home. Routines that hold an Archived Exercise, past Sessions and Progress do not change.
- A collapsed **Archived** group ends the Routine list on Home and the list on Progress, to bring one back.

## Settings

Shows short status lines for storage and offline use, and offers installing, and saving and opening a backup (`docs/export-format.md`). An **Appearance** block chooses the Palette and the mode (`docs/colours.md`). A switch **Timer signals** follows Appearance, with "A sound when a rest or hold is over. Also vibrates in some browsers." It is off at first and kept on this device only, like the Palette: it is not in the database or the Export file. Turning it on gives the "finished" signal once, a bell with a vibration where the browser can do it, so that the athlete knows what to expect and can set the volume. **About this app** opens from here: what the app is, that data stays on this device, and the version. See `docs/first-run-install-update.md`. The Settings screen itself ends with "TrueBeta" and the version number.

From 1024 px it is two columns: storage, backup, installing and offline status, then Appearance and Timer signals, on the left, and the text of About this app with "TrueBeta" and the version below it on the right, in 20rem. It has no link to About and no back button. About this app keeps its own URL.

## Colours

Each Routine has one Routine colour that follows it through the app. The Palettes and the rules are in `docs/colours.md`.
