# May we use the numbers of the body model for the muscles

Research for [#210](https://github.com/Noodleyy/truebeta/issues/210), for the figure of [#208](https://github.com/Noodleyy/truebeta/issues/208). Read on 2 January 2027. This is not legal advice: nobody with a legal background has looked at it.

How sure each claim is:

- No mark: a source says it, and the link is next to it.
- **[checked]**: I compared it myself in the model files or in our code.
- **[own reasoning]**: it follows from the sources, but no source says it.

## The answer

**Yes, we may use the numbers.** The makers give the model away under the **MIT licence**, which also allows changing it, selling it and using it in an app. The licence is not in the GitHub repository. It is on the model's own page at SimTK, behind "View License".

| Question | Short answer |
| --- | --- |
| What do the makers say? | MIT licence, "Copyright (c) 2015, Stanford University" |
| What must we do? | Put that copyright line and the licence text in the app, if we use a "substantial portion" of the model. Our few numbers are probably less than that, but adding it costs nothing |
| Must the article be named? | Asked ("please cite these papers"), not a condition of the licence. We do it anyway |
| Is there a weak spot? | One. The muscle paths were adapted from an older model (Arnold 2010), whose own page allows only non-commercial research. See [Where the numbers come from](#where-the-numbers-come-from-in-turn) |
| Are such numbers protected at all? | Single facts are not, in the EU and in the US. We copied few, rounded them and drew our own shapes |
| Is there a second choice? | Yes: **gait2392**, in the same repository. Its file itself says CC BY 3.0, "even commercially" |

### Recommendation

**Keep the numbers of Rajagopal2016, and ship the credit line and the MIT text below with the figure.** Nothing has to be redrawn.

What would change my mind:

- Stanford or one of the makers says that the MIT licence is a mistake, or does not cover the muscle paths.
- We want to ship the model file, its bone shapes, or most of its muscles. Then the older model matters more, and it needs a closer look.
- We want no doubt at all about the older model. Then take the attachments from gait2392 (about 1 to 4 cm different) and keep the volumes.

## What to name, and where

### The credit line

> Where the hip and leg muscles of the figure attach, and how big they are, is based on the full-body model of Rajagopal and others (2016), Stanford University.

With three links:

- **Model**: `https://simtk.org/projects/full_body`
- **Article**: `https://doi.org/10.1109/TBME.2016.2586891`
- **Licence**: a page or text file in the app itself, with the text below

### The licence text

The MIT licence says that the copyright notice and the permission notice "shall be included in all copies or substantial portions". A link to a website is not the same as including it, so the text goes along with the app **[own reasoning]**. This is the text on the [SimTK page](https://simtk.org/frs/?group_id=773), with a title line of our own:

```text
Full Body Model for use in Dynamic Simulations of Human Gait
https://simtk.org/projects/full_body

Copyright (c) 2015, Stanford University

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### Where in the app

In **About this app**, below the credit of the Built-in plans. `src/features/settings/AboutText.tsx` shows a list of credits there with `src/domain-ui/Credit.tsx`, and that component already takes a text and links. Only two things are new: a credit that does not belong to a plan, and the page or file with the licence text. On desktop the same text is in the right column of Settings, so one place covers both.

The credit of a plan also stands on the page of that plan. For the figure that is not needed: the licence does not ask for a visible credit next to it.

Also worth knowing: the app has no page or file with licences of others today **[checked]**. If the figure ships with three.js, that library needs the same kind of notice. Vite can make such a list of the bundled packages by itself ([`build.license`](https://vite.dev/config/build-options#build-license)). The body model is not a package, so its text has to be added by hand.

## What the makers say

- **SimTK, the model's own page.** All four downloads (the model and the model with sample simulations, both from 2015 and for OpenSim 4.0 from 2018) have the same "MIT Use Agreement". ([downloads](https://simtk.org/frs/?group_id=773)) On SimTK [the uploader chooses the licence](https://simtk.org/faq.php).
- **SimTK also asks** "please cite these papers": the model's article, and the article about OpenSim from 2007. ([downloads](https://simtk.org/frs/?group_id=773))
- **The article** says that the model and data are "freely available" at SimTK, "allowing others to reproduce these results and create their own simulations". It names no licence. ([article](https://pmc.ncbi.nlm.nih.gov/articles/PMC5507211/)) The text and pictures of the article are under [IEEE's terms](https://api.crossref.org/works/10.1109/TBME.2016.2586891), so do not copy those.
- **The model file** names the makers and the article, and no licence. ([Rajagopal2016.osim](https://github.com/opensim-org/opensim-models/blob/master/Models/Rajagopal/Rajagopal2016.osim), `credits` and `publications`)
- **The repository on GitHub** has no licence file, and its README says nothing about one. I found no issue there about it. ([opensim-models](https://github.com/opensim-org/opensim-models)) The README of the model says that the files are "modified from the original distribution" at SimTK. ([README](https://github.com/opensim-org/opensim-models/blob/master/Models/Rajagopal/README.txt))
- **OpenSim itself** is under Apache 2.0, but that does not cover the models: "Models, examples and plugins retain their own custom licenses". ([licence page](https://opensimconfluence.atlassian.net/wiki/spaces/OpenSim/pages/53086437/License+for+OpenSim+4.0+and+Later))
- **Others read it the same way.** MyoSim, an open project, has a leg model "derived from Rajagopal et al." and publishes it under Apache 2.0. ([leg model](https://github.com/MyoHub/myo_sim/blob/main/myo_sim/models/leg/README.md), [licence](https://github.com/MyoHub/myo_sim/blob/main/LICENSE)) This shows what others do, not that it is allowed.

**Does the SimTK licence cover the file on GitHub, which we used?** I think so **[own reasoning]**. GitHub names SimTK as the source, and the changes it lists are the file format and one damping value. The forces, fibre lengths and attachment points of our 11 muscles are the same in today's file as in the [version added in 2017](https://github.com/opensim-org/opensim-models/pull/35) **[checked]**. I could not compare with the file on SimTK itself, because downloading needs an account.

## What we took

From [`muscles.ts` on the prototype branch](https://github.com/Noodleyy/truebeta/blob/prototype/208-explain-stretch/src/prototype208/muscles.ts), next to the model file **[checked]**:

- **Volumes**: 11 numbers, one per muscle. They are not in the file, but follow from two numbers per muscle that are. All are within 1 cm³ of that sum.
- **Attachments**: rounded to millimetres. Five starting points (the three hamstrings, rectus femoris and the back part of adductor magnus) are within 1 mm of the model. Others were moved: the psoas starts 3 cm higher, and the three fans got two edges where the model has one line.
- **Not taken**: no file, no bone shape, no picture, no text. The shape of each muscle, and the back and shoulders, are our own.

## Where the numbers come from in turn

| What | Comes from | Terms |
| --- | --- | --- |
| Attachments | "Muscle paths were adapted from Arnold et al." ([article](https://pmc.ncbi.nlm.nih.gov/articles/PMC5507211/)) | The page of [that model](https://simtk.org/projects/lowlimbmodel09) has its own agreement: only for "non-commercial, academic work", and "you may not copy or distribute this model" |
| Volumes | MRI scans of 24 healthy young people, [Handsfield and others, 2014](https://doi.org/10.1016/j.jbiomech.2013.12.002) | A normal article in a journal. We use its results, not its text |
| Fibre lengths | 21 bodies, [Ward and others, 2009](https://doi.org/10.1007/s11999-008-0594-8) | The same. They drop out of our volumes again, because the model divided by them and we multiply by them |

So the code comment in `muscles.ts` that the model "was measured on people" is only half right: the sizes were, the attachment points were adapted from an older model.

### How much does the Arnold model matter?

Little, for what we do **[own reasoning]**:

- The later model is the one with the MIT licence, in the name of Stanford University. Scott Delp is an author of [both](https://simtk.org/projects/lowlimbmodel09) [models](https://simtk.org/projects/full_body), so the makers knew what they built on.
- OpenSim's own [list of models](https://opensimconfluence.atlassian.net/wiki/spaces/OpenSim/pages/53090607) has the Arnold model twice: once as "Custom", and its older one-leg version as Creative Commons BY 3.0. So the strict terms are not applied everywhere.
- The agreement is for people who download that model. We did not.
- What came through to us is a handful of rounded points, and those are facts (next part).

What stays open: no source says that everybody who worked on the Arnold model agreed to the MIT licence. Three of its four authors (Arnold, Ward and Lieber) are not authors of the later article.

## Are such numbers protected at all?

In general terms, and not as legal advice.

**United States.** No copyright in facts.

- Copyright never covers a "discovery", in whatever form it is described. ([17 U.S.C. § 102(b)](https://www.copyright.gov/title17/92chap1.html))
- The Supreme Court: "facts are not copyrightable", and work alone is not enough. A collection of facts can be protected for its choice and order, but that protection "is thin". ([Feist v. Rural, 1991](https://tile.loc.gov/storage-services/service/ll/usrep/usrep499/usrep499340/usrep499340.pdf))
- The Copyright Office says the same about scientific facts. ([Compendium, 313.3(C)](https://www.copyright.gov/comp3/chap300/ch300-copyrightable-authorship.pdf))

**European Union.** Two separate rights, both in the [Database Directive 96/9/EC](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:31996L0009).

- **Copyright on a database** covers an original choice or arrangement, and does "not extend to their contents" (Article 3). Labour and skill do not count. ([Football Dataco, C-604/10](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:62010CJ0604))
- **The database right** protects a large investment in collecting, for 15 years (Articles 7 and 10). Three reasons why it should not stop us **[own reasoning]**:
  - It is for makers from the EU (Article 11). Stanford is in the United States.
  - It is against taking a substantial part. A small part is free for a lawful user (Article 8).
  - Effort to *create* data does not count, only effort to collect data that already exists. ([British Horseracing Board, C-203/02](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:62002CJ0203)) On which side a measurement or a model point falls is not settled by that judgment.
- **But a contract can still forbid it.** Somebody who agrees to terms is bound by them, also when the data has no protection. ([Ryanair, C-30/14](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:62014CJ0030)) So do not download the Arnold model from SimTK to copy numbers out of it.

A model point is not a pure measurement: somebody chose where one line stands for a whole muscle. So "it is only a fact" is a good argument, but not a certain one **[own reasoning]**. That is why the MIT licence is the main reason here, and this part only the second.

## If we ever need another source

| Source | Licence | Good for us? |
| --- | --- | --- |
| **gait2392**, in the [same repository](https://github.com/opensim-org/opensim-models/blob/master/Models/Gait2392_Simbody/gait2392_thelen2003muscle.osim) | CC BY 3.0, written in the file: "even commercially, as long as you credit us" | **Yes, the best second choice.** It has all 11 muscles. Its starting points are 8 to 36 mm from those of Rajagopal2016 **[checked]**. Worked out in the same way, its adductor magnus is less than half as big **[checked]**, so keep the MRI volumes |
| **BodyParts3D** | [CC BY 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) | Possible. It has 3D shapes, so attachments and volumes would have to be measured from them. I did not look at how well it covers our 11 muscles |
| London Lower Limb Model | [CC BY-NC-SA 4.0](https://www.imperial.ac.uk/structural-biomechanics/projects/msk-modelling/lower-limb/) (read only as a search summary) | No: not for commercial use, and changes must have the same licence |
| OpenStax Anatomy and Physiology 2e | [CC BY-NC-SA 4.0](https://openstax.org/books/anatomy-and-physiology-2e/pages/preface) | Not to copy text or pictures from |

**Placing the muscles by eye** from anatomy descriptions also works. The prototype already does it for the back, the shoulders and the shape of every muscle. Which bone a muscle starts and ends on is a fact that anyone may describe. It costs precision: the exact spot and the size become a guess, and nobody with a medical background checks it. For a picture that shows *where* a stretch is felt that is good enough; I would use it only if both models fall away **[own reasoning]**.

With gait2392 the credit line has to change. CC BY 3.0 asks for the makers, the title, the link, and that it was changed ([licence, 4(b)](https://creativecommons.org/licenses/by/3.0/legalcode.en)):

> Where the hip and leg muscles of the figure attach is adapted from the model gait2392 by Delp, Loan, Hoy, Zajac, Topp, Rosen, Thelen, Anderson and Seth (CC BY 3.0).

## What I could not confirm

- **That the file on SimTK has the same numbers as the one on GitHub.** The download needs an account, and I made none.
- **That all makers of the Arnold model agreed** to the MIT licence of the later one. No source speaks about it.
- **How many of our points are the same in the Arnold model.** I did not open that file, because of its terms.
- **Whether our numbers are a "substantial portion"** under the MIT licence. No source gives a limit. With the notice in the app it does not matter.
- **The copyright line printed on the article itself.** The page did not load for me; the text came from the [open interface of PubMed Central](https://www.ncbi.nlm.nih.gov/research/bionlp/RESTful/pmcoa.cgi/BioC_json/PMC5507211/unicode), and IEEE's terms from Crossref.
- Nobody was asked. If you want it from the makers themselves, the forum on the SimTK page is the place.
