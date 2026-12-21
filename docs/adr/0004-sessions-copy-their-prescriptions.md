# Sessions copy their Prescriptions

When a Session is started from a Routine, it stores its own copy of the Prescriptions it began with, instead of pointing to the Routine's current Prescriptions. Routines are edited by hand from week to week (there is no cycle model in v0.1), so a reference would silently rewrite history. Each Session holds what was planned at that moment, so it stands alone in the export file and in a later merge between devices. Do not "normalise" this into a reference to the Routine: old Sessions would change meaning whenever a Routine is edited, archived or deleted.

## Consequences

- The data is duplicated on purpose: the same Prescription appears in the Routine and in every Session started from it. The amount is small.
- A Session may keep the id of the Routine it was started from, for display and filtering only. Nothing is read through that id, and it may point to an Archived or deleted Routine.
- Session exercises point to their Exercise by id. Exercises that are used are therefore archived, never deleted, so these references always resolve.
