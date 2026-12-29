# How small all data can get, so that a link can carry it

Research for [ticket 101](https://github.com/Noodleyy/truebeta/issues/101), 29 December 2026. It gives facts and recommendations; the choice is the user's.

**[measured]**: run on generated data with the scripts in `docs/research/101/` (kept as text, because they are not project code: remove `.txt` to run them). **[documented]**: a source says so. **[inferred]**: follows from the rest. Nothing was tried on a phone.

## Short answer

- **The technique is compression, with a format made for our own records.** Hashing and encryption do not make data smaller in a way that can be undone.
- **A year of training fits in about 8,500 to 13,600 characters**, against 69,000 with ordinary compression of the Export file. Five years: 35,000 to 58,000. That is a text to copy and paste, not one QR code.
- **Ids are the main cost, not training data.** Two thirds of a tightly packed year is random ids inside records.
- **Sending only what is new is what makes sync small.** A week is about 700 characters and a month about 1,400, so both fit in one link, and probably in one QR code.

## Hashing, encryption, compression

| | What it does | Smaller? | Can the data come back? |
| --- | --- | --- | --- |
| **Hash** (SHA-256) | Makes a fixed-length fingerprint | Yes, always 32 bytes | **No.** Finding the input from the digest is meant to be infeasible [documented: [NIST](https://csrc.nist.gov/projects/hash-functions)] |
| **Encryption** (AES-GCM) | Makes data unreadable without a key | No, about 28 bytes larger (nonce and tag) [inferred] | Yes, with the key |
| **Compression** | Leaves out what is predictable | Yes, down to the real information in the data | Yes |

- No method can turn any database into, say, 50 characters: there are far more possible databases than texts of 50 characters, so two databases would get the same link. [inferred]
- A short link that "holds" a lot, as in Excalidraw, is a **place on a server** plus a key: the app uploads the encrypted data, and the part after `#` holds the id and the key. [documented: [Excalidraw](https://plus.excalidraw.com/blog/end-to-end-encryption)] The host cannot read it, but it has to exist. That goes against "no server" on the map and `connect-src 'self'` in ADR 0005.
- A hash can still help as a checksum, to notice a damaged link.

## Measured: all data

Mean of 5 generated data sets: 20 Exercises, 4 Routines, 3 Sessions a week. "Characters" is base64url, without the address of about 25 characters.

| | No Sessions | A month (13) | A year (156) | Five years (780) |
| --- | --- | --- | --- | --- |
| JSON, bytes | 12,039 | 63,165 | 629,783 | 3,101,974 |
| `deflate-raw`, bytes | 3,030 | 7,549 | 51,760 | 244,306 |
| Zstandard 22, bytes | 2,847 | 6,724 | 42,635 | 195,360 |
| Brotli 11, bytes | 2,738 | 6,446 | 40,955 | 189,233 |
| A: own encoder, every id kept | 1,734 | 3,869 | 25,008 | 115,384 |
| **B: simple compact format + `deflate-raw`** | 899 | 1,873 | **10,162** | 43,582 |
| **C: own encoder, small ids** | 734 | 1,403 | **6,374** | 26,281 |
| **B, characters** | 1,199 | 2,498 | **13,550** | 58,110 |
| **C, characters** | 979 | 1,871 | **8,499** | 35,042 |

LZMA gave 41,457 bytes for one of the years. So a better general compressor wins about a fifth; a format that knows our records wins a factor of 5 to 8.

- **B** writes records as arrays without field names, refers to an Exercise by its place in the list, stores only how a Session differs from its Routine, and lets the browser's `CompressionStream` do the rest. Its size was measured, but no reader was written.
- **C** also predicts every number from the last one and writes it with an arithmetic coder. It took about 250 lines, and every result was unpacked again and compared with the input. Packing and unpacking a year took 70 ms on a PC.
- C's coder and its predictions would have to stay exactly the same for ever, or old links break. B is easier to read, test and version.

Where the 25,008 bytes of A go, in one year: ids inside records 16.9 kB, record ids 2.7 kB, notes 2.0 kB, Sets 1.3 kB, times 1.1 kB, the rest 1.2 kB.

## Measured: only what changed

The last Sessions of a year, for a receiver that already has the Exercises and Routines.

| | `deflate-raw` of the JSON, characters | C, characters |
| --- | --- | --- |
| 1 Session | 1,448 | 262 |
| A week (3) | 3,698 | 678 |
| A month (13) | 8,412 | 1,375 |
| A quarter (39) | 19,226 | 2,703 |

- Whole-record Merge (ADR 0006) already works for a part of the records: opening the same link twice changes nothing. [inferred]
- Without a server the sender does not know what the receiver has. Two simple ways out: send everything since the last time the athlete sent, or let them choose a period. An overlap costs only length. A gap is the risk: a missed link has to be sent again.
- A Session can refer to an Exercise that the receiver lacks. The link must then carry it, or the import must refuse with a clear message.
- It stays an action of the athlete, one link per direction. It is not sync in the background.

## Measured: one Routine, the proof of concept

A Routine with its 8 Exercises: 1,667 characters as compressed Export data, 868 with C and every id, **398 to 503 with C and only the record ids**. So a Routine can keep the ids of its records and still fit easily in a QR code; ticket 87 measured that ids made it large, but most of those were ids inside records.

## Where it fits

| Way | Limit | A Routine | A week or month | A year |
| --- | --- | --- | --- | --- |
| One QR code, comfortable | about 850 bytes, untested (ticket 87) | Yes | Week yes, month doubtful | No |
| One QR code, maximum | 2,953 bytes | Yes | Yes on paper | No |
| Telegram message | 4,096 characters | Yes | Yes | No |
| Link in Firefox | 1,048,576 characters (ticket 87) | Yes | Yes | Yes, five years too |
| Copy and paste on Android | Fails around 1 MB for everything at one time [documented: a [Firefox bug](https://bugzilla.mozilla.org/show_bug.cgi?id=2006921) with 1.5 MB] | Yes | Yes | Yes, five years too [inferred] |
| Series of QR codes (ticket 88) | None | Not needed | Yes | 12 codes of 850 bytes for B, against about 60 before |

Whether chat apps keep a link of 10,000 characters whole and tappable is unknown. For everything, count on copy and paste, a file or a QR series.

## What it asks of our records

These change stored data, which is free now (*Development stage* in `AGENTS.md`) and costs a migration once real data exists.

1. **Ids inside records become small numbers**, unique within their record: Progression steps, Prescriptions and Session exercises. This is the large win: about 17 kB of 25 kB. The scripts used the position in the list, which is wrong as soon as a list is reordered; a counter kept in the record is not, and costs little more.
2. **Record ids of 64 bits instead of a UUID** (122): 1.3 kB for a year. Still safe for one athlete's data. Optional.
3. **Times in whole seconds**: 0.5 kB for a year. Optional; Merge compares `updatedAt`, so two edits within a second would tie.

## Limits of these numbers

- The data is invented. **Notes are the least certain**: 6,400 characters a year from a list of 60 words. Real sentences compress worse, so many long notes could add several kB a year.
- No tombstones or Archived records, and few changes to Routines.
- B is an unverified sketch in one respect: nothing unpacked it.
- The search results behind the Excalidraw, NIST and Firefox bug links were read as summaries, not as full pages.

## Recommendation, not a decision

1. **Format B** for the proof of concept: compact arrays and `deflate-raw`, with a kind and a version number in front.
2. **Small ids inside records**, before real data is entered.
3. Shape the format as "a set of records", so a Routine, "since last time" and everything are the same thing with different contents.
4. Leave encryption out: it adds length and a key to pass on, and the link is as private as the chat it is in.
