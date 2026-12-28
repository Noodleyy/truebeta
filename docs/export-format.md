# Export file format

How the app exports and imports its data. Decided in [Export/import file format and versioning](https://github.com/Noodleyy/truebeta-archive/issues/14) and ADR 0006.

## Contents

- One plain, readable, unencrypted JSON file that always holds **everything**: Exercises, Routines and Sessions, including Archived records and tombstones. There is no partial export.
- App settings and device-only state (such as the last export date) are not in the file.
- Photos and videos are not in the file. If they ever are, the export can become a zip that contains this same JSON file. Nothing is built for that now.

The shape, with illustrative field names inside the records:

```json
{
  "format": "truebeta-export",
  "formatVersion": 3,
  "exportedAt": 1798054200000,
  "appVersion": "0.1.0",
  "exercises": [],
  "routines": [],
  "sessions": []
}
```

- The exact fields of each version are in its schema, `src/data/exportFormat.ts`. The sample files are `src/test/fixtures/export-v1.json`, `export-v2.json` and `export-v3.json`.
- Version 2 added the optional RPE of a Session exercise, a whole number from 1 to 10. A version 1 file has none; a value outside 1 to 10 is refused.
- Version 3 added the optional `noAddedWeight` of an Exercise: `true` says that it does not use Added weight, and left out means that it does. A version 2 file is upgraded without a change.
- `format` is a fixed marker. From the first release on it never changes, even if the app is renamed.
- There are three kinds of record, each stored whole: an Exercise with its Progression ladder, a Routine with its icon, Routine colour and Prescriptions, and a Session with its Prescriptions, Session exercises and Sets.
- Every record has `id`, `createdAt`, `updatedAt` and `deletedAt` (ADR 0003). They are required in the file too.
- All times, including a Session's start, are UTC instants in epoch milliseconds. The UI converts them to the device's time zone, so a Session viewed in another time zone may show another hour or day.
- Each Set states whether it records reps or seconds, so a later change to an Exercise's Measure type cannot change what old Sets mean.
- Lists may be empty: a file with only Exercises and Routines is valid. There is no separate, simpler format for hand-written files.

## Versioning

- `formatVersion` is an integer, separate from the app version and the Dexie schema version.
- **Every** change to the format raises it, including a new optional field.
- An older file is upgraded one version at a time (1 → 2 → 3) before it is imported. Support for old versions is never dropped.
- A file newer than the app is refused, with a message to update the app first.
- One sample file per version is kept as a test fixture, and each must keep importing.

## Validation

- Valibot validates the file. Zod was rejected because its default `new Function` probe is reported as a CSP violation, which fails our Playwright tests (see `docs/deployment.md`).
- Schemas are strict: an unknown field is an error, never silently dropped.
- An Exercise that a live Routine or Session refers to must be in the file, though it may be a tombstone (see below).
- All or nothing: the whole file is checked before anything is written, and the import is written in one transaction. On an error nothing changes, and the message names the record at fault.

## Import

The user picks a file and sees a preview: the export date and how many records are new, updated, deleted and unchanged. Nothing is written until they confirm.

The counts are of the records in the file, by what happens on the device:

- **new**: not on the device yet, and shown afterwards;
- **updated**: on the device, and the file's version takes its place (or a deleted Exercise comes back, see below);
- **deleted**: shown on the device now, and deleted afterwards;
- **unchanged**: everything else, also a deletion of a record that the device does not show.

A record that is in the file twice is an error.

### Merge (default)

- Records are matched by `id`. The one with the newest `updatedAt` wins **as a whole**; on a tie the local record stays.
- Tombstones take part like any other record, so a deletion wins from an older edit.
- Import writes timestamps as they are in the file and does not stamp new ones, so the data layer's automatic stamping must be bypassed.
- **Exception**: if a live Routine or Session refers to an Exercise that is deleted after the merge, the Exercise comes back as Archived. It gets a new `updatedAt`, otherwise the deletion would win again at the next import.

### Replace

- A separate choice with a clear warning. It is the way to go back to a backup, for example to recover a record deleted by mistake, which a Merge would keep deleted.
- All local records are really removed, without tombstones, and the file's records take their place. This is the one exception to the soft-delete rule of ADR 0003.
- The rule that brings back a deleted but used Exercise applies here too.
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
