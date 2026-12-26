# Colour scheme

The app's two Palettes, Sunset and Pastel, each in light and dark, and how a Routine gets its colour. Decided in [Colour scheme](https://github.com/Noodleyy/truebeta-archive/issues/25). The clickable prototype is `prototypes/25-colour-scheme/index.html` on the branch `prototype/25-colour-scheme` (`?variant=E9` is Sunset, `?variant=E10` is Pastel); it is throwaway code.

## Palette and mode

The athlete chooses both under *Appearance* in Settings:

- the **Palette**: Sunset (the default) or Pastel;
- the **mode**: System (the default, follows the phone), Light or Dark.

The choice shows at once. It is kept on this device only: it is not in the database or the Export file. A Routine keeps its Routine colour number in either Palette.

## Idea

In a bouldering gym, one route has one colour of holds. Here a **Routine has one colour**, and that colour follows it through the app. Everything around it stays quiet.

- **Home, History**: the Routine's icon sits on its Routine colour, and so does its play button. A trained day in the week row takes the colour of the Routine done that day.
- **Routine, Session and summary screens**: the main button uses the Routine colour.
- **While logging**, the Sets, the progress through the Exercises and the ring of the Rest timer use the [three timer colours](#the-three-colours-of-sets-progress-and-rest-timer) instead, in turn.
- **Everything else**, including the tabs, the progress charts and a Session without a Routine, uses `accent`.
- Shapes have a slightly irregular, hold-like outline (`border-radius` only): see *Hold shape* in `docs/ui.md`.
- Finishing a Session drops a few coloured climbing holds over the summary. Not shown with `prefers-reduced-motion`.

## A Routine's colour

- The Routine record stores its **Routine colour as a number, 1 to 6**, never a colour value or a colour name. The palette can then change without touching the data. It is part of the export file.
- The app picks the colour of a new Routine: the one **used least** among the Routines that are not Archived or deleted, and the lowest number on a tie. With more than six Routines the colours therefore repeat evenly, and the icon and name tell them apart.
- The user can change it next to the icon, but never has to.
- Existing Routines keep their colour when others are added, removed or reordered, so they stay recognisable.
- Each choice in the picker needs an accessible name, and the selected one shows a check mark.

## Rules

- Each Routine colour has three values: `fill` for surfaces, `on` for text and icons on that fill, and `line` for thin parts next to the background (rings, borders of filled shapes). A light fill does not reach 3:1 against the background by itself, so give a filled shape that carries state a `line` border.
- Colour never carries meaning alone: a logged Set also shows its value, a trained day a check mark, a Routine its icon and name.
- WCAG 2.2 AA: 4.5:1 for text, 3:1 for control borders, `accent` and `line`. The values below were checked for this in light and dark. Check again when a value changes.
- Both Palettes ship, with the same tokens. In `src/app/index.css` each value is `light-dark(light, dark)`: the mode is the `color-scheme` of the page, and the Palette an attribute on `<html>`.
- `surface` and `card` are also in `src/app/surfaces.ts`, for the system bars, and `surface` in `public/appearance.js`, for the first paint. A test keeps them equal.

## The three colours of Sets, progress and Rest timer

Decided in [the timer prototype](https://github.com/Noodleyy/truebeta-archive/issues/107). They do not follow the Routine: a Palette names three colours, coral, pink and purple in Sunset and their counterparts in Pastel, and they repeat in that order. The check button keeps the Routine colour.

| Token | Sunset | Pastel |
| --- | --- | --- |
| `trio-1` | Routine colour 1 (coral) | Routine colour 5 (peach) |
| `trio-2` | Routine colour 2 (pink) | Routine colour 3 (pink) |
| `trio-3` | Routine colour 3 (purple) | Routine colour 1 (lavender) |

- A token has the `fill`, `on` and `line` of its Routine colour, so the contrast rules above cover both Palettes, in light and dark.
- An empty Set has a faint tint of the colour (20%) under `text`, and a `line` border. A logged one is filled.
- Progress: the Exercise on screen has a ring, earlier ones are filled, later ones are paler.
- The ring of the Rest timer blends the three `fill` colours. It only illustrates the time, which is written inside it, so it needs no contrast of its own.

## Palette: Sunset

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `bg` | `#e4d9e2` | `#08040f` | Behind the app column on desktop |
| `surface` | `#fbf5f7` | `#150c22` | Screen background |
| `card` | `#ffffff` | `#231735` | Lists, cards, inputs |
| `text` | `#251233` | `#faf0fb` | Main text |
| `muted` | `#62506e` | `#c2b0cf` | Secondary text |
| `edge` | `#87748f` | `#917fa1` | Borders of controls, empty Sets |
| `fill` | `#f1e6ee` | `#392a4e` | Secondary buttons |
| `accent` | `#4a2382` | `#ffb199` | Tabs, charts, focus ring, and buttons on screens without a Routine |
| `on-accent` | `#ffffff` | `#3a0f00` | Text and icons on `accent` |
| `danger` | `#a81f2d` | `#ffb0b0` | Destructive actions |

| Routine colour | Light `fill` | `on` | `line` | Dark `fill` | `on` | `line` |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `#f2603c` | `#2e0700` | `#c23a17` | `#ff7d5c` | `#2e0700` | `#ff7d5c` |
| 2 | `#b8247a` | `#ffffff` | `#b8247a` | `#f27ab9` | `#380022` | `#f27ab9` |
| 3 | `#6d3bd1` | `#ffffff` | `#6d3bd1` | `#ae8dff` | `#190648` | `#ae8dff` |
| 4 | `#ff9f8f` | `#360a02` | `#bd3f2b` | `#ffb0a2` | `#360a02` | `#ffb0a2` |
| 5 | `#2b4596` | `#ffffff` | `#2b4596` | `#8ba6f5` | `#051446` | `#8ba6f5` |
| 6 | `#f5a3cf` | `#38062a` | `#b03a82` | `#f9b4d9` | `#38062a` | `#f9b4d9` |

## Palette: Pastel

The tokens are used as in Sunset.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `bg` | `#dddfe8` | `#06070b` | Behind the app column on desktop |
| `surface` | `#f8f8fb` | `#12131b` | Screen background |
| `card` | `#ffffff` | `#1e202c` | Lists, cards, inputs |
| `text` | `#23263a` | `#f3f4fa` | Main text |
| `muted` | `#585c73` | `#b5b8cb` | Secondary text |
| `edge` | `#7d8199` | `#8487a0` | Borders of controls, empty Sets |
| `fill` | `#ebecf3` | `#2f3244` | Secondary buttons |
| `accent` | `#4b4f8f` | `#c3c7ff` | Tabs, charts, focus ring, and buttons on screens without a Routine |
| `on-accent` | `#ffffff` | `#161a4a` | Text and icons on `accent` |
| `danger` | `#b3261e` | `#ffb0a8` | Destructive actions |

| Routine colour | Light `fill` | `on` | `line` | Dark `fill` | `on` | `line` |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `#cbb8ff` | `#23263a` | `#6f4fc8` | `#cbb8ff` | `#23263a` | `#cbb8ff` |
| 2 | `#a8e6cf` | `#23263a` | `#1f7a57` | `#a8e6cf` | `#23263a` | `#a8e6cf` |
| 3 | `#ffb8c9` | `#23263a` | `#b8385c` | `#ffb8c9` | `#23263a` | `#ffb8c9` |
| 4 | `#a9d6ff` | `#23263a` | `#2269ad` | `#a9d6ff` | `#23263a` | `#a9d6ff` |
| 5 | `#ffc9a8` | `#23263a` | `#a9501a` | `#ffc9a8` | `#23263a` | `#ffc9a8` |
| 6 | `#c5dba4` | `#23263a` | `#567327` | `#c5dba4` | `#23263a` | `#c5dba4` |
