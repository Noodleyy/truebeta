# Brief for a prototype

You build something the user can choose from. The choice is theirs, so your work ends at the question.

Start every agent with `model: "sonnet"` (Sonnet 5.6), also those that a skill has you start.

1. **Read** the ticket with its comments, the spec, `docs/ui.md` and `docs/colours.md`, and use the `mattpocock-skills:prototype` skill. Where the ticket or this brief differs from that skill, they win.
2. **Build** one self-contained HTML file, `prototypes/<ticket>-<slug>/index.html`, that opens with a double-click: scripts, styles and fonts inside the file, no server. Rebuild the screens it needs with sample data. It must also work at phone width, because the user may copy it to a phone.
3. **Try it** in a browser at phone width, in light and dark, and go through every option.
4. **Push** it on `prototype/<ticket>-<slug>` off `origin/main`. Open no PR: it is never merged.
5. **Ask**: comment on the ticket with the branch, the path of the file, and a numbered list of the choices to make, each with your recommendation.
6. **Hand over**: replace the label `ready-for-agent` with `ready-for-human`.

**Report back** in at most 10 lines: the branch, the path of the file, and the choices.
