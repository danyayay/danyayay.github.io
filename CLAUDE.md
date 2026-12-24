# Danya Li's website

Pure static site for danyayay.github.io: no build step, no libraries. Open `index.html` to preview. GitHub Pages publishes the `main` branch, so every push to it is live within a minute or two.
`figures/` and `phd-paper3_workshop.pdf` belong to the site before the redesign of December 2026. The page no longer uses them; they stay because others may link to them.

## How the page works
Visitors first see who Danya is, then the work. Scrolling is one trip from morning to night. The 3D town stays on screen while the text chapters scroll past, and every chapter has its own demo, camera, light and time of day. After the Faroe Islands the camera flies back to town, where toy Danya sits in the library and reads along with the papers. Only "The way here" and the footer come after that.
The page is a stack of full screens: one wheel notch, trackpad swipe or arrow key glides to the next section (`site.js`), tablets snap with CSS, phones only straighten a heading that is almost in place. Native CSS snapping is not used with a mouse, because in Chrome a single notch falls back to where it started. Every section has to fit one screen (the root font size follows the window height, tested down to 1366 x 650); a taller one, like the papers, scrolls freely until its end.
Text and town stand side by side when the window is wider than 60rem or clearly wider than tall (tablets and phones held sideways), otherwise the town is on top. `style.css`, `site.js` and `town.js` share that rule, so change it in all three. Turning a device keeps the section you were reading (`spot` in `site.js`). Check changes in Safari's engine too, not only in Chrome.

## Files
- `index.html`: all text. The chapters are the elements with `data-chapter`, in order: hello (`#about`, the top of the page), town (`#town`), cross (`#eyes`), guess (`#quiz`), jam (`#jam`), wheels (`#bike`), crowd (`#everyone`), faroe (`#islands`), library (`#publications`). Then `#background`. A new chapter also needs a row in `HOURS` and a stop in `.line`.
- `town.js`: the town (WebGL 2), everything generated in code. `JOBS` holds one generator per demo, `HOURS` the light and camera of each chapter. `stride` and `footfall` drive the legs from the distance really walked, so a foot on the ground stays where it is. `ROOM` holds the size of everybody who moves: `steer` walks around others, `keep` stops at trees, tables, walls and shuttles, `apart` makes sure nobody stands inside anybody else, and ducks have right of way. When something new moves, give it a size there. Nothing may ever pass through anything else, not even for a moment: the small figures of the review therefore walk over a grid (`gather`, `plan`), where a spot can only be entered if it is free or being left, and what stands behind them (`STANDS`) is outside that grid. After a change, step through the demos in code (`update` in a loop) and measure the overlaps instead of judging by eye. `mane` is Danya's hair, modelled on `media/danya.jpg`: middle parting, no fringe, soft waves, flowers on her left. `library` and `LIB` are the library, a toy Black Diamond (the Royal Danish Library in Copenhagen).
- `faroe/chapter.js`: loads the islands when they come near and runs their clock. `islands.js`, `terrain.js`, `timetable.js` and `heli.js` are copies from `js/` in the Faroe planner. Change them there and copy them again.
- Logo: a pull-along toy duck, drawn once in the header of `index.html` as `#duck` (D is the body, L the head and beak). The markers on the two lines reuse it with `<use href="#duck">`. `favicon.svg` is a simpler duck without the plank, because the details blur at tab size.
- `site.js`: the logo's eye, portrait swap (toy first, the real photo on hover, or with a tap where there is no mouse), photo dialog, the duck on "The way here", analytics.
- `studies.js`: the experiments of the literature review, one line each, made from `data/studies.js` of hvi-survey.github.io. It has 82 records, the review covers 99.
- `media/`: `town.jpg` (shown without WebGL) and `share.jpg` (link preview) are pictures of the town. `vr-*.jpg` are cropped from the paper figure.

## Rules
- `cv_*.pdf` files are private and gitignored. Never link, commit or publish a CV, phone numbers, home addresses or referee contacts.
- Under-review papers say only "Under review", never the target venue.
- The demos are toys. The text next to them may only claim what the papers report. Numbers in use: 51 people and 8.47% (GazeX), 83.5% and 2B parameters (EgoCross-VLM project page), 99 experiments (review), 82 records and 61 of them one road user with one vehicle (study explorer), up to one hour ahead (TwoResNet), 2% extra parameters and about 30% less error with 30 examples (Motion Style Transfer, SDD).
- Complement the CV rather than mirror it. No GPAs.

## Demos
A button with `data-ask="name"` runs `JOBS.name`; `<template data-about="name">` is its explanation in the town chapter. `data-opt` buttons set `opt`, `data-do` buttons run a small action from `DO`.
| name | paper |
|------|-------|
| cross | GazeX. The four factors of the study: angle (45° means the shuttle comes from behind, 135° from the front), gap, giving way, and eHMI (the sign on the windscreen). A sign only lights up about 2.5 s before they would meet, green if the shuttle will stop, red if not. In the rest of the town every other shuttle has a sign (figure or light bar), and it is always on |
| guess | EgoCross-VLM. Three clips a round from `CLIPS`, all in different places, light and traffic. Each clip fixes whether she crosses or yields (`yes`). Her movement (`me.plan`), the verdict and the score all follow that one value, so never work the answer out from how she moved |
| wheels | Motion Style Transfer, on the normal street: the lane in the middle and the pavement on both sides. A forecast that learned from walkers (grey trails) sends a cyclist onto the pavement; after a few cyclists (blue trails) it stays in the lane (Fig. 4) |
| jam | TwoResNet, ITSC 2022 (Danya is first author, so cite this one, not the journal version). It is about speed, not flow: the speed at every sensor for the next hour, first per region, then per sensor. One second is one minute |
| crowd | literature review. Every small figure is one study from `studies.js`; they sort themselves by road user, method and vehicle, and tapping one names the study |
| library | the papers. She says the `data-say` line of the paper next to the reading line |
| ducks | just for fun |

## Analytics (GA4)
The tag loads only on danyayay.github.io, so previews don't count as visits. Add `?ga_debug` to see events.
Events are the same as before (`contact_click`, `publication_click` by `data-paper`, `project_click` by `data-project`, `external_link_click`, `scroll_depth`, `read_complete`, `section_view`), plus `demo_play` when someone starts a demo.
`section_view` reports the ids listed above except `#about`, no longer `projects`, `education`, `experience`, `awards` and `pond`.

## Adding a paper
Copy a `.pub-item` into the right `.pub-list` (newest first), set `data-paper` to a short ID and `data-say` to one plain sentence that toy Danya says about it. Workshop versions are a note on the main entry.
