# Share links

The format of a Share link, and its versions. Why it is as it is: ADR 0008. It is made and read in `src/data/shareLink.ts`; screens get a finished link, a Shared Routine or a reason, and never see the format.

## The link

The app's own origin, the route `/shared`, and after `#` the code, so that the host never sees the data. A link of more than 4,096 characters, address included, is not offered: WhatsApp passes on no more.

The code is the version and `-`, the data, and a closing `z`. Every new link is of version 2, so it starts with `2-`:

- The version stands in front, not compressed. Every version starts with its number and `-`, so that an app recognises a later one whatever stands behind that.
- The data is JSON in UTF-8, compressed with `deflate` by the browser. `deflate` has a check built in, so a changed or cut-off link is noticed. It is written as base64url without padding, with `.` for `_`.
- The code never holds `_`, `~` or `*`, which chat apps can take for formatting, and the closing `z` keeps it from ending in punctuation, which they leave out of a link.

## The data

```
[expires, name, icon, colour,
  [[name, measureType, noAddedWeight, [stepName, …]], …],
  [[exerciseIndex, sets, amount, addedWeight, rest, tempo, fromStepIndex, toStepIndex], …]]
```

- `expires`: the first moment at which the link no longer works, in epoch seconds: the end of the day that the sender chose, in the sender's time zone.
- `measureType`: 0 for reps, 1 for seconds. `noAddedWeight`: 0 or 1.
- A range is `[min, max]`. `0` stands for a range or tempo that is left out, and `-1` for no step.
- `tempo`: four digits as text. From version 2, where a Prescription has tensing and relaxing, the pair `[tense, relax]` stands there in its place: whole seconds from 1 to 60.

Version 1 is the same data without the pair.

## Finding a link in a text

What is pasted is searched for the path `/shared` and the code after its `#`, not for a host, and the address is never visited. A code starts with a version number and `-`, so another site's `/shared#` is not a link. The first link counts. The code ends at the first character that no code holds, without the punctuation at its end. Whether it can be read is up to the page.

## What goes along

A one-off copy of everything the athlete sees in the Routine: name, icon and Routine colour; every Prescription in order; every Exercise in it with its name, Measure type, "Uses added weight" and whole Progression ladder. Archived ones travel as ordinary ones.

The seconds of tensing and relaxing go along. Which stretch of the app an Exercise is stays behind, so the link's page and a new Exercise say "tense". An Exercise that the receiver already has keeps its own word.

What stays behind: Sessions, results and notes; a planned Added weight that is hidden because its Exercise does not use it; the Archived mark; ids and timestamps; of the pancake the mark of the Routine with its Rhythm and put-away suggestion, the part a Prescription fills, "Deeper first", which stretch an Exercise is, and every measurement and photo. Of a Routine of a Plan it goes along as an ordinary one with the Sets of week 1, also during a later week: the Sets of the other weeks, the Plan, the category, the choice for the Progress hint, when a step or Added weight was chosen and the Exercise's amount of weight to go up or down by stay behind. A Prescription whose Exercise is gone does not go along, nor a planned step that is no longer on the ladder; if one end of a range of steps is left, that one is the step.

## Reading

The number in front is checked first: a later version is not read at all.

Strict, with the bounds of the Export file for the values. Anything unknown, missing or out of bounds, an index that points nowhere, a range that ends below its start, or a Routine without Exercises makes the link "not complete". Nothing half-read is shown.

The order is: a newer version, then damaged, then expired. The expiry is checked last, by the receiver's clock. An expired link shows nothing of its contents.

## A link from a newer version

The page says that it is looking for an update, asks the browser for one and lets it take over as Home does (`docs/first-run-install-update.md`, *Updates*). After the reload the app reads the link again.

It gives up, and says that the link needs a newer TrueBeta:

- at once without a service worker or Web Locks, offline, or when there is no update;
- after 15 seconds, when the update has not taken over by then, such as while another tab is busy;
- at once in a tab that already reloaded for this link, which `sessionStorage` remembers. Without web storage it does not look at all.

## Adding

What adding does is worked out and carried out in `src/data/addShared.ts`: the page says beforehand what the same function works out again at the moment of adding.

- The Routine, and every Prescription, new Exercise and new step, get new ids. A link never overwrites anything, not even the Routine it came from. The same link added on two devices of one athlete therefore gives the Routine twice after a Merge.
- An Exercise matches one of the receiver's on name, with capitals and outer spaces ignored, and on Measure type. A deleted one counts as absent. When two match: first one that is not Archived, then the one trained last (the latest Session with a logged Set of it), then the oldest.
- A match is used as it is: its name, ladder and "Uses added weight" stay. An Archived one comes back.
- Steps of a ladder match by name, compared in the same way. Only a planned step that is missing is added: right after the nearest easier step of the sender's ladder that the receiver has, otherwise right before the nearest harder one, otherwise at the end. A match without a ladder gets the whole ladder.
- Without a match the Exercise is new, with the sender's name, Measure type, whole Progression ladder and "Uses added weight".
- The planned Added weight is stored, also when the receiver's Exercise has it off. It stays hidden then.
- A record that does not change keeps its `updatedAt`.
- A Routine name is taken when a Routine that is not deleted, Archived ones included, has it, with capitals and outer spaces ignored. The new one then gets the first free number: "(2)", "(3)".
- All of it is stored in one transaction, or nothing.

## Versions

Every version has one fixed sample link in `src/test/fixtures/`, which the tests open. A change to the format is a new version. The app reads an older version for at least 30 days after a newer one was released; then that code may go, with its sample link. Until v0.6.0 is released, anything may still change.
