import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolveRenderBrowser } from './render-runtime.js';
const exec = promisify(execFile);
const configured=(value:string|undefined)=>Boolean(value?.trim());
export function describeConfiguration(env:NodeJS.ProcessEnv=process.env) {
  const keys=['AI_GATEWAY_API_KEY','OPENROUTER_API_KEY','BROWSERLESS_TOKEN','ELEVENLABS_API_KEY','GOOGLE_API_KEY','GEMINI_API_KEY','RUNWAY_API_KEY','RUNWAYML_API_SECRET','TWELVELABS_API_KEY'];
  const credentials=Object.fromEntries(keys.map(key=>[key,configured(env[key])]));
  const reviewer=env.VIDEO_STUDIO_REVIEWER?.trim()||'gemini';
  const reviewerValid=['gemini','twelvelabs'].includes(reviewer);
  const provider=env.VIDEO_STUDIO_AI_PROVIDER?.trim()||'gateway';
  const providerValid=['gateway','openrouter'].includes(provider);
  const openrouter=provider==='openrouter';
  const modelKey=openrouter?'OPENROUTER_API_KEY':'AI_GATEWAY_API_KEY';
  let endpointToken=false,endpointValid=true;
  try {const endpoint=new URL(env.BROWSERLESS_WS_ENDPOINT?.trim()||'wss://production-sfo.browserless.io');endpointValid=endpoint.protocol==='wss:'&&!endpoint.username&&!endpoint.password;endpointToken=configured(endpoint.searchParams.get('token')??undefined);}catch{endpointValid=false;}
  const browserConfigured=endpointValid&&(credentials.BROWSERLESS_TOKEN||endpointToken);
  const modelConfigured=providerValid&&Boolean(credentials[modelKey]||(!openrouter&&configured(env.VERCEL_OIDC_TOKEN)));
  const estimates=Object.fromEntries(['IMAGE','VIDEO','VOICE','MUSIC','ALIGNMENT'].map(kind=>{
    const value=Number(env[`VIDEO_STUDIO_${kind}_MAX_COST_USD`]);return [kind.toLowerCase(),Number.isFinite(value)&&value>0];
  }));
  const researchMissing=[...(!providerValid?['VIDEO_STUDIO_AI_PROVIDER must be gateway or openrouter']:[]),...(!modelConfigured?[modelKey]:[]),...(!browserConfigured?['Browserless token and valid wss endpoint']:[])];
  let cloudEndpointValid=false;
  try {const url=new URL(env.VIDEO_STUDIO_S3_ENDPOINT??'');cloudEndpointValid=url.protocol==='https:'&&!url.username&&!url.password;}catch{}
  const cloudReady=cloudEndpointValid&&['VIDEO_STUDIO_S3_BUCKET','VIDEO_STUDIO_S3_ACCESS_KEY_ID','VIDEO_STUDIO_S3_SECRET_ACCESS_KEY'].every(key=>configured(env[key]));
  const mediaKey=openrouter?'OPENROUTER_API_KEY':'ELEVENLABS_API_KEY';
  const voiceConfigured=openrouter?configured(env.OPENROUTER_VOICE_ID)||configured(env.ELEVENLABS_VOICE_ID):configured(env.ELEVENLABS_VOICE_ID);
  const reviewerReady=reviewerValid&&(reviewer==='twelvelabs'?credentials.TWELVELABS_API_KEY:modelConfigured);
  return {reviewer,reviewerReady,provider:providerValid?provider:'invalid',providerValid,credentials,endpointValid,estimates,researchReady:researchMissing.length===0,
    scriptReady:modelConfigured,imageReady:providerValid&&Boolean(openrouter?credentials.OPENROUTER_API_KEY:credentials.GOOGLE_API_KEY||credentials.GEMINI_API_KEY),
    audioReady:providerValid&&Boolean(credentials[mediaKey]&&voiceConfigured),
    musicReady:Boolean(credentials.ELEVENLABS_API_KEY),alignmentReady:Boolean(credentials.ELEVENLABS_API_KEY),
    videoReady:providerValid&&Boolean(openrouter?credentials.OPENROUTER_API_KEY:credentials.RUNWAY_API_KEY||credentials.RUNWAYML_API_SECRET),cloudReady,
    missing:{review:[...(!reviewerValid?['VIDEO_STUDIO_REVIEWER must be twelvelabs or gemini']:[]),...(!reviewerReady&&reviewerValid?[reviewer==='twelvelabs'?'TWELVELABS_API_KEY':modelKey]:[])],research:researchMissing,voice:[...(!credentials[mediaKey]?[mediaKey]:[]),...(!voiceConfigured?[openrouter?'OPENROUTER_VOICE_ID or ELEVENLABS_VOICE_ID':'ELEVENLABS_VOICE_ID']:[])],
      music:credentials.ELEVENLABS_API_KEY?[]:['ELEVENLABS_API_KEY'],alignment:credentials.ELEVENLABS_API_KEY?[]:['ELEVENLABS_API_KEY']}};
}
export async function checkCapabilities() {
  const binaries:Record<string,boolean>={};
  for(const name of ['ffmpeg','ffprobe']){try{await exec(name,['-version'],{timeout:5000});binaries[name]=true;}catch{binaries[name]=false;}}
  let browser:{mode:string;ready:boolean;path?:string;reason?:string};
  try{const executable=await resolveRenderBrowser();browser={mode:executable?'local-executable':'remotion-managed',ready:Boolean(executable),path:executable,reason:executable?undefined:'Managed Chromium availability is checked at render time.'};}
  catch(error){browser={mode:'invalid-override',ready:false,reason:error instanceof Error?error.message:'Browser configuration invalid'};}
  return {node:process.version,nodeReady:Number(process.versions.node.split('.')[0])>=24,...describeConfiguration(),binaries,browser,
    notes:['Credential presence and local binaries are checked; account entitlement/connection/model access are not verified.','Positive estimates and a project budget are required for paid media submissions.','Model token, TwelveLabs review and Browserless compute costs are outside the media reservation ledger. TwelveLabs has a separate persisted request/minute cap.','OpenRouter supports images, speech and video here; music and forced alignment require direct ElevenLabs credentials.']};
}
