import { z } from 'zod';
import {editPlanSchema} from './edit-plan.js';
import {featurePlanSchema} from './feature-plan.js';
import {motionPromoPlanSchema} from './motion-promo-plan.js';
import {premiumPlanSchema} from './premium-plan.js';
import {brandMotionPlanSchema} from './brand-motion-plan.js';

export const briefSchema = z.object({
  productUrl: z.url(),
  goal: z.string().min(1).max(2000),
  audience: z.string().max(1000).optional(),
  videoType: z.enum(['demo', 'explainer', 'walkthrough', 'motion', 'ad']).default('demo'),
  durationSeconds: z.number().min(2).max(300).default(30),
  fps: z.number().int().min(15).max(60).default(30),
  variants: z.array(z.object({width: z.number().int().min(240).max(3840).refine(v=>v%2===0,'Width must be even'), height: z.number().int().min(240).max(3840).refine(v=>v%2===0,'Height must be even')})).min(1).max(3),
  language: z.string().min(2).max(30).default('en'),
  cta: z.string().max(500).optional(),
  voiceSettings: z.object({
    stability: z.number().finite().min(0).max(1).optional(),
    similarity_boost: z.number().finite().min(0).max(1).optional(),
    style: z.number().finite().min(0).max(1).optional(),
    use_speaker_boost: z.boolean().optional(),
    speed: z.number().finite().min(0.7).max(1.2).optional(),
  }).strict().optional(),
  music: z.boolean().default(true),
  musicPrompt: z.string().max(2000).optional(),
  maxProductionSpendUsd: z.number().finite().min(0).max(10000).default(0),
  mode: z.enum(['offline', 'live']).default('offline'),
  reviewer: z.enum(['twelvelabs','gemini']).optional(),
  loopPolicy: z.object({
    maxStageAttempts:z.object({research:z.number().int().min(1).max(10).optional(),script:z.number().int().min(1).max(10).optional(),assets:z.number().int().min(1).max(30).optional(),editing:z.number().int().min(1).max(10).optional(),review:z.number().int().min(1).max(10).optional()}).optional(),
    maxTotalInvocations:z.number().int().min(1).max(100).optional(),
    maxElapsedMinutes:z.number().min(1).max(1440).optional(),
  }).optional(),
  contextPolicy:z.object({maxPromptCharacters:z.number().int().min(2000).max(32000).optional(),maxOutputTokens:z.number().int().min(256).max(8192).optional()}).optional(),
});
export type Brief = z.infer<typeof briefSchema>;

export const sceneSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  kind: z.enum(['ui', 'motion', 'image', 'generated_video']),
  durationSeconds: z.number().positive(),
  headline: z.string().min(1).max(160),
  actionText: z.string().max(160).optional(),
  narration: z.string().max(2000),
  narrationOffsetSeconds: z.number().min(0).max(15).optional(),
  narrationWindowSeconds: z.number().positive().max(90).optional(),
  visualDescription: z.string().min(1).max(3000),
  claimIds: z.array(z.string()),
  sourceIds: z.array(z.string()),
  sourcePath: z.string().optional(),
});
export const storyboardSchema = z.object({
  audioMode: z.enum(['narrated','music-only']).optional(),
  renderStyle: z.enum(['standard','campaign','renaissance','continuous','feature-film','premium-film','promo-film','hype-film','motion-promo','brand-motion']).optional(),
  brandPlan: brandMotionPlanSchema.optional(),
  premiumPlan: premiumPlanSchema.optional(),
  motionPlan: motionPromoPlanSchema.optional(),
  revision: z.number().int().min(1).max(5).optional(),
  featurePlan: featurePlanSchema.optional(),
  editPlan: editPlanSchema.optional(),
  title: z.string().min(1),
  audience: z.string(),
  promise: z.string(),
  cta: z.string(),
  evidenceMode: z.enum(['fixture', 'observed']),
  brand: z.object({primaryColor:z.string(),backgroundColor:z.string(),textColor:z.string(),fontFamily:z.string()}),
  scenes: z.array(sceneSchema).min(1).max(30),
});
export type Storyboard = z.infer<typeof storyboardSchema>;
