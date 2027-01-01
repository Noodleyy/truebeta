# What the muscles look like and where they run

Research for [Explaining a stretch, with a figure of our own](https://github.com/Noodleyy/truebeta/issues/208), for the muscles in the Glass figure. The numbers are in `src/prototype208/muscles.ts`.

## Measured

Where each muscle of the hip and leg is attached, and how big it is, comes from the body model **Rajagopal2016** of [OpenSim](https://github.com/opensim-org/opensim-models/tree/master/Models/Rajagopal) (Rajagopal and others, 2016, IEEE Transactions on Biomedical Engineering). Its volume is the largest force, divided by 60 N per cm², times the fibre length.

| Group | Muscle | From | To | cm³ |
|---|---|---|---|---|
| Inside | Adductor longus | front of the pubic bone | middle third of the back of the thigh bone | 165 |
| Inside | Adductor brevis | just below it | upper third of the thigh bone | 107 |
| Inside | Adductor magnus, fan | pubic bone to sitting bone | along most of the thigh bone | 419 |
| Inside | Adductor magnus, back part | sitting bone | inside of the thigh bone, at the knee | 155 |
| Inside | Gracilis | pubic bone | shin bone, past the knee | 107 |
| Back | Biceps femoris, long head | sitting bone | outside, below the knee | 214 |
| Back | Semimembranosus | sitting bone | inside, below the knee | 253 |
| Back | Semitendinosus | sitting bone | inside, round to the front of the shin bone | 190 |
| Front of the hip | Psoas | low back | small knob inside the top of the thigh bone | 278 |
| Front of the hip | Iliacus | inside of the hip bone | the same knob | 182 |
| Front of the hip | Rectus femoris | front of the hip bone | kneecap | 278 |

The figure keeps each volume the same, so a muscle that gets longer also gets thinner.

## From descriptions, placed by eye

- **Shape.** Adductor magnus is a large triangle; gracilis is a flat strap, broad at the top. Semitendinosus is a spindle that ends a little below the middle of the thigh in a long round tendon. Semimembranosus is wider, flatter and deeper, and starts with a long flat tendon: 32 to 34 cm in one study. ([Kenhub](https://www.kenhub.com/en/library/anatomy/posterior-thigh-muscles), [adductor magnus](https://en.wikipedia.org/wiki/Adductor_magnus_muscle), [gracilis](https://en.wikipedia.org/wiki/Gracilis_muscle), [semitendinosus](https://en.wikipedia.org/wiki/Semitendinosus_muscle), [semimembranosus](https://en.wikipedia.org/wiki/Semimembranosus_muscle), [hamstring tendons](https://cir.nii.ac.jp/crid/1361699996405293312?lang=en))
- **Back.** The erector spinae is narrow at the sacrum, thickest at the low back, and thinner upwards. ([source](https://en.wikipedia.org/wiki/Erector_spinae_muscles))
- **Shoulder.** The deltoid has three parts, from collar bone, shoulder tip and shoulder blade, to halfway down the upper arm. ([source](https://en.wikipedia.org/wiki/Deltoid_muscle))

## What it changed

- **Tailor's pose** leaves out the gracilis: it runs past the knee, so bent knees leave it slack.
- **Pancake straight arm lifts** also show the lower trapezius, in the upper back. Of ten exercises, raising the arms overhead while lying face down used it the most. ([Ekstrom and others, 2003](https://pubmed.ncbi.nlm.nih.gov/12774999/), read only as a search summary)

## Not certain

- Where a belly ends and its tendon starts is by eye, except where a number is given. The tables with measured lengths could not be opened.
- Nobody with a medical background has looked at it.
- The repository of the body model states no licence. We took numbers from it, no shapes or files. Name the source in the app, and settle this before release.
