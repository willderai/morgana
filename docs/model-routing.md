# Model routing

Updated October 7, 2026. Agent routes below are authored in eve configurations. Media HTTP adapters are implemented with mocked-request validation; live access remains unverified. Model IDs are checked against current official catalogs; actual account entitlement and model calls remain untested.

| Stage / agent | Default gateway model | Responsibility |
| --- | --- | --- |
| 1. Market/product research (root) | `google/gemini-3.8-flash` | Market, alternatives, product, pricing, audience and brand evidence; lightweight pipeline coordination. |
| 2. Script / storyboard | `google/gemini-3.1-pro-preview` | Positioning, narrative, copy, timecoded shot plan and final creative review. |
| 3. Assets generation | `google/gemini-3.8-flash` | Browser capture and image/video/audio provider job routing, asset acceptance and provenance. |
| 4. Editing | `google/gemini-3.1-pro-preview` | Composition, pacing, mix, variants, final-file checks and delivery package. |

These are initial recommended routes, not a universal model ranking. Pro is preview; evaluate on reference campaigns and configure explicit replacements. Keep each session on one model. Final review is shared among existing stages: research checks factual claims, script checks creative intent, editing measures and inspects exported media. There is no separate QA or producer agent.

Override defaults with CREW_RESEARCH_MODEL, CREW_SCRIPT_MODEL, CREW_ASSETS_MODEL and CREW_EDITING_MODEL. Eve resolves them at session start. Unavailable models fail rather than silently switching. Gateway selection does not enable full-video input automatically. The current review tool samples exported scene frames.

| Task | Proposed route | Routing rule |
| --- | --- | --- |
| Browser interaction | Browserless hosted Chromium + Playwright | Navigate, extract rendered DOM/CSS, capture screenshots and replay scoped demo journeys. Gemini receives evidence; it does not replace the browser. |
| Website/frame/video understanding | Gemini 3.8 Flash (`gemini-3.8-flash`) | Use with browser evidence; escalate only ambiguous high-impact judgments to Pro. |
| Image generation/editing | Nano Banana 2.1 (`gemini-nano-banana-2.1`) | Draft style frames, illustrations and shot references; use Nano Banana Pro (`gemini-3-pro-image`) for difficult final art. |
| Generated video | Seedance 2.5 through Runway (`seedance2_5`) | Generate conceptual shots from accepted references. BytePlus is an alternative adapter; its deployment IDs/access must be resolved from the account catalog. |
| Explanatory narration | ElevenLabs (`eleven_multilingual_v2`) | Start with clear, consistent narration; audition voice and pronunciation. |
| Expressive ad narration | ElevenLabs (`eleven_v4`) | Use when direction requires emotional performance; check consistency. |
| Music | ElevenLabs (`music_v2_5`) | Generate an instrumental bed from mood/duration/section plan; verify usage terms for the account and campaign. |
| Captions | ElevenLabs forced alignment | Align the actual accepted narration; no model selection needed for this endpoint. |
| Exact typography, logos, product UI and final assembly | Playwright capture + Remotion | Real UI or deterministic overlays; preserve exact claims and branding. |
| File/audio measurements | FFmpeg/ffprobe | Measure real exports independently of subjective model review. |

The assets agent compiles each approved shot into the appropriate task: UI capture, deterministic motion, image asset or generated clip. Reference art is supported, but Seedance currently uses text-to-video. Reference-conditioned image-to-video is a future adapter enhancement. Generate narration before locking scene timing; align speech and prepare music; editing fits the final timeline and mixes the soundtrack. Cache accepted outputs. Preserve request IDs, model/version, inputs, cost and provenance. Retry a rejected asset at most within the project budget; poll existing asynchronous jobs rather than submitting again on timeout. No escalation can bypass a spend reservation or increase the locked budget.

Sources: [Gemini catalog](https://ai.google.dev/gemini-api/docs/models), [Nano Banana](https://ai.google.dev/gemini-api/docs/image-generation), [video understanding](https://ai.google.dev/gemini-api/docs/video-understanding), [Gateway Pro ID](https://vercel.com/ai-gateway/models/gemini-3.1-pro-preview), [Gateway Flash](https://vercel.com/ai-gateway/models/gemini-3.8-flash), [Runway models](https://docs.dev.runwayml.com/guides/models/), [ElevenLabs models](https://elevenlabs.io/docs/overview/models), [ElevenLabs music](https://elevenlabs.io/docs/api-reference/music/compose).


Browserless connection design: keep its token server-side, connect Playwright to the documented regional CDP endpoint, isolate each project/session, and close contexts/connections after use. Browserless session replay is an inspection artifact; validate a dedicated video capture path for frame pacing, resolution and export quality before treating replay as final production footage. Use local Playwright for development and explicit supported capture methods in hosted sessions.

Browserless references: [Playwright connection](https://docs.browserless.io/overview/getting-started/connect-playwright), [WebM screen recording](https://docs.browserless.io/baas/monitor-sessions/screen-recording). Use the recording API for downloadable footage and benchmark it against delivery requirements.
