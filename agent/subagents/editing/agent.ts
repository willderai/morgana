import { resolveTextModel } from "../../lib/text-router.js";
import { defineAgent, defineDynamic } from "eve";

export default defineAgent({
  limits: {maxInputTokensPerSession:40_000,maxOutputTokensPerSession:8_000,sessionTimeoutMs:20*60*1000},
  build: { externalDependencies: ["playwright-core", "@remotion/bundler", "@remotion/renderer"] },
  description: "Assemble, finish, review and export requested video variants from accepted assets.",
  model: defineDynamic({
    events: {
      "step.started": () => ({model:resolveTextModel("editing")}),
    },
  }),
});
