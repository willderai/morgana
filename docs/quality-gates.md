# Stage acceptance and repair conditions

`validateStageGate(stage, brief, inputs, result)` returns `{ passed, defects, doneCondition, reviewRequired }`. Each defect includes a stable `code`, an actionable `message` and its owning stage. Stages are `research`, `script`, `assets`, `editing` and `review`; script is stage 2's storyboard artifact. This deterministic gate checks declared artifact evidence and structure. Browser capture, provider responses, actual file hashing, full-stream decoding and sampled model review remain the responsibilities of their existing implementations.

An agent is done with a stage only when its gate passes against the current brief and accepted upstream artifacts. An asserted `passed: true` alone does not establish acceptance. A failed gate needs a repaired artifact and another gate evaluation; its downstream artifacts cannot be used until the dependency chain is valid again.

| Stage | Accepted evidence and output | Failure returns work to |
| --- | --- | --- |
| 1. Research | Identified source evidence; explicit product name, summary, features, pricing disposition and unknowns; market unknowns; usable typography/color evidence or motion guidelines. Live claims have unique IDs, observed/inferred/unknown labels, valid captured references and at least one observed claim. | Research |
| 2. Script and storyboard | Existing `validateStoryboard` passes: duration matches brief, scene IDs are unique, cited sources and claims exist, unknown claims do not support copy. Live scenes cite observed claims and their sources. Brand tokens are nonempty. | Script; unsupported product claims first require research repair |
| 3. Assets | Manifest complete, no unresolved generation failures; media IDs, kinds, paths, source provenance and SHA-256 recorded. Required shots exist. Live UI uses actual research captures; generated-video scenes have videos. Narration has accepted audio and word alignment within timeline. Requested live music has an accepted audio asset. Empty narration and music disabled do not require audio. | Assets |
| 4. Editing | Storyboard and complete assets available; recorded technical checks pass; no critical/major technical defects. Exports match the requested count and dimensions with SHA-256, paths and timeline duration. | Editing |
| Composition | A review gate, not checked by `validateStageGate`. Rules: `docs/film-direction.md` §4 and §7; thresholds: `config/creative-principles.json` `composition`. Script: every shot has a complete storyboard row inside the film's visual language sheet, and the owner has seen the sheet and the storyboard. Editing: the composition check on each shot author's render passes every threshold (focal point, hierarchy, eye trace, overlap, contacts, strings, cropped type, emphasis), and editing's art-director review of the render and its stills (`docs/shot-author-brief.md`) against the storyboard rows passes. A numeric pass (contrast, ink, beat grid, strobe) is not a composition pass. | Script for a missing or incomplete row; the shot's author, through editing, for a failed render |
| Final sampled review | Technical QA passes; reviewer explicitly passes; defect list has zero critical/major defects; sampling limitations stated. Major/critical factual defects route to research, creative defects to script, media defects to assets, and edit defects to editing. | Defect owner |

Website statements remain first-party observations. A visible pricing table establishes what the website advertises, not verified billing behavior. An audience or pricing rationale inferred from copy remains an inference. This gate does not claim independent market research, identify factual meaning from arbitrary free text, certify footage rights, or authorize publication.

## Fixture acceptance

Offline research must declare `mode: offline` and `fixture: true`. It can contain fictional sources and no factual claim ledger. Offline storyboard evidence must be `fixture`. Synthetic stills can stand in for requested generated video or UI, and silent WAV timing can stand in for speech. Synthetic alignment is permitted. Music is not required in the fixture. Offline review must declare `mode: fixture`. Every fixture gate's done condition explicitly states that real product behavior, generated speech and live account access have not been established.

These relaxations apply only to offline mode. Fixture research, fixture media, synthetic alignment and fixture review cannot satisfy the live production criteria.

## Repair loop and stop conditions

The gate is a pure validator, not a retry scheduler. The supervisor uses the returned owner to repair the earliest defective stage, invalidates dependent artifacts through the store, and evaluates each rebuilt stage. Do not restart unrelated upstream stages or silently regenerate paid media just because a downstream review fails. Provider submission failures with ambiguous task outcomes require reconciliation before another paid submission.

The supervisor must use a finite revision allowance and spend cap. Stop with the specific blocking defects when the allowance is exhausted, a required input/provider capability is missing, or an ambiguous paid task cannot be reconciled. Passing minor suggestions do not create an endless polishing loop. A new brief changes the acceptance target and invalidates affected downstream artifacts.

A passing live sampled review always returns `reviewRequired: true`. The production pipeline can be ready for human review, while full playback, audible narration/music, final claim checks and rights approval remain outstanding. An offline fixture passing its final review is complete only as a labeled implementation demonstration.

## Campaign creative review

A cinematic campaign or hype brief requires review of the actual cut beyond structural and technical gate checks. The following are major creative blockers:

- A screenshot/cards-only slide deck despite the campaign brief.
- No meaningful visual change within a scene. A reveal, change of focal emphasis, demonstrated action or purposeful composition change must advance the story; decorative motion behind unchanged cards is insufficient.
- A composition-gate failure (the Composition row above) in either requested variant.
- An access-state/narration contradiction, such as presenting a visible login, invitation or unavailable state as evidence of a completed product workflow.
- No distinct opening, build and payoff: an opening tension/promise, development through supported proof, and resolution with a clear CTA.

These are creative-review instructions, not additional assertions made by the deterministic artifact validator. Inspect landscape and portrait exports separately. Full playback establishes whether motion develops across a scene; audible playback establishes whether narration agrees with visible states.

Each defect handoff must record **timestamp/time range, variant, severity, observed defect, owner, targeted change and acceptance condition**. The owner returns a repair record tied to the defect and the new export version. A fresh reviewer checks that acceptance condition against the repaired cut. For example: `00:08–00:11 | portrait | major | caption covers the feature label | editing | move caption and reflow label | both remain fully visible and readable throughout their display intervals`.

Before a repair, confirm that an editing attempt **and** a fresh review attempt remain within the persisted stage, total, elapsed and spend allowances. Preserve the rejected cut, review package and provider receipts before replacing current artifacts. Reuse accepted media for layout, typography, timing and crop changes; do not trigger paid regeneration for those defects. Stop when blockers pass, when the same observed defects remain unchanged after a targeted repair, or when any allowance is exhausted. Retain and report the outstanding blockers.

A handful of sampled frames cannot certify full motion, caption behavior between samples or audible speech/music. A sampled pass therefore retains its playback/audio limitations. The CLI runs stages sequentially and stops on failed gates; it does not autonomously schedule these agent-to-agent repair rounds.

## Seven viewer criteria in every creative version

Use `config/viewer-review-rubric.json` for every bounded review loop: purchase/use intent; points of parity and difference (POPs/PODs); emotion; Apple/Anthropic craft aspiration; brand voice; CTA; and X/YouTube share potential. Inspect the actual current export in each requested variant. Record its hash, timecodes, concrete observations, interpretation, verdict and targeted next change for all seven criteria. Scores are optional and need anchored reasons; never use a score alone as acceptance. Preserve the previous cut and review so the next authorized version can address observed gaps.

Separate visible/audible observations from inferred viewer reactions. Intent, emotion and sharing predictions are hypotheses unless audience evidence establishes them; reference craft is an aspiration, not endorsement or an equivalence certificate. Do not guarantee purchases, virality, universal taste or AI-undetectability. State sampling/listening limitations. Technical acceptance does not establish creative acceptance: retain existing factual/technical gates, route major creative gaps to their owner, and stop at persisted revision limits rather than weakening criteria.
