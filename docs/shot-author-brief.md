# Shot-author brief

Every brief that editing sends to a parallel shot author uses this template (`docs/film-direction.md` §7). An author builds its storyboard rows inside the film's visual language and nothing else. The rules are in `docs/film-direction.md` and the thresholds in `config/creative-principles.json` `composition`; this brief points to them and never restates or loosens them. Send it only after the owner has seen the visual language sheet and the composed storyboard.

## 1. Your rows

- Storyboard: `<path>`, rows `<shot ids>`, frames `<first>–<last>` at `<fps>`.
- Each row is the spec: purpose, focal element and its power point, hierarchy sizes, template, colour roles, contacts, allowed overlaps, emphasised word, eye trace from the previous shot, and the wireframe. Build exactly that.
- If a row cannot work as composed, stop and report why. Never recompose a shot yourself.

## 2. The visual language

- Sheet: `<path>`.
- Shared kit: `<modules>`. Take every size, anchor, colour role and component from it. Never set a size or position by eye, and never define a shared token in your own files.

## 3. Your files

- You own: `<paths>`. Everything else is read-only: the timeline, soundtrack, board, kit and other authors' files.
- Render to `<render root>`, under the disk rules in `docs/film-direction.md` §7.

## 4. Composition self-check, before you report

For every event in your rows (a cut, or a frame where an element enters, lands, changes or exits), render stills at the event frame and two frames either side (-2..+2). Check each still against its row, with the thresholds in `composition.thresholds`:

1. **Focal point:** one focal element, its centroid on the row's power point.
2. **Hierarchy:** primary, secondary and tertiary at the row's sizes, with the ratios held.
3. **Colour roles:** every node, string, chip and label in its group's colour from the row.
4. **Contacts:** everything the row says touches does touch; strings end on a node's edge and never cross a node, card or button.
5. **Overlaps:** none that the row does not list. Check the motion between events too, entry and exit extremes included.
6. **Cropping:** no type cropped by a card or the frame.
7. **Emphasis:** at most one emphasised word per line, and it is the row's word.
8. **Eye trace:** the cut into the shot keeps the eye, or moves it the way the row declares.

Fix every failure before you report. Any deviation from a row needs editing's approval first.

## 5. Numeric checks

Also run the film's numeric checks (contrast, ink floor, beat grid, strobe and any others the kit lists). They are required, and passing them is not a composition pass.

## 6. Report

- Status: ready for the composition gate, or blocked and on what.
- Rows built and files changed.
- Still paths, per event.
- Per shot: focal distance from its power point, hierarchy ratios, eye-trace distance across the incoming cut, unlisted overlaps, contact and string gaps, cropped type and emphasis count, each marked pass or fail against its threshold.
- Numeric check results.
- Approved deviations, and anything you could not check.
