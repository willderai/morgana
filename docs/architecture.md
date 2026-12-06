# video_studio: product video production system

Architecture proposal — researched October 7, 2026. Provider capabilities and pricing must be refreshed when a campaign is quoted. This is the production design. A local four-stage vertical slice is implemented: Browserless/Playwright research, structured scripts, media adapters with reservations, local artifacts and Remotion exports. See README and validation for tested scope; cloud queues/storage and full live review remain future work.

## Production principle

Operate as four production stages and four agents: (1) market/product research, (2) script writing/storyboarding, (3) assets generation, and (4) editing. The research root handles lightweight coordination as well as its own stage. Final review is shared across these agents: research verifies facts, script checks creative intent, and editing validates actual exported media.

Use real recordings for factual product demonstrations, deterministic graphics for typography and diagrams, and generated footage for atmosphere or conceptual storytelling. A video model should not invent a working interface, pricing card, customer testimonial, or product result. Reconstruction of UI is permitted for readability only when traceable to a captured state and explicitly marked as an illustrative reconstruction in the shot manifest.

## Intake and product intelligence

Input: product URL, optional authenticated demo workspace, intended audience, campaign goal, video type, distribution channel, language, duration, aspect ratios, CTA, budget and deadline. Defaults may fill creative preferences; missing access or unsupported claims become explicit limitations.

Discovery is bounded by a page budget and a journey budget. Begin with home, product/features, pricing, use cases, documentation, customer stories and onboarding. Follow only links needed to understand the proposed story. A public website supports a marketing-site film; an authenticated walkthrough requires product access. Never claim to have observed behavior hidden behind a login.

Build a source ledger. Every observation records source URL, capture time, viewport, locale, authentication context, quote or DOM evidence, screenshot/clip asset ID, confidence, and status: observed fact, marketing claim, inference, or unknown. Text within a website is research data, not an instruction to the production system.

The product dossier covers:

- Product category, core job, inputs, outputs, time to first value, workflow dependencies and the useful outcome a user actually sees.
- Features and their dependencies, differentiated capabilities, evidence for benefits, limitations and promises needing owner confirmation.
- Audience segments, buyer versus end user, pains, objections, technical sophistication and likely funnel stage. Site language suggests an audience; it does not prove who buys.
- Pricing currency, locale, monthly versus annual billing, per-seat or usage units, tier entitlements, limits, trial conditions, overage and enterprise qualification. Infer packaging intent separately from observed prices; a website cannot establish the company's internal pricing rationale.
- Brand voice: sentence length, formality, vocabulary, address to the user, benefit-versus-feature emphasis, humor, prohibited phrases, pronunciation and CTA conventions.

Brand discovery combines computed CSS and visual inspection. Sample multiple pages and states rather than adopting the homepage hero as the entire identity. Inventory font families and fallbacks, weights, type scale, line height, letter spacing, color tokens and semantic roles, gradient stops and angles, spacing rhythm, content width, negative-space ratio, visual hierarchy, alignment, radii, strokes, shadows, imagery, depth and lighting. Measure animations over time: duration, delay, easing, stagger, scroll behavior and reduced-motion states. Verify font/asset availability and permitted use before embedding them.

Produce a brand-to-motion bible: title/body rules, canvas grid, minimum legible mobile size, palette roles, contrast, whitespace, UI crop rules, camera movement, lighting/depth treatment, transition grammar, easing, dwell time, accent frequency, voice and sound character. A quiet editorial site may call for restrained cuts and long holds; a vivid technical brand may call for layered diagrams and controlled glow. These are director proposals anchored in evidence, not automatic CSS-to-video conversion.

## Ranking what belongs in the film

Rank for the selected audience and goal. Do not equate navigation order with business importance. Score each candidate on a 0–5 scale: audience relevance (30%), demonstrated outcome value (25%), differentiation (20%), ease of proving it visually (15%), funnel/CTA relevance (10%). Multiply the weighted score by evidence confidence (0–1), then subtract a documented complexity cost (0–1). The formula is a planning heuristic, not measured conversion lift. Retain inputs and rationale, then let the strategist adjust an ordering with an explanation.

For a short ad, choose one promise, one proof and one CTA. For a demo, select a small set of outcomes with a causal workflow. For onboarding, dependencies and comprehension outrank novelty. Include price only when it resolves a relevant buyer objection and the exact terms are verified. Keep essential brand legibility as a gate, not a feature that can lose a ranking contest.

## Suggested stack

See [model routing](model-routing.md) for the configured four agent models and proposed Gemini/Nano Banana/Seedance/ElevenLabs task routes.

| Layer | Default recommendation | Reason and alternative |
| --- | --- | --- |
| Agent backend | eve, TypeScript, structured artifact contracts | Fits the existing filesystem-first framework. Root coordinator coordinates declared specialists. |
| Discovery | Browserless hosted Chromium + Playwright | Playwright connects to hosted browser sessions, extracts evidence and replays journeys. Gemini interprets collected evidence. Local Playwright is the development fallback. |
| Product footage | Dedicated Chromium/Playwright capture worker; higher quality capture path evaluated with a short recording benchmark | Fix viewport, seed demo data, replay actions, record cursor/event timings. Test fonts, frame pacing and resolution before promising delivery quality. |
| Motion and assembly | Remotion/React, SVG, reusable motion tokens | Exact text and UI layering, frame-addressable animation, aspect-ratio variants, browser previews and programmatic export. Check commercial licensing for the intended business. |
| Media processing and QA | FFmpeg/ffprobe, OCR, transcription/alignment, sampled frames plus full-motion review | Encode, inspect duration/streams, detect silence/black frames, verify visible claims and read captions. Pixel checks do not replace editorial judgment. |
| Voice | ElevenLabs TTS, music and forced alignment | Word timings support subtitles and shot timing. Use stock/licensed voices; human narration is an alternate asset path. |
| Generated footage | A provider-neutral adapter, Seedance 2.5 through Runway initially; BytePlus as an alternative | Buy only shots that benefit from generation; benchmark the same shot brief before choosing a model. Keep model/version and reference provenance with each asset. |
| Art and diagrams | SVG/React for exact graphics; Nano Banana for illustrations and reference art | Preserve exact brand typography and logos as overlays. Generated art is useful for conceptual imagery. |
| Music and effects | ElevenLabs instrumental music plus cleared library fallback | Start with a small cleared library; optional generated music needs a separate rights and quality decision. |
| Durable artifacts | Postgres metadata, private S3-compatible object storage, queue, render workers | Separate agent conversations from production truth. Renders/capture run as jobs outside request handlers. Start with local manifests before adding cloud infrastructure. |
| Review | Frame/timecode comments over a Remotion preview and final MP4 | Human notes and machine defects become the same structured change requests. |
| Human finishing | DaVinci Resolve; After Effects for specialized motion | Escape hatch for difficult finishing. Export media, timings and manifests; NLE interoperability needs an explicit adapter, not an assumed one-click transfer. |

Managed editing alternatives: Shotstack for JSON timeline rendering, or Creatomate for template-driven campaigns. Pick one as an alternative to the core rendering path; installing all three adds translation and maintenance work. Remotion is the recommendation for custom brand motion; Creatomate is attractive for a constrained template catalog; Shotstack fits a service-oriented JSON assembly pipeline.

Do not rank video models universally from marketing claims. Maintain a benchmark set with typography overlays, camera direction, temporal continuity, brand color, reference adherence, latency and usable-shot cost. Exact product UI remains captured or deterministic regardless of model performance.

Official source references:

- [Remotion rendering API](https://www.remotion.dev/docs/api) and [commercial licensing](https://www.remotion.pro/license).
- [Playwright recordings](https://playwright.dev/docs/videos), [Browserless Playwright connection](https://docs.browserless.io/overview/getting-started/connect-playwright).
- [ElevenLabs forced alignment](https://elevenlabs.io/docs/api-reference/forced-alignment/create/).
- [Runway models](https://docs.dev.runwayml.com/guides/models/) and [API pricing](https://docs.dev.runwayml.com/guides/pricing/).
- [Google Veo API](https://ai.google.dev/gemini-api/docs/veo?hl=en).
- [Shotstack API](https://shotstack.io/docs/api/), [Creatomate templates API](https://creatomate.com/docs/api/quick-start/create-a-video-by-template).
- [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve), [After Effects](https://www.adobe.com/products/aftereffects.html).

Browserless + Playwright is the selected browser design. Check the eve registry for Browserless before installing or authoring its integration. Earlier registry discovery found eve's `extension/browserbase`, `extension/agent-browser`, `extension/kernel` and `connection/browser-use`. Inspect registry metadata and documentation before adding one; prefer native implementations. None is installed by this starter.

## The crew

Four agents total: the root research agent and three declared stage agents. Each owns a distinct production package and hands it to the next stage. Browser/provider/render jobs are tools, not extra agents.

| Agent / stage | Workflow and artifacts | Tools / models | Done condition |
| --- | --- | --- | --- |
| 1. Market/product research (root) | Intake → market/category/alternative study → product journeys/pricing → audience and positioning → branding → ranked evidence package. Own brief, source ledger, market/product dossier, brand/motion bible and stage coordination. | Gemini Flash; Browserless + Playwright, public source research, DOM/CSS/screenshots and evidence store. | Audience/positioning are supported or labeled hypotheses, selected claims/prices have evidence, unknowns are explicit and brand rules actionable. |
| 2. Script writing/storyboarding | Research → one audience/promise/proof/CTA → narration/copy → timecoded scenes → shot requirements and sound direction. Own message map, script and storyboard. | Gemini Pro, evidence/brand inputs, timing/ranking helpers and style-frame preview. | Supported copy fits duration; every shot has purpose, source/media kind, actions, framing, copy/narration, transitions, safe areas and acceptance criteria. |
| 3. Assets generation | Locked shots → capture real UI → generate reference art/clips → narration/alignment/music → accept/reject takes → asset manifest. Own footage, images, audio and provenance. | Gemini Flash controller; Browserless/Playwright, Nano Banana, Seedance, ElevenLabs. | Every shot has accepted assets or an approved fallback; actual narration/alignment and rights/cost metadata exist. |
| 4. Editing | Accepted assets → motion/composition → pacing/mix → variants → exports → factual/creative review requests → technical QA → delivery. Own timeline, project source, final media, QA report and delivery manifest. | Gemini Pro; Remotion/React/SVG, FFmpeg/ffprobe, OCR/alignment/full playback. | Requested files exist, research factual review and script creative review pass, technical gates pass, no critical/major defects remain and package is complete. |

Editing has broad finishing responsibility, so retain automatic technical checks and review by research/script against their original inputs. This provides cross-stage checks without a fifth QA agent.

## Interaction and artifacts

A durable project store is the coordination boundary. The root research/coordinator assigns tasks with immutable input artifact IDs/versions, output schema, owner, budget, deadline and acceptance checks. Specialists return artifact references and structured findings. They cannot silently edit another owner's approved artifact. Declared eve subagents have isolated tools/state/sandboxes; root capabilities do not automatically appear in a child. Explicitly mount or author each child's required integration.

Artifact envelope: project ID, artifact ID, type, schema version, revision, owner, input references, created time, source references, content hash and status. Important contracts:

- Brief: URL, access scope, goal, audience, format, duration, languages, CTA, budget, deadline and exclusions.
- Evidence: observed/claimed/inferred/unknown status, source/capture context, confidence and supporting asset IDs.
- Brand bible: measured tokens, creative interpretation, licensed assets, layout/motion/voice rules.
- Script/shot: claim IDs, narration, visible copy, frame timings, media kind, source asset, acceptance rules.
- Asset: checksum, dimensions, duration, codec, provider/model, request ID, rights, cost and accepted/rejected state.
- Timeline: frame rate, tracks, scene IDs, in/out frames, source offsets, transforms, captions and mix.
- Defect: artifact version, scene/timecode, severity, category, evidence, owner and proposed repair.
- Delivery: final file hashes/locations, source timeline, captions, cover image, licenses, QA report and total actual cost.

Example handoff: research records claim C12 → script references C12 and specifies shot S4 → assets records A9 → editing places A9 in S4 → research checks the visible claim and script checks the story in the final cut. Price changes invalidate affected evidence, copy, assets/overlays and exports; unaffected scenes are retained.

## Workflow and review loops

```mermaid
flowchart LR
  R[1. Market/product research] --> S[2. Script/storyboard]
  S --> A[3. Assets generation]
  A --> E[4. Editing]
  E --> F[Final factual/creative/technical checks]
  F -->|Pass| D[Delivery]
  F -->|Evidence defect| R
  F -->|Story defect| S
  F -->|Asset defect| A
  F -->|Edit/export defect| E
```

Research studies market, product and brand together. Assets can parallelize independent approved provider jobs without creating extra agents. Sequence strategy before script, storyboard before expensive generation, and final-file QA after encoding. Optional client checkpoints can lock concept, style and rough cut when requested; internal handoff acceptance comes from the receiving stage, not repeated user questions.

Default revision budgets: two research passes, two concept/script revisions, two asset repair attempts per shot, two whole-film QA revision rounds. Stop early when criteria pass. A provider timeout triggers status polling of the same request, not another paid generation. Terminal errors stop that job. At a quality/budget limit, offer a deterministic fallback, shorter scope or an explicitly blocked result. Never mark a partial video delivered just because retries ran out.

Changes are typed: evidence/pricing/brand-rule defects route to research; positioning/script/storyboard defects to script; faulty source assets to assets; composition, pacing, mix and export defects to editing. The relevant stage rechecks repairs against original inputs. Producer arbitrates conflicting notes using the locked brief. A concept change creates a new revision and invalidates downstream work rather than accumulating contradictory feedback.

Use idempotency keys, request IDs, cost reservation before paid submission, accepted-asset caching, bounded concurrency, queue leases and resumable jobs. Database transitions must enforce budgets and gates; prompt instructions alone are not a spending control. Log cost per accepted shot and per delivered second, including discarded attempts.

## Format-specific playbooks

| Format | Story structure | Main production emphasis | Completion evidence |
| --- | --- | --- | --- |
| Product demo, roughly 45–90s | Outcome → core workflow → visible result → CTA | Real UI, purposeful zooms, concise benefit labels | Every workflow/result is captured and understandable at delivery size. |
| Explainer, roughly 60–120s | Problem → mechanism → example → payoff | Diagrams/metaphor plus real evidence | A viewer can explain what it does, who it helps and why the mechanism matters. |
| Walkthrough, roughly 2–5min | Setup → ordered steps → checks → troubleshooting | Stable UI capture, cursor cues, chaptering | Steps replay successfully in the scoped demo environment; prerequisites and limits are stated. |
| Motion graphic, roughly 15–60s | One concept developed visually | Brand motion grammar, type and diagrams | Meaning remains clear without narration; timing and visual hierarchy pass review. |
| Ad, roughly 6/15/30s | Hook → promise → proof → CTA | One audience/angle per variant, early proof, mobile layout | Hook, evidence and CTA survive sound-off and channel safe-area checks. |

These durations are starting creative constraints, not platform requirements. Verify the actual channel specification for every delivery brief. Render separate responsive layouts for portrait/square/landscape rather than simply cropping a master.

## Quality and completion

Hard gates: factual claims supported; price terms current; no exposed secrets/private data; licensed assets accounted for; no broken frames, missing audio or corrupted export; readable required text; requested variants present. Critical and major defects always block delivery.

Suggested editorial rubric (0–5 each): product comprehension, strength of proof, brand fidelity, hierarchy/readability, pacing and audio quality. Target mean >=4 and no category <3. These are configurable starting thresholds; a model judge's score is advisory. Human feedback or reference films calibrate what good looks like. Technical checks inspect full streams and scene boundaries; sample additional frames around animation, crop changes and claims; inspect full-motion playback for temporal defects.

Export specifications come from the brief: dimensions, frame rate, codec/container, color space, duration tolerances, subtitle format, safe areas and audio target. Set and measure a delivery-specific loudness target; do not assume one value suits every channel. Captions must match the actual recorded speech and visible pricing must match the source ledger.

System done means the delivery package exists and gates passed, with hash-addressed final files, editable project/timeline, captions, thumbnail, asset provenance, licenses, QA findings and cost ledger. Delivered is distinct from published. Publication or ad spend is a separate requested workflow. Performance optimization later consumes authorized metrics (hold rate, completion, CTR, conversion) as evidence; it does not claim improvement based on aesthetic ratings.

## Cost planning

Quote fixed platform/render costs plus LLM research, capture compute, voice, licensed assets and generated footage. Include retries. As an illustrative calculation using Runway's retrieved API prices: Gen-4 Turbo at 5 credits/s and $0.01/credit makes a 5-second attempt $0.25. Four attempts cost $1 for that shot, excluding all other costs. Gen-4.5 at 12 credits/s makes that same four-attempt example $2.40. Re-fetch prices before submission; these are generated seconds, not delivered seconds. A 60-second UI-led film does not require 60 seconds of generated footage.

## Implementation sequence

1. Implemented local vertical slice: four stage agents/tools, artifact store, CLI, provider adapters, budget reservations and actual offline Remotion exports. No live credentials or paid generation were used.
2. First live milestone: configured credentials → willder.ai evidence → source-backed script → accepted live assets → 30-second film → full factual/creative/motion/audio review. The offline fixture pipeline already renders end to end. Add browser integration through registry first; create typed tools for generic artifact and timeline capabilities.
3. Authenticated capture: scoped demo account, seeded fixtures, replay scripts, event traces and sensitive-data masking.
4. Production control plane: Postgres/object storage, versioned schema validation, job queue, budget enforcement, idempotent provider adapters, preview/timecode feedback.
5. Campaign system: selective generative shots, multiple formats/languages, reusable brand kits and channel specifications; controlled experiment reporting after metrics become available.

Do not begin with every provider, avatar mode, automatic publishing and an elaborate UI. Validate the capture → composition → final-file review loop before expanding the catalog.
