# Independent TwelveLabs review

TwelveLabs is an independent review service used by the existing four production agents, not a fifth producer. Research, script/storyboard, assets and editing retain their responsibilities. Set `TWELVELABS_API_KEY` and `VIDEO_STUDIO_REVIEWER=twelvelabs` to select it for live review. New live briefs persist the reviewer selection, so changing an environment default does not silently bypass their requirement. A configured key does not establish successful account access. The adapter is mock-tested and authenticated live calls completed across all four stages on 2026-10-10. The final editing receipt passes and matches current media/context; research remains blocked on pricing evidence. The script has a historical pass, and revised asset criteria remain live-unverified after their stage allowance was consumed. All eight raw reports and the ledger are archived beside the film at `~/Movies/video_studio/Willder-Motion-2026-10-10/TwelveLabs-review/index.html`. Successful API access is separate from a passing creative judgment.

When the brief requires TwelveLabs, missing credentials, invalid evidence, an API failure, an incomplete response or exhausted allowances block the handoff. Do not silently substitute another model, a fixture review or producer self-approval. Preserve the failure receipt and report the next required action.

## Evidence and handoffs

Review each of the four stages independently against its current source and artifact hashes. Research supplies real public or authorized captures, claim sources and access context. Script supplies the locked storyboard and actual reference/preview media, identifying anything not yet rendered. Assets supplies selected media, source rights, receipts and variant crops. Editing supplies actual encoded exports with sound and relevant precise-frame evidence. Images can establish visible composition; they cannot certify motion or soundtrack. A video submission does not establish authenticated product operation when its content is an illustration or public website demonstration.

The adapter uses the synchronous `/v1.3/analyze` endpoint, Pegasus1.6 by default, raw base64 video or one to twenty named images, `stream:false`, temperature zero and a JSON-schema response. Video and images cannot be combined in one request. Local file signatures, hashes, dimensions, durations and conservative encoded-request size bounds are checked before submission. Redirects are rejected; one invocation makes one HTTP request without retries. A successful response must finish with `stop` and contain parseable JSON; the stage reviewer must then validate that JSON against its strict review contract.

Every defect records its layer, severity, observed evidence and targeted repair; video findings should include timestamps, and combined-variant findings use the supplied time mapping. Acceptance requires every required dimension to score at least 4/5 and zero major/critical or missing-evidence findings. Inspect a model's specific allegation against exact media before acting. Preserve its raw report even when deterministic evidence contradicts a factual allegation. Repair only the failed layer: a caption/layout issue does not require regenerating accepted video or audio. Keep rejected cuts and all provider receipts, then review the repaired evidence afresh within the remaining allowances.

## Persisted limits and caching

The review policy permits at most two submissions per stage, eight per project, and twelve minutes of review allowance per project. Video consumes its submitted duration; direct image requests conservatively reserve five minutes per image (the documented Free-plan quota). Production stages use local video proof reels. Multiple final variants share one complete sequential reel, with exact original-time mappings, so the second submission remains available for a repair. Persist reservations, submissions, status, media hashes and usage before/after the request; a crash or ambiguous transport failure must not erase consumption. These review allowances are separate from production-stage invocation limits and media-spend reservations. Before repairing, ensure both the repair and fresh independent review fit all remaining limits.

Cache decisions against the complete review context: reviewer/model, prompt/schema, artifact/dependency hashes and submitted media hashes. Reuse an accepted receipt only for unchanged evidence and context. Persist failures and ambiguous submissions; do not automatically retry them or switch providers. The same failed or ambiguous hash cannot be resubmitted by this implementation; investigate the failure receipt. A changed artifact, prompt/schema or context requires a new hash and still consumes an allowance. Never reset counters or create a replacement project to evade a limit. A new user-authorized cut needs an explicit parent-linked scope and new bounded allowances, preserving the earlier project.

## Final acceptance

The final reviewer addresses seven viewer criteria: use intent, positioning, emotion, craft, brand voice, CTA and share potential. Record observations separately from inference and anything not established. Emotion/shareability cannot be guaranteed by a model verdict, and product/market claims still require sources.

Deterministic checks remain mandatory: exact dimensions and duration, full decode, font loading, readable glyph/caption bounds, frame-specific continuity/access-state checks, and final AAC loudness/true-peak/tail measurements. Normal-rate muted playback verifies playback behavior; it is not human listening. Technical success alone does not establish cinematic quality. Resolve critical/major defects before delivery, or report the blocked result when allowances are exhausted.

## Existing-project CLI

Review an existing stage with:

```sh
npm run crew -- review-stage PROJECT STAGE
```

`STAGE` is `research`, `script`, `assets` or `editing`. It reviews existing canonical evidence and saves a separate persisted review receipt. It must not silently rewrite a canonical artifact or change its gate. A stage handoff uses the explicit production acceptance workflow after checking the independent receipt. This sidecar command preserves old canonical gates, including a blocked historical gate. A fresh production stage uses `saveStageArtifact` under its stage lock to attach and enforce current receipts.

## Interpreting live reports

Inspect the raw judgment against actual stage evidence before requesting a film repair. In the first live reports, the reviewer sometimes treated an empty transcript as absent audio despite encoded instrumental music, and assessed brand fidelity from asset-identification slates rather than the production frame. A planning board or audio asset reel must be judged within its stated purpose. Verify specific allegations with the original media, exact-frame evidence and decoded audio measurements; preserve the report and record any contradiction. Unsupported allegations do not authorize automatic regeneration or a new cut.

## Primary API references

- [Synchronous analysis](https://docs.twelvelabs.io/v1.3/api-reference/analyze-videos/analyze)
- [Exact image input fields](https://github.com/twelvelabs-io/twelvelabs-python/blob/main/src/twelvelabs/types/analyze_image_input.py)
- [Structured response format](https://github.com/twelvelabs-io/twelvelabs-python/blob/main/src/twelvelabs/types/sync_response_format.py)

The local adapter is intentionally narrower than the provider's overall capabilities. It does not upload/index media, poll asynchronous jobs or grant a production budget.

## Reviewer calibration limits

The first live asset reports incorrectly demanded final motion from an audio-only procedural asset pack, even after a scope instruction. The current asset rubric explicitly scores declared asset coverage, provenance, media integrity, audio coverage and brand inputs. Those revised criteria have regression tests but have not received a third live call: the two-call stage cap remains enforced. Prior reports are retained as historical outputs, not rewritten as passes. Storyboard prompt corrections also change its context hash; older passes remain historical rather than automatically accepting new context.
