# Export file format

How the app exports and imports its data. Decided in [Export/import file format and versioning](https://github.com/Noodleyy/truebeta-archive/issues/14) and ADR 0006.

## Contents

- One plain, readable, unencrypted JSON file that always holds **everything** but the pictures: Exercises, Routines, Sessions, Plans, Cycles, Pancake measurements and photos, including Archived records and tombstones. There is no partial export.
- App settings and device-only state (such as the last export date) are not in the file.
- The bytes of the photos are not in the JSON file (ADR 0010). The data layer already takes them beside it, and the backup becomes a zip that holds this same file and the pictures ([#221](https://github.com/Noodleyy/truebeta/issues/221)). Until then the app saves the `.json` only. Videos are not kept at all.

The shape, with illustrative field names inside the records:

```json
{
  "format": "truebeta-export",
  "formatVersion": 5,
  "exportedAt": 1798054200000,
  "appVersion": "0.1.0",
  "exercises": [],
  "routines": [],
  "sessions": [],
  "plans": [],
  "cycles": [],
  "measurements": [],
  "photos": []
}
```

- The exact fields of each version are in its schema, `src/data/exportFormat.ts`. The sample files are `src/test/fixtures/export-v1.json`, `export-v2.json`, `export-v3.json`, `export-v4.json` and `export-v5.json`.
- Version 2 added the optional RPE of a Session exercise, a whole number from 1 to 10. A version 1 file has none; a value outside 1 to 10 is refused.
- Version 3 added the optional `noAddedWeight` of an Exercise: `true` says that it does not use Added weight, and left out means that it does. A version 2 file is upgraded without a change.
- Version 4 added Plans and Cycles, as two more lists, and these optional fields. A version 3 file has none of them, and is upgraded with two empty lists.
  - Of a Session: `planId`, `cycleId`, `week`, `deload` (whether that was the Deload week) and `weekChoiceId`. A Session started without a running Cycle has only `planId`.
  - Of a Routine's Prescription: `laterSets`, the Sets of weeks 2 and later (`sets` is week 1), where `null` is a week that is left out; `category`, the one of the Built-in plan it was chosen for; `progressHint`, `nearTop`, `everySet` or `off`; `stepChosenAt` and `addedWeightChosenAt`. A Session's copy of a Prescription has none of them, and a file that says otherwise is refused.
  - Of an Exercise: `weightIncrement`, the kg to go up or down by, above 0.
- Version 5 added the pancake, as two more lists and these optional fields. A version 4 file has none of them, and is upgraded with two empty lists.
  - Of a Routine: `pancake`, the mark of a Pancake routine, with `rhythm` (3 to 7 days, or `null` for none) and optionally `putAway`, the suggestion the athlete put away: its `level` (1 to 4) and `measuredAt`.
  - Of a Prescription, also in a Session's copy: `tensing`, the seconds of `tense` and `relax`, whole numbers from 1 to 60, never beside a `tempo`.
  - Of a Routine's Prescription: `deeperFirst` as a fourth choice of `progressHint`.
  - Of a Session exercise: `depth`, `deeper`, `asDeep` or `lessDeep`.
  - Of an Exercise: `stretch`, which stretch of the app it is.
- A **measurement** has `measuredAt`, `touchPoints` (`forehead`, `nose`, `chin`, `chest`, `belly`), `note` and optionally `angle` (whole degrees), `points`, `feet` (`left` or `right`) and `photoId`. It needs an angle or a Touch point. `points` has `hip`, `shoulder` and maybe two `floor` points, each an `x` and a `y` as a part of the photo's width, and `photoHeight` in the same unit.
- A **photo** has `width` and `height` in pixels. A deleted one is a tombstone, and never has its picture.
- Left out means the default: Sets of later weeks as in week 1, with 1 in the Deload week; the Progress hint near the top; 2.5 kg.
- A **Plan** has `builtIn` (the Built-in plan it came from), `name`, `weeks` (the last one is the Deload week), `routines` in order, each with its `routineId` and `kind` (`skill` or `hypertrophy`), `restRules` and optionally `archived`. A rest rule says that after training a Routine of the kind `after`, one of the kind `before` is ready once `fullDays` full days have passed.
- A **Cycle** has `planId`, `choice` (the latest choice of a week: its own `id`, `week` and `at`), and optionally `wentOnAt` (when "go on with this week" was answered), `ended` (`stopped` or `finished`), `stoppedAt` (when it was stopped) and `adviceAnswered`. It started at its `createdAt`.
- `format` is a fixed marker. From the first release on it never changes, even if the app is renamed.
- There are seven kinds of record, each stored whole: an Exercise with its Progression ladder, a Routine with its icon, Routine colour and Prescriptions, a Session with its Prescriptions, Session exercises and Sets, a Plan, a Cycle, a Pancake measurement and a photo.
- Every record has `id`, `createdAt`, `updatedAt` and `deletedAt` (ADR 0003). They are required in the file too.
- All times, including a Session's start, are UTC instants in epoch milliseconds. The UI converts them to the device's time zone, so a Session viewed in another time zone may show another hour or day.
- Each Set states whether it records reps or seconds, so a later change to an Exercise's Measure type cannot change what old Sets mean.
- Lists may be empty: a file with only Exercises and Routines is valid. There is no separate, simpler format for hand-written files.

## Versioning

- `formatVersion` is an integer, separate from the app version and the Dexie schema version.
- **Every** change to the format raises it, including a new optional field.
- An older file is upgraded one version at a time (1 → 2 → 3 → 4 → 5) before it is imported. Support for old versions is never dropped.
- A file newer than the app is refused, with a message to update the app first.
- One sample file per version is kept as a test fixture, and each must keep importing.

## Validation

- Valibot validates the file. Zod was rejected because its default `new Function` probe is reported as a CSP violation, which fails our Playwright tests (see `docs/deployment.md`).
- Schemas are strict: an unknown field is an error, never silently dropped.
- An Exercise that a live Routine or Session refers to must be in the file, though it may be a tombstone (see below).
- So must the Routines of a Plan, the Plan of a Cycle and the photo of a measurement, deleted records too: a tombstone counts as in the file. A photo without its picture is no error.
- All or nothing: the whole file is checked before anything is written, and the import is written in one transaction. On an error nothing changes, and the message names the record at fault.

## Import

The user picks a file and sees a preview: the export date and how many records are new, updated, deleted and unchanged. Nothing is written until they confirm.

The counts are of the records in the file, by what happens on the device:

- **new**: not on the device yet, and shown afterwards;
- **updated**: on the device, and the file's version takes its place (or a deleted Exercise comes back, see below);
- **deleted**: shown on the device now, and deleted afterwards;
- **unchanged**: everything else, also a deletion of a record that the device does not show.

A Plan and its Cycles count as one: a new Plan with 4 Routines is 5 new, besides new Exercises, and a Plan of which only a Cycle changed is 1 updated.

A record that is in the file twice is an error.

### Merge (default)

- Records are matched by `id`. The one with the newest `updatedAt` wins **as a whole**; on a tie the local record stays.
- Tombstones take part like any other record, so a deletion wins from an older edit.
- Plans and Cycles are records like the others. Because the week of a Cycle is worked out from the Sessions (ADR 0009), that gives:

| What happened on two devices | After the Merge |
| --- | --- |
| The phone is in week 3. Later the tablet, still in week 2, changes the Sets of week 5 | Week 3, with the changed Sets |
| Each did other Routines of week 2 | They count together, so the week can be done |
| The phone stops the Cycle or chooses week 1. Later the tablet trains in week 2 without knowing | The choice holds. The Session stays in History and does not count for the week |
| Each started a new Cycle of the same Plan | The one started last goes on. The other counts as stopped: not finished, no advice |
| The Plan was deleted, and one of its Routines was changed later | The Plan is gone, and that Routine stays as an ordinary one with the Sets of week 1. With only Sessions logged later, only those stay |
| Both added the same Built-in plan | Two Plans; the athlete archives one |
| A step was chosen on the phone. Later the tablet trained on the old step | The old step: the training was after the choice |
- Import writes timestamps as they are in the file and does not stamp new ones, so the data layer's automatic stamping must be bypassed.

**Photos** (ADR 0010):

- A measurement follows the ordinary rule. **A deleted photo stays deleted**, whichever version of the measurement wins.
- A photo that is only missing from the file is left alone on the device. A new measurement comes in without it, and a later backup that has the picture fills it in, also when nothing else changed.
- A photo that belongs to no measurement afterwards is removed, with a tombstone.

| What happened on two devices | After the Merge |
| --- | --- |
| The photo was deleted on the phone. Later the note was changed on the tablet | The new note, and no photo on either |
| The phone replaced the photo. Later the tablet changed the same measurement | The measurement of the tablet, without a photo |
| The file has no photos, and the device has them | The photos stay |
| Both made a Pancake routine | Two Routines: the one made last is on the Pancake page (one that is not Archived first), the other is an ordinary one |

- **Exception**: if a live Routine or Session refers to an Exercise that is deleted after the merge, the Exercise comes back as Archived. It gets a new `updatedAt`, otherwise the deletion would win again at the next import.

### Replace

- A separate choice with a clear warning. It is the way to go back to a backup, for example to recover a record deleted by mistake, which a Merge would keep deleted.
- All local records are really removed, without tombstones, and the file's records take their place. This is the one exception to the soft-delete rule of ADR 0003.
- The rule that brings back a deleted but used Exercise applies here too.
- A photo on the device stays when its measurement is in the file and still has that same photo there, also when the file has no pictures. The others are removed.
- It can bring back a deleted photo from an older backup.
- The app first offers to export the current data. The user may skip this: a web app cannot check that a download was really saved.
- Merging another file afterwards can bring back newer edits and deletions from that file.

## Saving and opening

- Export is a normal file download; import uses the normal file picker.
- File name: `truebeta-YYYY-MM-DD-HHmm.json`, in local date and time.
- No Web Share: Firefox for Android cannot share files, and Chromium does not allow `.json`. The user can share the file from their downloads.
- The export button says that the file is not encrypted.

## Export reminder

- The device remembers when the last export was made, and shows it by the export button.
- If that is more than 30 days ago and something has changed since, the app shows a dismissible notice on Home. When the browser refused persistent storage, the notice comes sooner. The exact rules: see `docs/first-run-install-update.md`. There are no push notifications.
