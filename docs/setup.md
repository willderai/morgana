# Local setup and recovery

## Verify without credentials

Use Node 24, then `npm ci`. Install FFmpeg/ffprobe and have Chromium available. On this Mac, the renderer automatically selects installed Google Chrome; on other systems Remotion manages its browser. `REMOTION_BROWSER_EXECUTABLE` is an optional explicit override.

```sh
npm run crew -- doctor
npm run typecheck
npm test
npm run demo
npm run crew -- run examples/offline-ad.json
npm run crew -- review-package <projectId>
```

Doctor reports configuration presence, binary readiness, browser selection and missing requirements without printing tokens. It does not probe provider accounts or authorize spending. The offline demo writes actual MP4s but uses fictional evidence, generated fixture SVGs, silent audio and script-preview captions. It costs no provider credits.

The five supported video types have distinct offline copy. The ad example also checks 24 fps and larger portrait/landscape exports. `review-package` reads validated completed artifacts, verifies the MP4 hashes and copies them into an immutable local HTML snapshot. Open its returned `index.html` path to compare scene copy, source evidence, technical checks and sample-review limitations while playing both variants. No remote assets or scripts load automatically. Later stage reruns retain these snapshots as historical review copies.

The returned project ID identifies `/tmp/video_studio/<projectId>`. It contains stage JSON, hash/dependency metadata, revision history, media ledger, editable timeline, exports and QA. Copy wanted artifacts to durable storage: `/tmp` is temporary.

## Configure live work later

Copy `.env.example` to `.env` and fill only the services being used. CLI commands automatically load `.env` at process startup; restart an eve dev process after changing its environment.

The template now selects `VIDEO_STUDIO_AI_PROVIDER=openrouter` for the current trial. Fill `OPENROUTER_API_KEY` for all four agents' Gemini calls, Nano Banana images, ElevenLabs narration and Seedance video. Narration also needs `OPENROUTER_VOICE_ID` (or `ELEVENLABS_VOICE_ID` as fallback). Optional media overrides are `OPENROUTER_IMAGE_MODEL`, `OPENROUTER_VIDEO_MODEL`, and `OPENROUTER_VOICE_MODEL`, using OpenRouter model IDs. `CREW_*_MODEL` retains the selected Gemini role models. Music and forced alignment still require a direct `ELEVENLABS_API_KEY`; OpenRouter speech-to-text has not been substituted for forced alignment. Browserless and cloud storage remain separate.

Run `npm run crew -- openrouter-check` to fetch public model catalogs and authenticate the configured key using metadata GETs. It submits no generation requests and reports no secrets or account details. A catalog listing and valid key do not establish successful generation, sufficient credits or voice entitlement. Offline fixtures and mock-provider tests remain available without a key.

For lower-cost video drafts, set `OPENROUTER_VIDEO_MODEL=x-ai/grok-imagine-video-1.5-lite` and `OPENROUTER_VIDEO_RESOLUTION=480p`. The adapter accepts 4–15 seconds for this model. [OpenRouter currently lists $0.02/second at 480p](https://openrouter.ai/x-ai/grok-imagine-video-1.5-lite), so a four-second text-only draft is approximately $0.08 before account-specific fees; this is pricing guidance, not a billing guarantee. Set a conservative video reservation separately. Seedance remains available through the model override for approved shots. Real captured UI and deterministic Remotion graphics usually need no generated-video API call.

If `VIDEO_STUDIO_AI_PROVIDER` is omitted, existing installations retain `gateway` behavior. Set it explicitly to `gateway` for the original Gateway text and direct Google/ElevenLabs/Runway media paths. Switching providers/models does not silently replace matching accepted or unresolved paid media requests: cached accepted files are reused and pending operations retain their saved request/provider/model. Keep previous route keys until outstanding jobs are reconciled. Multiple historical matching routes block for reconciliation. A deliberate replacement requires a creative input revision and scoped budget; changing only an environment variable is not a regeneration command.

| Capability | Configuration |
| --- | --- |
| Public page research | Selected router key (`OPENROUTER_API_KEY` or `AI_GATEWAY_API_KEY`), `BROWSERLESS_TOKEN`; optionally a secure `BROWSERLESS_WS_ENDPOINT` with its token query already configured |
| Script and visual review | Selected router key; model override variables are optional |
| Nano Banana images | OpenRouter: `OPENROUTER_API_KEY`; original route: `GOOGLE_API_KEY` or `GEMINI_API_KEY` |
| Seedance video | OpenRouter: `OPENROUTER_API_KEY`; original route: `RUNWAY_API_KEY` or `RUNWAYML_API_SECRET` |
| Voice | OpenRouter: `OPENROUTER_API_KEY` and `OPENROUTER_VOICE_ID` (fallback `ELEVENLABS_VOICE_ID`); original route: `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` |
| Music/alignment | Direct `ELEVENLABS_API_KEY` for either routing choice |
| Paid media reservations | Positive conservative `VIDEO_STUDIO_<IMAGE|VIDEO|VOICE|MUSIC|ALIGNMENT>_MAX_COST_USD` estimates for selected operations and an explicit project `maxProductionSpendUsd` |

Blank alias variables do not mask a populated alternate key. Defaults resolve model IDs when optional model overrides are blank. Estimates are user-configured upper bounds per operation; refresh them against account pricing and output size/duration before paid work. Model token and browser compute costs are outside this media ledger.

The example live brief targets `https://example.com` and defaults to a zero media budget. Add configured keys when available; change the brief's budget only when you intend to authorize paid assets.

```sh
npm run crew -- run examples/live-example.json
npm run crew -- status <projectId>
npm run crew -- resume <projectId>
```

A blocked run retains its project ID. After keys are configured, `resume` continues that same project. `update-brief <projectId> <brief.json>` validates a full brief revision, retains history, and invalidates later stages; invalid revisions leave existing artifacts intact. Budget-only revisions also invalidate later stages under the current conservative dependency policy, but the media ledger and reservation history remain.

CLI exit codes: 0 success/diagnostic, 1 failed invocation or stage, 2 blocked pipeline/stage. A live result `review-required` indicates sampled visual checks passed; full-motion/audio/rights sign-off is still required.

## Retry and inspect

- `resume` reuses valid completed stage artifacts. Pending/blocked assets are retried from their existing provider task IDs; completed assets are not submitted again.
- `stage <projectId> <stage>` deliberately reruns one stage. Its previous result and all later artifact pointers are invalidated first; prior JSON is retained under `history`.
- Failed/canceled Seedance jobs are terminal. Inspect them and decide on a changed/replacement request; repeated retries do not create another charge.
- Ambiguous submissions stay reserved and require provider-history reconciliation. Neither resume nor setup automatically deletes their operation record.
- Missing cached paid outputs produce a failure instead of a new POST. Restore the file or reconcile the provider receipt. A corrupted export can be rebuilt from accepted assets without creating new media assets.
- Modified accepted media or missing/invalid artifact integrity metadata stops resume before new submissions. Restore the accepted file/metadata or explicitly reconcile the damaged stage. Removing metadata does not bypass validation.
- A `project.lock` or `media-ledger.lock` records the owning PID/start time. Confirm that process/job is no longer running, inspect the saved ledger for pending/ambiguous charges, and only then remove the stale lock. The prototype intentionally provides no automatic lock-clearing command.
- Editing validates narration duration and caption timing before rendering. Shorter-than-one-frame shots fail; fractional shot durations use cumulative frame boundaries. ffprobe checks streams and FFmpeg decodes the entire file.
- Malformed provider responses are not accepted as completed media. Container signatures and alignment shapes/timings are checked locally; full decoding remains part of editing QA. Sampled model review uses the editing model route and skips model calls when technical QA already failed.
- ElevenLabs whitespace separator tokens are omitted from aligned words. Successful alignment JSON is saved before local parsing, so a parser repair can revalidate the saved response without another paid POST. Lost responses remain reserved and blocked; the internal explicit replacement option requires recorded reason/evidence and a new reservation, and is not an automatic crew retry.
- With live alignment, editing schedules each scene's existing narration at its locked visual start and shifts its captions alongside it. A transcript mismatch or per-scene speech overrun blocks rendering. The scheduled WAV is a local derivative; original provider media and receipts are preserved.
- OpenRouter visual review requests low reasoning effort within the existing output cap. This preserves space for structured findings; it does not guarantee a response or retry a failed call automatically. Review failures consume their saved stage attempt.

Browserless's hosted network protection must be configured for hostile targets. Local URL/DNS screening is defense in depth, not a remote egress guarantee. Current research covers public pages/screenshots; authenticated animated walkthroughs remain a separate implementation milestone.


## Fill credentials in this order

1. For the current OpenRouter trial: `VIDEO_STUDIO_AI_PROVIDER=openrouter`, `OPENROUTER_API_KEY` from [OpenRouter setup](https://openrouter.ai/docs/quickstart). This routes crew text, image, voice and video requests through OpenRouter. Set a narration voice ID as described above. For the original routing choice instead, set `VIDEO_STUDIO_AI_PROVIDER=gateway` and `AI_GATEWAY_API_KEY` from [Vercel AI Gateway](https://vercel.com/docs/ai-gateway/authentication-and-byok).
2. `BROWSERLESS_TOKEN`: [Browserless connection documentation](https://docs.browserless.io/overview/connection-urls). Keep the supplied secure endpoint unless your account requires another region. The first two keys unlock website research and scripting.
3. Private artifact storage (optional while testing locally): SpaceFS is the preferred provider; no Cloudflare account is required. Set `VIDEO_STUDIO_S3_ENDPOINT=https://s3sdk.spacefs.com`, `VIDEO_STUDIO_S3_BUCKET` to the Space drive name, and `VIDEO_STUDIO_S3_ACCESS_KEY_ID` / `VIDEO_STUDIO_S3_SECRET_ACCESS_KEY` to a drive-scoped key from the [SpaceFS access-key setup](https://docs.spacefs.com/start/access-keys.md). `VIDEO_STUDIO_S3_PREFIX` has a default. These settings target its documented S3 interface; live upload/conditional-write/restore compatibility must be verified before relying on it. Confirm API access under your chosen plan before purchasing an annual subscription.
4. `ELEVENLABS_API_KEY`: direct music and forced alignment, including alignment of OpenRouter narration. For the original routing choice, also use `ELEVENLABS_VOICE_ID` for direct narration. Voice IDs are configuration identifiers, not separate secret keys. See [ElevenLabs API setup](https://elevenlabs.io/docs/eleven-api/guides/cookbooks/forced-alignment).
5. Original routing choice only: `GOOGLE_API_KEY` (or `GEMINI_API_KEY`), a [Google AI Studio key](https://ai.google.dev/gemini-api/docs/api-key) for Nano Banana images. OpenRouter images do not need it.
6. Original routing choice only: `RUNWAY_API_KEY` (or `RUNWAYML_API_SECRET`), from [Runway developer setup](https://docs.dev.runwayml.com/guides/setup/) for Seedance video. OpenRouter video does not need it.

Use the project's `.env.example` as the template. Also fill positive media cost estimates for the operations you select and an explicit project media budget before enabling paid generation. Local Playwright, FFmpeg and Remotion rendering do not require API keys in this setup. Run `npm run crew -- doctor` after each group; it reports presence/readiness, not verified entitlement.

## Private cloud artifacts

The adapter implements S3-compatible immutable snapshots, tested with an injected mock client. Live SpaceFS account access has not been verified. SpaceFS mounts, forks and distributed coordination are not integrated. A local scratch working copy remains necessary for Playwright, Remotion and FFmpeg; the current adapter uses cloud object storage for durable checkpoints rather than a mounted concurrent filesystem. Keep cloud checkpoints disabled until live storage verification succeeds. Local credential-free fixtures do not require any cloud subscription.

```sh
npm run crew -- cloud-sync <projectId>
# Save the returned immutable manifestKey.
npm run crew -- cloud-restore <projectId> <manifestKey>
npm run crew -- resume <projectId>
```

Restore requires an empty local project directory; it refuses to overwrite an existing one. To restore elsewhere, set `VIDEO_STUDIO_WORKSPACE` to another scratch root, retain the same project ID, and use the saved manifest key. Files are verified before publication, paths and artifact metadata are rehydrated, and provider request keys/receipts are preserved so relocation does not cause replacement submissions. Pending/ambiguous provider tasks and loop counts survive restoration.

Set `VIDEO_STUDIO_CLOUD_CHECKPOINTS=1` after storage credentials are ready. The CLI checkpoints before production and after each executed stage/final status. Storage failure blocks advancement while preserving accepted local outputs; `resume` retries storage and reuses completed production stages. The eve root has `sync_project_cloud` and `restore_project_cloud` tools; instructions require saving after each accepted handoff. Cloud credentials, lock files and rebuildable browser/render bundles are excluded from snapshots. There is one local writer per project; multiple hosts require a future distributed coordination layer.

## Enforced loops and context

For the Willder campaign template, lock `renderStyle: "campaign"` in the accepted storyboard before editing. This selects `video/campaign.ts`; the standard renderer remains the default for existing demo/walkthrough storyboards. The campaign template currently uses the five semantic scene IDs `hook`, `scope`, `audit`, `revoke`, and `cta`. Its exact access-control diagrams are Willder-specific and must be adapted before using this template for an unrelated product. The provider script schema does not currently choose a render template automatically.

The campaign compositor accepts genuine per-scene images with `source: "captured-site-asset"` or `"website-screenshot"`. Responsive captures use `provenance.variant` (`landscape`/`portrait`). Image planes transition into separately labelled conceptual graphics; public marketing panels must not be described as authenticated app operation. Real brand SVGs use `source: "brand-site-asset"` and IDs `brand-mark` / `brand-wordmark`.

Optional `brief.voiceSettings` supports `stability`, `similarity_boost`, `style` (0–1), `use_speaker_boost` (boolean), and `speed` (0.7–1.2). Supplying this field explicitly selects direct ElevenLabs voice, which supports these settings, and requires `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID`; it does not fall back to OpenRouter. Omitting it preserves existing routing. For the energetic trial we used stability 0.35, similarity 0.75, style 0.15, boost enabled and speed 1.06. Tone still requires listening review. `musicPrompt` describes the desired build, reveal and resolution; exact musical timing is not guaranteed by a text prompt.

Live script/review prompts read `config/creative-principles.json` and optional `config/reference-library.json` under the project root (`VIDEO_STUDIO_PROJECT_ROOT` or current directory). Guidance is capped at 3,500 serialized characters, uses at most three inspected references, and excludes full videos and unrelated reference product claims. `selectedReferenceIds` chooses the intended craft contrasts. Invalid JSON fails clearly; offline runs skip this retrieval. The full library retains sources, sampling limits and psychology hypotheses. This is reference retrieval, not model training. See [the study](video-agent-research.md).

`reuseMedia` in `agent/lib/reuse-media.ts` copies completed, hash-verified media from a previous local project with original operation provenance and zero new reservation. Accept the returned assets through the usual locked assets stage. A layout or timing repair reuses these files; it does not regenerate narration, music or backplates. Reused local files still need the normal rights review.

`review-package` also works when exports are accepted but the review stage is blocked without a review artifact. The snapshot explicitly says that sampled approval is absent; it does not create an approval, change project status, or consume another production attempt.

- Per-project invocation limits: research 2, script 2, assets 12 including pending-job polls, editing 3, review 2; maximum 21 total. Counts are persisted before work and include failed/blocked calls. Skipped completed stages consume no new invocation.
- New stage invocations stop 20 minutes after the first stage starts. A running operation has its own timeout and may finish after this window. Missing-key capability checks do not begin the stage window. Brief changes do not reset counts or the start time; explicit `brief.loopPolicy` changes can increase limits within schema bounds.
- Quality gates are enforced by every production CLI/tool writer, and reused artifacts are rechecked against current inputs. Failed gates retain their defect owner and block downstream use. See [quality gates](quality-gates.md).
- Production prompts are capped at 24,000 serialized payload characters and requested output at 4,096 tokens per model call. `brief.contextPolicy` provides bounded overrides. Source excerpts are clipped, repeated CSS tokens deduplicated, and normalized claims carried once with IDs. Full evidence remains in saved artifacts. Image tokens and fixed system instructions are separate from the text-character guard.
- Tool handoffs default to summaries capped at 2,000 characters. `read_project` supports bounded excerpts rather than returning the whole artifact. Agents pass IDs and references, not a full transcript.
- The eve root uses a 40,000-input/8,000-output session token window and a 20-minute lifetime; children inherit quota and have the same upper bounds. Framework token checks use provider-reported usage after a call, so the crossing call can finish. Production `generateText` calls inside tools are separate from that harness quota; their per-call caps, persistent stage counts, and recorded `modelUsage` provide separate controls. These controls do not establish a single exact project-dollar ceiling for Gateway/browser compute.

Cloud storage makes artifacts durable. Token savings come from bounded retrieval, canonical references, artifact reuse and avoiding repeated production/model work; moving unchanged giant prompts into a bucket alone would not reduce tokens.

The separate `renderStyle: "renaissance"` selects `video/renaissance.ts` for the same Willder scene IDs. It uses original textured panel expansion, forest dawn, serif hierarchy and architectural ink transitions, while containing real site imagery within safe margins. Optional public-domain artwork uses `source: "museum-open-access"` and must retain the exact museum image URL, licensing evidence and hash in provenance. Artwork supplies atmosphere; it never proves product behavior. The voice, aligned captions, music and `cut-accents` track are reused from accepted assets. This is an authored Willder template, not an automatic generic cinematic director.

For layered Renaissance edits, an optional typed `storyboard.editPlan` carries absolute frame cues for A-roll, B-roll, effects, voice, music and text. `agent/lib/edit-plan.ts` checks master duration/frame rate, source references, crop bounds, supported treatments and genuine proof holds before staging/rendering. `createWillderEditPlan` is an explicitly authored five-scene template; the generic script provider currently returns descriptive beat plans and does not automatically compile that template. `soloLayer` isolates each track for local previews. Preview stems are QA derivatives; they do not establish audible quality. The renderer selects accepted B-roll intervals explicitly, distinguishes concept from public site proof, schedules voice once, and ducks music against the shifted word alignment.
