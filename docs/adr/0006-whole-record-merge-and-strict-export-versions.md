# Whole-record merge and strict export versions

The export file is one plain JSON file with every record, tombstones included, and an integer `formatVersion` of its own. Importing merges by `id`: the record with the newest `updatedAt` wins as a whole, where a record is a complete Exercise, Routine, Session, Plan or Cycle (the last two since `formatVersion` 4, ADR 0009). Every format change raises `formatVersion`, even a new optional field, and an app refuses unknown fields and newer versions, because an older app would otherwise drop data without telling anyone. Exported files live outside our control, so every version ever released must stay importable. The details are in `docs/export-format.md`.

Since `formatVersion` 5 a Pancake measurement and a photo are records too. The pictures are not in the JSON file; a backup can hold them beside it, and one picture that is missing or damaged does not stop the rest from being opened, which is the one exception to all or nothing. A Merge takes a picture from whichever side has it, and a deleted photo stays deleted (ADR 0010).

## Considered Options

- **Merging inside a Session** (per Set or Session exercise): keeps both edits when two devices change the same Session, but can produce a Session that never took place. Rejected: the older edit is lost instead.
- **Replace only**: simplest, but loses whatever was logged on the other device. Rejected as the only mode; it is kept as a separate choice, because a Merge cannot undo a deletion.
- **Raising the version only for breaking changes and ignoring unknown fields**: fewer version steps, but silent data loss in older apps. Rejected.
- **Encrypting the file**: a lost password means a lost backup. Not in v0.1; wanted later.

## Consequences

- Replace really removes local records, without tombstones: the one exception to the soft deletes of ADR 0003.
- A deleted Exercise that a live Routine or Session still refers to comes back as Archived, with a new `updatedAt`. This is the only time an import changes a timestamp.
- "Newest" relies on the clocks of the devices being about right.
