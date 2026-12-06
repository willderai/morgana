import { resolveTextModel } from "../../lib/text-router.js";
import { defineAgent, defineDynamic } from "eve";

export default defineAgent({
  limits: {maxInputTokensPerSession:40_000,maxOutputTokensPerSession:8_000,sessionTimeoutMs:20*60*1000},
  description: "Write the campaign script and executable storyboard from the research dossier.",
  model: defineDynamic({
    events: {
      "step.started": () => ({model:resolveTextModel("script")}),
    },
  }),
});
