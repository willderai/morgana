import { createGateway } from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
export type CrewRole='research'|'script'|'assets'|'editing';
export const defaultTextModels:Record<CrewRole,string>={research:'google/gemini-3.8-flash',script:'google/gemini-3.1-pro-preview',assets:'google/gemini-3.8-flash',editing:'google/gemini-3.1-pro-preview'};
export function textProvider(env:NodeJS.ProcessEnv=process.env):'gateway'|'openrouter'{
 const provider=env.VIDEO_STUDIO_AI_PROVIDER?.trim()||'gateway';
 if(provider!=='gateway'&&provider!=='openrouter')throw new Error('VIDEO_STUDIO_AI_PROVIDER must be gateway or openrouter');
 return provider;
}
export function textModelId(role:CrewRole,env:NodeJS.ProcessEnv=process.env):string{return env[`CREW_${role.toUpperCase()}_MODEL`]?.trim()||defaultTextModels[role];}
export function assertTextCredentials(env:NodeJS.ProcessEnv=process.env):void{
 if(textProvider(env)==='openrouter'){if(!env.OPENROUTER_API_KEY?.trim())throw new Error('OPENROUTER_API_KEY is required for OpenRouter text generation');}
 else if(!env.AI_GATEWAY_API_KEY?.trim()&&!env.VERCEL_OIDC_TOKEN?.trim())throw new Error('AI_GATEWAY_API_KEY or VERCEL_OIDC_TOKEN is required for Gateway text generation');
}
/** No catalog guessing or model substitution: overrides use IDs native to the selected router. */
export function resolveTextModel(role:CrewRole,env:NodeJS.ProcessEnv=process.env,options:{fetch?:typeof fetch}={}){
 assertTextCredentials(env);const id=textModelId(role,env);
 if(textProvider(env)==='openrouter')return createOpenRouter({apiKey:env.OPENROUTER_API_KEY!.trim(),fetch:options.fetch})(id);
 return createGateway({apiKey:env.AI_GATEWAY_API_KEY?.trim(),fetch:options.fetch})(id);
}
