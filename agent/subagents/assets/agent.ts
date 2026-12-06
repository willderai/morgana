import { resolveTextModel } from "../../lib/text-router.js";
import { defineAgent, defineDynamic } from "eve";

export default defineAgent({
  limits: {maxInputTokensPerSession:40_000,maxOutputTokensPerSession:8_000,sessionTimeoutMs:20*60*1000},
  description: "Capture or generate the approved visual and audio assets with provenance and shot-level checks.",
  model: defineDynamic({
    events: {
      "step.started": () => ({model:resolveTextModel("assets")}),
    },
  }),
});
