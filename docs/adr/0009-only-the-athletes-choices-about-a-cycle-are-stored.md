# Only the athlete's choices about a Cycle are stored

A Plan and a Cycle hold what the athlete chose: the Plan itself, the week they last went to, "go on with this week", stopping or finishing, and answering the advice. Which week it is, which Routines are done and what is up next are worked out from the Sessions every time. So deleting or editing a Session, Undo and a Merge of two devices cannot leave them wrong. A Session holds its Plan, Cycle, week, whether that was the Deload week, and the id of the choice of a week it was started under: the only sure way to tell a Session of a week that was chosen anew from one that another device logged without knowing.

## Considered options

- **Storing the current week**: simple to read, but wrong after a Merge, a deletion or Undo, and every change to a Session would have to move it. Rejected.
- **Storing the Sets per week in the Plan**: the Routine editor would save two records, and a Routine that is shared, or left over without its Plan, would depend on the Plan. Rejected: the Sets are part of the Prescription.

## Consequences

- Working out the week reads the Sessions of the Cycle. The amount of data is small.
- A change to a rule also changes what old records mean.
