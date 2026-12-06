# Morgana

> DRAFT: the name, this README and the licence holder are drafts awaiting the owner's review.

Four agents turn product evidence into an edited film:

1. **Market/product research** (root): public website, product/pricing/audience evidence, brand rules and pipeline coordination.
2. **Script/storyboarding**: supported copy, narrative and executable shot plan.
3. **Assets generation**: real UI source reuse, generated images and clips, voice, music and alignment.
4. **Editing**: Remotion compositions, responsive exports, caption/mix assembly and QA.

An independent review service (TwelveLabs) can review each live stage; required review blocks handoffs instead of
silently falling back. See [the review workflow](docs/twelvelabs-review.md).

Status: experimental, no real outcomes yet. The offline path produces real MP4s from a fixture without any account.
Provider adapters have mocked regression tests; live account access and generated-media quality are not verified in this repository.

Nothing is published, posted or paid for by default: paid media needs an explicit nonzero budget in the brief, and
the optional local-model helper only writes draft files.

## Run locally

Requires Node 24, FFmpeg/ffprobe and a Chromium browser for Remotion. Install dependencies with `npm ci --ignore-scripts`. Copy `.env.example` to `.env` and fill the providers you intend to use; do not commit credentials. CLI commands load `.env` automatically. On macOS, installed Google Chrome is detected automatically. Set `REMOTION_BROWSER_EXECUTABLE` only to choose a different browser; invalid overrides fail visibly. On other systems, Remotion uses its managed Chromium.

Offline, no provider keys needed:

```sh
npm run crew -- doctor
VIDEO_STUDIO_WORKSPACE=/tmp/video_studio_$USER npm run demo   # any directory under /tmp; the default is /tmp/video_studio
npm run typecheck
npm test
npm run build
```

Needs provider keys or credentials in `.env` (see below), or an existing project id:

```sh
npm run crew -- run examples/live-example.json
npm run crew -- status <projectId>
npm run crew -- review-stage <projectId> editing
npm run crew -- resume <projectId>
npm run crew -- review-package <projectId>
npm run crew -- cloud-sync <projectId>
npm run crew -- cloud-restore <projectId> <manifestKey>
npm run crew -- update-brief <projectId> <brief.json>
npm run crew -- stage <projectId> assets
npm run dev
```

`demo` produces a six-second **offline fixture**, with silent timing audio and script-preview captions, in landscape and portrait. It demonstrates the software pipeline, not Willder's product or branding. All artifacts, media, manifests and exports live under `/tmp/video_studio/<projectId>`, or under `$VIDEO_STUDIO_WORKSPACE/<projectId>` when that is set (use it if `/tmp/video_studio` already exists and is not yours). `/tmp` is temporary: copy wanted deliverables to your chosen permanent storage.

`review-package` creates a self-contained HTML snapshot with copied MP4s, storyboard, sources and QA results. Open the returned `index.html` path locally. Snapshots use content-addressed folders and verified media hashes, so later edits do not silently change earlier review copies. Offline copy varies for demo, explainer, walkthrough, motion and ad briefs; `examples/offline-ad.json` exercises an eight-second ad fixture at 24 fps in both orientations.

The live example (`examples/live-example.json`) targets `https://example.com`, with a zero paid-media budget. The environment template selects OpenRouter: configure `OPENROUTER_API_KEY`, Browserless and `TWELVELABS_API_KEY` to research/write and pass the configured independent review. OpenRouter routes Gemini text, Nano Banana images, ElevenLabs narration and Seedance video; narration additionally needs a voice ID. Music and forced alignment still use direct ElevenLabs. Configure an explicit nonzero budget/operation estimates to generate paid assets. `npm run crew -- openrouter-check` checks catalogs/key authentication without generation. Set `VIDEO_STUDIO_AI_PROVIDER=gateway` for the original Gateway text/direct media paths; omitted selection preserves that original behavior. Missing capabilities return blocked status (CLI exit 2); stage errors use exit 1 and successful commands use exit 0. Text model and browser costs are separate from the media reservation ledger.

## Continuous concept film

Set `storyboard.renderStyle` to `continuous` and `storyboard.editPlan.visualMode` to `animated-concept`. This authored template requires a 30-second storyboard with five six-second `motion` scenes named `hook`, `scope`, `audit`, `revoke` and `cta`. It maintains an evolving geometric world instead of production screenshot or still-image planes; captured images remain claim/reference evidence. It is a conceptual explanation, not recorded application operation or a generic compiler for prose shot directions.

A-roll, B-roll, effects, voice, music and text are independently controlled layers with a saved layer manifest. The continuous renderer uses software GL (`swangle`) and single concurrency to address observed rendering instability, then checks actual encoded object stability as a blocking export gate. A successful render or this stability check does not certify full-motion creative quality or audible performance; final playback and review remain required.

## Feature concept film

The `feature-film` render style uses an authored, bounded 60-second plan with eleven timed beats: hook, sources, store, discover, connect, scope, audit, revoke, lineage, tools and CTA. Its feature plan maps 23 user-facing capability/offer categories to source-linked copy and grouped procedural mechanisms; coverage mapping does not establish live execution of those capabilities. Captures remain evidence references, while the production visuals use motion geometry and genuine brand vectors.

The template retains six independent layers and uses actual public brand fonts: Fraunces 600 for display and Manrope 400/600 for features and captions, with forest green, icy blue and sunset orange. It does not compile arbitrary storyboard prose into new mechanisms. Timing, scene identity and copy/evidence references are validated; final encoded playback, readable feature explanations and audible synchronization still require review. This capability description does not claim the new film has rendered or passed final QA.

## Tools and handoffs

The root checks `check_capabilities`, creates a saved brief with `create_project`, and calls `research_website`. It delegates the saved project ID to the script agent (`write_storyboard`), assets agent (`generate_assets`) and editing agent (`edit_video`, `verify_export`, `build_review_package`). Each tool reads stored inputs and writes the next artifact; children do not assume access to root tools or history.

The CLI calls the same stage implementations in order for a predictable vertical slice. It does not simulate an autonomous model conversation. `npm run dev` exposes the authored four-agent eve application, whose model-driven delegation requires the selected router's credentials.

Artifacts: brief, research/source ledger, storyboard, assets, editing/timeline, review and status. Files are written atomically with dependency hashes and a content-addressed revision history. Changed briefs, research or storyboards invalidate later artifacts. Explicit stage reruns also invalidate their previous result before starting, so a failed rerun cannot leave an old export marked current. Project locks prevent concurrent stage writes. `resume` skips completed stages whose artifacts/files remain valid. Missing, stale or failed required reviews retain the producer output and block automatic regeneration; inspect receipts and explicitly repair the affected stage. Other blocked stages can resume within their persisted limits. Raw artifact edits are rejected; use `update-brief` or a stage tool instead. This conservative dependency policy reruns downstream stages even for a budget-only brief revision. Provider requests use a hashed durable ledger: accepted assets reuse their result, pending Seedance jobs resume by task ID, and ambiguous POSTs require reconciliation rather than another charge. Project and media locks record the owning PID/start time. A crash-stale lock requires inspection and reconciliation before removal; resume does not automatically clear a lock or resubmit an ambiguous charge. Reservations are conservative limits, **not measured provider billing**.

## Current scope and limits

- Research captures up to four same-origin public pages with screenshots/text/CSS. It does not authenticate or execute a filmed product journey. Market conclusions are first-party hypotheses; independent competitor research remains to be added.
- UI scenes reuse actual research screenshots. Animated authenticated walkthrough capture is a next milestone.
- Seedance currently uses text-to-video; approved reference-conditioned image-to-video is a next milestone.
- Editing accepts visual assets, narration and music, produces responsive variants and checks actual export dimensions/duration/audio with ffprobe and decodes each entire export with FFmpeg. Fractional scene timing uses cumulative frame boundaries to avoid duration drift. Narration overruns and invalid caption timings block the edit.
- With `VIDEO_STUDIO_REVIEWER=twelvelabs`, every stage is independently reviewed and the final full-length audio/video proxy covers every requested variant in one sequential reel with original-time mappings. A handoff requires every required dimension >=4/5 and zero major/critical or missing-evidence findings. Review caps are two submissions/stage, eight/project and twelve minutes of review allowance; local proof reels avoid the provider image allowance charge. With the legacy Gemini route, final model review uses up to24 temporally selected frames against original evidence. For feature films, the same single request also includes the actual first-export MP4 (up to50MB) with its final soundtrack for timing, craft and model audio assessment. Provider video sampling is typically1fps and can miss brief glitches; this does not certify every frame, human listening, mastering or other aspect ratios. Asset rights and creative sign-off remain explicit live delivery gates. Live runs finish as `review-required`, not silently `delivered`.
- Budgets guard media submissions using caller-configured conservative per-operation cost estimates. Model-token and browser-compute costs are not metered by that ledger. Persistent stage/total/time limits and structural quality gates are enforced. Private S3-compatible snapshots and restore are implemented; SpaceFS is the preferred storage provider, with live compatibility still unverified. An autonomous scored revision scheduler and distributed job queue remain future work.
- This implementation is local-first. Native Remotion/Playwright dependencies stay external to eve bundling. Hosted media workers and deployment are separate work.

For setup and recovery steps, see [setup](docs/setup.md). Read [architecture](docs/architecture.md), [model routing](docs/model-routing.md). Proposed production features in the architecture are distinguished from this implemented vertical slice.

For key order, cloud setup and token limits, read [setup](docs/setup.md).

## Local model helper (draft only)

`node scripts/local-model/draft.mjs "<one-line brief>"` asks a local model server for a script outline and writes
`out/draft-<date>.md`. Point it at any Ollama-style server with `LOCAL_MODEL_URL` and `LOCAL_MODEL`; set
`LOCAL_MODEL_STUB=<file>` for an offline run. It sends nothing anywhere else.

## Output location

Generated media must live under `/tmp` (the pipeline refuses other output roots). Set `VIDEO_STUDIO_WORKSPACE` to a
directory under `/tmp` to choose where projects go.

Known limit: the default root `/tmp/video_studio` is shared. On a machine with other local users, create it yourself
with mode 0700 (or set `VIDEO_STUDIO_WORKSPACE` to a private directory under `/tmp`); the guard checks paths when it
resolves them and does not defend against another local user swapping a project directory for a symlink.

## Third-party licences

The MIT licence covers this repository only. Remotion has its own company licence, and commercial use may need a paid
licence (see [the architecture notes](docs/architecture.md) and <https://www.remotion.pro/license>). GSAP has its own
terms. Other dependencies carry their own licences; check each before you distribute or sell output.
