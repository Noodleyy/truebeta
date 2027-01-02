# Screens and logging flow

The screens and how they behave. The v0.1 screens were decided in [Mobile-first screens and logging flow](https://github.com/Noodleyy/truebeta-archive/issues/15). The clickable prototype is `prototypes/15-logging-flow/round-2.html` on the branch `prototype/15-logging-flow`; it is throwaway code, so rebuild from this document and use the prototype for look and feel only. Plans and the Progress hint were decided in the [spec of v0.7.0](https://github.com/Noodleyy/truebeta/issues/144); where it differs from this document, this document holds.

## Principles

- **Simple enough for anyone, without technical knowledge.** One thing at a time, one obvious main button per screen. Details sit behind a button.
- **Icons first, little text.** Actions and tabs show an icon without a visible word. The [desktop layout](#desktop-layout) has room for more words.
- Every icon-only control has an accessible name (`docs/ui.md`), so those names still need translating if the app ever gets a second language. A mouse or the keyboard shows it in a tooltip.
- Text stays where an icon cannot carry the meaning: names, values with their unit, screen and sheet titles, form labels, and the backup choices.

## Navigation

Three tabs: **Home**, **History** and **Progress**. Settings opens from Home, as do the [page of a Built-in plan](#the-page-of-a-built-in-plan) and the [page of a Plan](#the-page-of-a-plan), which count as Home. Smaller choices open in a bottom sheet (`<dialog>`), and closing it returns focus to the control that opened it.

That is the mobile layout. From 1024 px there is the [desktop layout](#desktop-layout).

## Moving between screens

How it moves is in `docs/ui.md`, *Motion*.

- A new screen opens at the top. Going back, by the app's Back button or the browser's, restores the place in the screen, also while its list is still loading. After a reload there is no place to restore.
- The app's **Back** button goes back in the history when the previous screen is the one it leads to, so that Android's back gesture does not reopen the screen just left. Otherwise, such as after a reload, it leads to its usual screen as a link does. It opens in a new tab as a link too.
- Since it can go back, the screen before is as the athlete left it, also a message with Undo that it showed.

## Desktop layout

Decided in [the desktop frame](https://github.com/Noodleyy/truebeta-archive/issues/127). The screens and their URLs are the same; this is the frame around them. Only the width counts, except for the [Rest timer](#rest-timer). Crossing 1024 px keeps the screen mounted, so nothing typed, open or running is lost.

- A **sidebar** that stays in view, on every screen, logging included. From the top: logo and name, Home, History, Progress; at the bottom Settings, and below it today's Session card. The current item is filled. A Routine, a Plan, a Built-in plan and logging mark Home, a summary marks History. It replaces the tabs and the Settings button on Home.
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

From the top:

- The messages of what was just added, archived or deleted.
- The cards about what to do next: [after a Cycle](#after-a-cycle) and [after a break](#after-a-break).
- The current week as seven days, Monday to Sunday, with a check mark on days with a logged Session. It is not the week of a Cycle, which is always written as "Week 2 of 6".
- **Continue**, shown when a Session was started today, with the name of its Plan. So has the card in the sidebar.
- At most one card, for a backup or for installing (`docs/first-run-install-update.md`).
- A group for [each Plan](#a-plan-on-home).
- A list of the Routines that are in no Plan, each a card of its own: icon, name, date last done, and a play button that starts a Session in one tap. Tapping the row opens the Routine. Beside a Plan it is headed "Other routines".
- **Training plans**: a card for each Built-in plan that the athlete does not have, with its name and "6 weeks · 4 workouts a week". A card goes once its plan was added, and the heading goes with the last card. An Archived Plan counts as not having it.
- The collapsed [Archived group](#archiving-and-deleting).
- Actions for a new Routine and for an empty Session.

What an empty Home shows: `docs/first-run-install-update.md`.

From 1024 px ([desktop Home](https://github.com/Noodleyy/truebeta-archive/issues/128)) there are two columns. The main one has the Plans, the Routines, the training plans and the Archived group, or what an empty Home has. Beside it, in 20rem, are the week in a card and below it "New routine" and "Start empty session", with their words, under each other. The messages and cards above the week on a phone lie above both columns, over the full width. Continue is the sidebar's card.

What depends on the date, such as "Up next" and the question after a break, is worked out when Home is opened or the athlete comes back to the app, not while they look at it.

### A Plan on Home

The groups stand in the order in which the Plans were added. A Plan without a Routine left, Archived ones not counted, shows nowhere. An Archived Routine that comes back brings it back.

- A heading with the name and "Week 2 of 6", or "Week 6 of 6 · Deload". It opens the [page of the Plan](#the-page-of-a-plan).
- A large card for the Routine that is up next: "Up next" or "Up next, rest first", its name, its Exercises with the dose of this week, including the planned step, and "Start".
- The other Routines small below it, in the order of the Plan, each with a play button, and a check mark when done this week, which a screen reader hears as "done this week". They stand in two or three columns, four always in two.
- In the Deload week: "Deload week: 1 set of everything, and go lighter too."
- Without a running Cycle: "Start cycle", and all Routines small, without week, check marks or "Up next". After the tap the focus moves to "Start" of what is up next.

### The week of a Cycle

Nothing of it is stored: it follows from the Sessions (ADR 0009). The rules are in `src/data/cycleRules.ts`.

- A **week is done** when every Routine of the Plan that is not Archived or deleted has a Session with at least one logged Set, started from it in that week, since that week was last chosen. A note alone does not count, and the same Routine twice counts once. A week passes by this, never by the calendar.
- A Session belongs to the week in which it was started and keeps its Sets when the week changes during it. Changing its date never changes the week.
- Deleting a Session, and Archiving a Routine, can therefore move the week back or on, and Undo moves it again. A week in which something was logged since the last choice is never left behind for an earlier one.
- **Choosing a week**, back or forward, starts it fresh, with none of its Routines done. Logged Sessions do not change.
- Adding a Plan starts its Cycle in week 1, unless another Plan has a running one. "Start cycle" starts one at any time, so two can run on purpose. A Plan has one running Cycle at most.
- After the Deload week the Cycle is finished. "Stop cycle" ends it early, without counting as finished and without advice. In the Deload week it is "Finish cycle", which counts as finished also when not every Routine was done.
- Without a running Cycle the Routines of a Plan are ordinary ones, with the Sets of week 1.

**Up next** is the first Routine, in the order of the Plan, that is not done this week and does not need rest today. When all that is left needs rest, it is the one that is ready first, with "rest first" and no day named. The rest rules of the Plan go by calendar date, also across weeks, and count Sessions of the same Plan with a logged Set. Starting another Routine gives no question or warning.

### After a break

A break is more than 14 calendar days in local time: day 14 is still fine, from day 15 it is one. When a Plan with a running Cycle past week 1 was last trained that long ago, Home shows a card "Welcome back" with the number of days and the name of the Plan:

- "Go on with week 3", which changes nothing;
- "Go back to week 2", only from week 3 on, and in the Deload week "Finish cycle" instead;
- "Start again from week 1".

It asks once per break: an answer, or a week chosen during the break, ends the question. Training without answering means going on with this week. Two Plans can ask at once. After an answer the focus moves to the heading of the Plan.

### After a Cycle

A finished Cycle gets a card "Front lever hypertrophy is finished" with advice, until the athlete chooses. It stands on Home, and on the summary of the last Session of the Cycle, also when that is opened from History, never while logging. It has one sentence, a folded row "What changed" ([Earlier cycles](#the-page-of-a-plan)) and the choices.

"In a row" goes through the finished Cycles of all Plans from the Built-in plans, in the order in which they were started, and counts back as far as they are of the same Built-in plan: a finished Cycle of the other one starts the count anew. A stopped Cycle in between, or months between them, changes nothing.

| After | Main button | Below it |
| --- | --- | --- |
| 1 hypertrophy Cycle | "Start another cycle" | "Start Front lever skill instead" |
| 2 or more in a row | "Start Front lever skill" | "Another hypertrophy cycle instead" |
| 1 skill Cycle | "Start another cycle" | "Start Front lever hypertrophy instead" |
| 2 or more skill Cycles in a row | "Yes, another skill cycle" and "No, back to hypertrophy", equal | |

- After 2 skill Cycles in a row "What changed" is open, with the skill Routines only, above the question "Are you getting better?".
- Every card also has "Not now", which is an answer too.
- When the athlete does not have the other plan, "Start" reads "Add". It opens the [page of that Built-in plan](#the-page-of-a-built-in-plan), filled in, and the advice counts as answered once the plan is added. When the other Plan already has a running Cycle, the button opens that Plan, which answers the advice too.
- Starting any Cycle of the finished Plan or of the advised one answers the advice too. A Cycle whose advice was answered stays finished.
- An Archived Plan, and one without a Routine left, shows no advice.
- Home can show the card before the last Session of the Cycle is finished.
- From the summary, a choice that starts a Cycle leads Home, and after "Not now" the focus goes to "Done". On Home it moves to the heading of the Plan.

## The page of a Built-in plan

The content of the Built-in plans, texts and numbers included, is in `src/data/builtInPlans.ts`.

- What the plan is for, its size, how it works, and the credit with links to the video and the article. Then "Your exercises": "These are a good start. Tap one to change it.", with a row per category with its Exercise and step. "Add plan" stays in view at the bottom. From 1024 px the text stands beside the list.
- From the advice it says "Filled in with what you do now. You can still change it.": per category the Exercise of the Plan that was finished, with the step of its last time, otherwise its planned step.
- A row opens a sheet: the Exercises of the plan, with the tag "Yours" on one the athlete has and what it is done on under its name ("On a low bar or rings."), a button "Use another exercise of mine" (those of the same Measure type, without Archived ones), and the steps as buttons, with the step that the plan starts on also when their ladder lacks it. One that is Archived says "Comes back from Archived".
- The step chosen at first, for an Exercise the athlete has trained, is that of the last time with this range, otherwise with any range. Otherwise it is the plan's. An Exercise of their own that the plan does not offer, never trained, has none.
- One choice fills every Routine that has the category, and a category is not shown again after adding.
- An Exercise the athlete already has is matched and completed as for a Shared Routine (`docs/share-link.md`, *Adding*).
- **Adding** is all or nothing. It leads to Home, which says "“Front lever hypertrophy” is added to your routines.", and Home takes the place of the page in the history.
- **A plan they already have** says "You already have this plan." above the text. During a Cycle it says the week and has "Go to your plan", otherwise "Start a new cycle", which leads Home, and a quiet "Add it a second time". A second Plan gets a number behind its name and the names of its Routines, such as "(2)". With several, the one with a running Cycle is meant, otherwise the latest.

## The page of a Plan

Opened from the heading of its group on Home.

- **The weeks** as holds in a row: passed ones with a check mark, the current one filled, the Deload week with a feather. Choosing one shows its Routines with the Sets of that week, which change right there with minus and plus, at least 1, and are stored at once. Looking at a week changes nothing else. A range of Sets moves as a whole.
- The current week says "You are here". Another one has "Go to this week", with "The week you go to starts fresh. Everything you logged stays."
- The Deload week has the same line as on Home, also when the athlete raised its Sets.
- Below: "How this plan works", folded; "Earlier cycles"; and "Start cycle", "Stop cycle" or, in the Deload week, "Finish cycle", which leads Home.
- "Archive plan" is in the header, with its words from 1024 px.
- The number of weeks, the Deload week, the rest rules, which Routines belong to the Plan, their order and its name cannot be changed.
- The Back button of a Routine opened from here leads to Home.

**Earlier cycles** lists the Cycles that ended and have a logged Set, the one started last first, with the dates of the first and last such Session and "Finished" or "Stopped in week 3". A row opens to **what changed**, or to "Nothing logged before the Deload week.": per Exercise and range, the best Set of the first week in which it was done against that of the last one, the Deload week left out. The best Set is on the hardest step, then with the most weight, then with the most reps or seconds: "Tuck 8 s → Advanced tuck 5 s" or "10 kg × 8 → 12.5 kg × 9". Done in one week only, it shows that result alone, and without a change "same". A week that was chosen anew counts as another week. An Exercise added during a Session has a row without a range, and a swapped one and the new one each have a row. There is no verdict and no colour for better or worse.

## Logging a Session

One Exercise fills the screen:

- Progress through the Session's Exercises as round holds, the Exercise name, and small hints: the dose, the rest and "Last time" ([What a Session starts with](#what-a-session-starts-with)).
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

The check button stays in view, also when the page has to scroll: above the tab bar below 1024 px, and from there at the bottom of the window. What gets the focus is scrolled clear of it.

The large number is a **suggestion** ([What a Session starts with](#what-a-session-starts-with)). The Set stays empty in the data until the check button is pressed. This refines the pre-fill rule of the [domain model](https://github.com/Noodleyy/truebeta-archive/issues/9), where the field was shown empty.

In a Session of the Deload week the dose has the line "Deload week: go lighter too".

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

## What a Session starts with

The rules are in `src/data/lastTime.ts`. They hold for every Routine, in a Plan or not.

- **Sets**: those of the week of a running Cycle, otherwise those of week 1 or of the Routine.
- **Last time** is the latest earlier Session in which something was logged of the same Exercise **with the same range**, from any Routine. Each Session is judged by its own copy of the Prescription. Sessions of a Deload week are skipped, unless there is nothing else. An Exercise that comes twice with the same range is paired by its turn.
- **Progression step and Added weight** come from last time, except that **a Progression step or Added weight that the athlete just chose goes first**.
  - A choice is made by adding a Plan, or by saving a Routine with another planned step (the easier end) or another lower planned Added weight. Removing the planned Added weight is a choice to go without; removing the planned step is none. A step or weight that came with a Shared Routine is none either.
  - Step and weight are kept apart. A choice counts for every Routine with that Exercise and range.
  - It holds until the Exercise was done with that range, or with that Prescription before its range was changed, in a Session made after the choice. A Session of a Deload week starts with it and does not use it up.
- **Without a last time with this range**, each comes from the first of these that gives one: the last time with the same Prescription, before its range was changed; what the Routine plans; the last time with another range; and for the step the first of the ladder.
- **The suggested number** comes from the latest Session with the same range, step and Added weight, for the same Set, otherwise its final Set. Without one it is the low end of the range. So it changes with the step or weight during a Session. In a Session of the Deload week it is always the low end.
- **"Last time"** shows last time's value for this Set, with its step or weight when that differs from the current one, and its RPE: "Last time: 12 reps · Tuck". It says "0 kg" when that was done without Added weight and the current Set has one. Without a last time with this range there is no such line.
- An Exercise added during a Session has no range: it looks at the last time with any range, and the number stays as it was when nothing was done on that step or with that weight.
- An Exercise that does not use Added weight starts without it (*Editing*).

## The Progress hint

For every Exercise with a Prescription, in a Plan or not. The rules are in `src/data/progressHint.ts`. Nothing about a hint is stored, also not that it was accepted.

**When it shows**

- It looks at the last 2 Sessions with the Exercise and range, from any Routine, without those of a Deload week. Both must have been done on the step and Added weight of the current Session, so a Session that starts on others than last time has no hint.
- **Going up**: both reached the range. By the choice "Near the top", the default: every planned Set was done, at least one reaches the top, and the others its upper half. By "Every set at the top": all reach the top. With a range of Sets, the low end is what was planned.
- **Going easier**: each of the two had a planned Set below the range. A skipped Set is not below it.
- The same Exercise with the same range twice in one Session: all uses on that step and weight must reach it.
- After a break in the Exercise there is no hint to go up until it was reached once more. Doing it in a Deload week counts against the break.
- **Going up suggests**, the first that fits: more Added weight when it is used; the next step; adding weight when the Exercise uses it; otherwise only "Time to make it harder". It may go beyond what the Routine plans.
- **Going easier suggests** less Added weight, down to none, then the step before. With nothing easier there is no hint.
- There is none in a Session of a Deload week, on a logging screen opened from a summary, with the choice "Off", or with the switch in [Settings](#settings) off.

**While logging**

- The button of the step or of the Added weight gets a second half, in one dashed outline in the Routine colour: "Tuck" and beside it "↗ Advanced tuck", or "10 kg" and "↗ 12.5 kg". Going easier has an arrow down. The first half still opens the sheet; one tap on the second accepts. Its accessible name says what it does: "Go to Advanced tuck", "Go back to Tuck", "Add 2.5 kg", "Go to 12.5 kg" or "Take the weight off", which shows "weight off".
- A line below says why: "Last 2 times: 12 · 11 · 10 and 12 · 12 · 11 reps", or "Below 6 the last 2 times: …".
- With nothing to tap it is the words "Time to make it harder", with the same line.
- While resting the line is left out and the button with the hint stays, also that of Added weight.
- Accepting is as changing the step or weight by hand: only this Session changes. The screen then says "Up to Advanced tuck, from 8 reps" (or "Down to …"), with a button back. While resting and on a short screen there is only that button, among the others. The number starts at the low end, and the focus goes to the check button.
- The hint and the way back are gone once the first Set of the Exercise is logged. The way back is also kept after leaving the screen, until a reload.

The summary shows it for the next time (*Finishing*). No other screen shows a hint.

## Rest timer

Decided in [the timer prototype](https://github.com/Noodleyy/truebeta-archive/issues/107).

- Logging an empty Set starts the rest of its Prescription, also when the next Set is of another Exercise. Logging during a rest starts it again, and a Set without a rest stops it. The last empty Set of the Session starts none. Correcting a logged Set changes nothing.
- It shows on the logging screen as a ring in the hold shape that fills as the rest passes, with the time left inside it and **Skip rest**. It lies over nothing: the number, the Sets and the check button stay usable below it. Meanwhile the number is smaller, the dose, rest and "Last time" share one line, and the Added weight and note buttons are hidden.
- **Below 1024 px wide, or up to 800 px (50rem) high**, it is one row: the words on the left, the ring in the middle with only the time in it, and Skip rest on the right, its icon above the word. Skip rest stays at the same place until the timer is gone. The ring takes the height that is left, between 7rem and 12rem and at most 46% of the row's width, so that it gives way first: from 640 px of app height the whole screen fits while resting. A very long name, two rows of Sets, the Undo message or larger text can still need a little scrolling; the check button stays in view then.
- **From 1024 px wide in a window more than 800 px high** it is large, in the middle, with the words inside the ring and Skip rest below it.
- With a range, both ends are written out ("min 1:30", "max 2:00"), the one being counted to in bold, with a line in the ring at the minimum. It counts down to the minimum, then shows "You can go" and counts down to the maximum. A single rest value ends there ("rest 1:30").
- It ends with **Rest done**, which stays until it is closed or a Set is logged. The button then says Close, and in the row the ring holds a check mark. A screen reader hears "Rest done", also on another screen, and not the seconds. While the Timer signals switch is off it ends quietly.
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
- A Session still has no status. The summary lists what was logged, with the RPE, offers a note, and its main button only goes Home. Below the title it names the Plan and the week, as History does.
- **Right after finishing** it also has, below what was logged, **Next time**: a row for each Exercise that has a [Progress hint](#the-progress-hint) for the next Session, such as "Tuck → Advanced tuck", "10 kg → 12.5 kg", "no weight → 2.5 kg" or "Time to make it harder", and "You choose it when you do this again." The same Exercise with two ranges, steps or weights gets a row for each. It is not there without a hint or after a Session of a Deload week.
- After a skill Session with something logged, right after finishing, **"Go on with Hypertrophy 1"** stands above the buttons and starts that Session in one tap. Only when a hypertrophy Routine of the Plan is up next today, so not for an Archived Plan.
- After the last Session of a Cycle the [advice](#after-a-cycle) stands at the top.
- Below 1024 px "Go on with", "Edit session" and "Done" stay in view above the tab bar, however long the summary is, and what gets the focus is scrolled clear of them.
- A Session without a logged Set and without a note, also none on an Exercise, is discarded when the user leaves it, and never shows up in History. An RPE alone does not keep it.
- Deleting a Session can be undone from a short message, instead of asking for confirmation first.

## History

A list of Sessions, newest first, each a card of its own: Routine icon, name and date. A Session of a Plan also has the Plan and week, such as "Front lever hypertrophy · Week 2" or "… · Deload week", and the name of the Plan alone without a running Cycle. Opening one shows the same summary, where every Exercise can still be edited. The start date and time can be changed there too.

- Each Exercise in the summary opens it on the logging screen, whose back button returns to the summary. Exercises with nothing logged are listed apart, so that they can be filled in too. A button opens the logging screen too, so that an Exercise can be added, also to a Session without any.
- The summary has a button to delete the Session. History then says so, with a way to undo it, and focus moves to that button.

## Progress

- A list of Exercises, each a card of its own, with the latest result and a small trend line.
- **Every Exercise gets the same chart**, flexibility included: the domain model does not mark an Exercise as flexibility, so the app cannot treat it differently.
- The chart shows the best Set per Session over the whole history, in reps or seconds. When Added weight was used, a second chart shows the weight.
- With a Progression ladder, the line breaks at each change of step, because values on different steps cannot be compared. Each stretch is named, and the small trend line in the list breaks too. A Session that did the Exercise on two steps gives one point, on the harder one. Its Added weight is the heaviest used on that step.
- The best result shown is the best Set on the current Progression step. It does not take Added weight into account.
- **Deload weeks** are open dots apart from the line, which passes them by, as do the names of the steps. The tooltip and the table say "Deload week". The latest result in the list, its trend line and the current step skip them, unless there is nothing else. "Best" counts them.
- **More than one range**: buttons such as "All", "8–12 reps" and "10 s" between "Best" and the chart, "All" first and chosen, then the ranges, the last trained first. The choice holds for the chart, the table, the chart of Added weight and "Best". A result without a range is only under "All".
- A button switches to a table with the same data.
- This is good enough for now and may change later. Known weak spot: an Exercise done with two different weights gives a zigzag line under "All", and also under one range when both use it.

## Editing

- **Order**: the Exercises of a Routine and the Progression steps are put in order by dragging a row (by touch: its handle), or with "Move up" and "Move down", which a tap on the handle opens (`docs/ui.md`, *Components*).
- **Routine**: name, icon, colour, and its Prescriptions in order. A Prescription is edited in a sheet, with minus and plus for both ends of each range. Added weight (kg, steps of 0.5) and rest (seconds, steps of 15) can also be typed and may be left empty, as may the four-digit tempo.
- **Exercise**: name, Measure type as two large choices (Reps or Seconds, only while it has not been logged), and an optional Progression ladder. A step that a Routine or Session holds can be renamed and moved, but not removed.
- **Uses added weight** is a switch in the sheet of a Prescription, above the Added weight field, on for a new Exercise. It belongs to the Exercise: it holds in every Routine and is stored at once, not with the Routine. Off hides the field, and the button on the logging screen (*Logging a Session*). The planned Added weight stays, unused, in the Routine and shows again when the switch goes on; what was typed and cannot be stored counts as not typed. History, the summary and the Progress charts do not look at the switch.

- **Swap**, beside "Remove from routine" in the sheet of a Prescription, opens the list of Exercises, without the one being swapped and without archive or delete buttons. The new one takes the same place and keeps the Sets, also per week, the rest, the tempo and the choice for the Progress hint. Added weight and step start empty. Reps or hold time, and the category of a Built-in plan, stay only with the same Measure type. Only this Routine changes. "Swap" is unavailable while something in the sheet cannot be stored.
- **Progress hint**: one folded row below the reps or seconds with the current choice beside it. It opens to "Near the top", "Every set at the top" and "Off", each with a line that follows the range, such as "Go up after one set of 12 and the others at least 10, twice in a row." While the switch in Settings is off, the row says "Off in Settings".
- **"Go up or down by (kg)"**, below Added weight, only while the Exercise uses it. It is 2.5 at first, must be above 0, belongs to the Exercise and is stored at once.

### A Routine of a Plan

It is edited as any other. Besides:

- The editor names the Plan, with "Shown with the sets of week 2", which is week 1 without a running Cycle.
- In place of Sets, a Prescription has **"Sets per week"**: the weeks side by side, each with plus and minus, the current one outlined and the Deload week with a feather instead of its number. Plus and minus change that week only. It is part of the draft, as the rest of the editor.
- An added Exercise has 3 Sets in every week and 1 in the Deload week.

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

A Routine of a Plan is shared as any other, and its card adds "Only the sets of week 1 go along, not those of the other weeks."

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
- A **Routine of a Plan** is archived or deleted as any other, and the Plan goes on with the ones left.

A **Plan** is archived as one item, with "Archive plan" on its page. Home says so, with Undo.

- The Plan and its Routines go to the Archived group on Home as one item, "Plan with 4 routines", and a running Cycle stops. A Routine that was Archived by itself is not listed while its Plan is. The address of an Archived Plan leads to Home, as that of one that is not there does. A Plan without a Routine left is not in the group either.
- Bringing it back gives the Routines and changes without a running Cycle. Undo right after archiving also brings the Cycle back.
- An Archived Plan can be **deleted** from that group: the Plan, its Routines and its Cycles go, with a message with Undo and no question first. It is the one exception to the rule that a used Routine is not deleted. Exercises and Sessions stay, and the Sessions keep the name of the Plan. The focus moves to Undo.

## Settings

Shows short status lines for storage and offline use, and offers installing, and saving and opening a backup (`docs/export-format.md`). An **Appearance** block chooses the Palette and the mode (`docs/colours.md`). A switch **Timer signals** follows Appearance, with "A sound when a rest or hold is over. Also vibrates in some browsers." It is off at first and kept on this device only, like the Palette: it is not in the database or the Export file. Turning it on gives the "finished" signal once, a bell with a vibration where the browser can do it, so that the athlete knows what to expect and can set the volume. Below it a switch **Progress hints**, on at first, with "Says when it is time to go up, or to go a bit easier. You always choose yourself." It is kept on this device too. **About this app** opens from here: what the app is, that data stays on this device, and the version. See `docs/first-run-install-update.md`. The Settings screen itself ends with "TrueBeta" and the version number.

From 1024 px it is two columns: storage, backup, installing and offline status, then Appearance, Timer signals and Progress hints, on the left, and the text of About this app with "TrueBeta" and the version below it on the right, in 20rem. It has no link to About and no back button. About this app keeps its own URL.

## Colours

Each Routine has one Routine colour that follows it through the app. The Palettes and the rules are in `docs/colours.md`.
