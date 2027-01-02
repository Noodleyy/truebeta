# Sessions copy their Prescriptions

When a Session is started from a Routine, it stores its own copy of the Prescriptions it began with, instead of pointing to the Routine's current Prescriptions. Routines are edited by hand from week to week (there is no cycle model in v0.1), so a reference would silently rewrite history. Each Session holds what was planned at that moment, so it stands alone in the export file and in a later merge between devices. Do not "normalise" this into a reference to the Routine: old Sessions would change meaning whenever a Routine is edited, archived or deleted.

## Consequences

- The data is duplicated on purpose: the same Prescription appears in the Routine and in every Session started from it. The amount is small.
- A Session may keep the id of the Routine it was started from, for display and filtering only. Nothing is read through that id, and it may point to an Archived or deleted Routine.
- Since v0.7 there is a cycle model (ADR 0009): a Prescription can have other Sets in each week of a Plan. The copy holds the Sets of the week the Session was started in, and not those of the other weeks, the category, the choice for the Progress hint, or when a step or Added weight was chosen. The Session stores its Plan, Cycle and week beside the copy, for working out the week, and nothing is read through them.
- Since v0.8 a Prescription can have the seconds of tensing and relaxing, and the copy holds them, because the Rep timer needs them. The mark of a Pancake routine is on the Routine, and the part and the choice for the hint (also Deeper first) stay out of the copy as before.
- Session exercises point to their Exercise by id. Exercises that are used are therefore archived, never deleted, so these references always resolve.
