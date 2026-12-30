# A Share link holds the data itself

A Routine is given to someone else as a link that holds the whole Shared Routine after `#`, so there is still no server, and our host never sees what is shared. The link has a format of its own, with its own version number, apart from the Export file (ADR 0006). The day it expires is in the link and is guarded by the app only: it is an agreement, not security. A Routine that is received gets new ids, so a link can never overwrite anything. The details are in `docs/share-link.md`.

## Considered Options

- **A server with short codes**: short links, and links that can be taken back. Rejected: it needs a server that holds athletes' data.
- **One format for links and the Export file**: less code. Rejected: a link must be small and only has to open for a while, a backup has to keep everything and stay readable for good.
- **Ids that travel**: an update of a Routine could be recognised. Rejected: a link could then overwrite the receiver's records, also the sender's own.

## Consequences

- Whoever has a link can read it, also after its last day, and it cannot be taken back.
- The expiry goes by the receiver's clock.
- A Routine that is too large does not fit in a link that chat apps pass on.
