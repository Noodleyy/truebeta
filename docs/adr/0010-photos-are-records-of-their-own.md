# Photos are records of their own, stored as bytes and really deleted

The photo of a Pancake measurement is a record in a table of its own, with everything ADR 0003 asks of a record, and its JPEG as an `ArrayBuffer`. A photo never changes: another picture is a new record. Deleting one leaves its tombstone at once and removes the bytes as soon as Undo is no longer possible, or at the next start. Only the tombstone takes part in a Merge, so that a deleted photo stays deleted on every device.

Photos are the first data that the athlete cannot type in again, and a picture of their own body is something they must be able to remove for real.

## Considered Options

- **The picture inside the measurement**: every list and chart would load every photo, and a change of a note would carry the picture along in a Merge. Rejected.
- **A Blob**: Safari has open bugs that damage stored Blobs without an error. Rejected.
- **A soft delete like any record**: the athlete would think the picture is gone while the device and every backup still hold it. Rejected.

## Consequences

- Lists and hooks of measurements never read the table of photos. What needs only the dates or the tombstones of photos goes by their indexes.
- A photo record without bytes is normal: a deleted one, or one from a backup without pictures. A later backup that has the picture fills it in.
- The JSON export file holds every photo record without its bytes; the pictures travel beside it (`docs/export-format.md`).
- The bytes are written by putting the whole record: Dexie's `update` copies a record first, and that copy does not keep an `ArrayBuffer` from every realm.
