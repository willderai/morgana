import {defaultTextModels,textModelId} from './text-router.js';

/** Metadata only: never submits generation or consumes model credits. */
export async function checkOpenRouter(options:{env?:NodeJS.ProcessEnv;fetch?:typeof fetch}={}) {
 const env=options.env??process.env,http=options.fetch??fetch,key=env.OPENROUTER_API_KEY?.trim();
 const headers:Record<string,string>=key?{Authorization:`Bearer ${key}`} : {};
 const catalogPaths={text:'models',image:'images/models',video:'videos/models',voice:'models?output_modalities=speech'};
 const catalogs=Object.fromEntries(await Promise.all(Object.entries(catalogPaths).map(async([kind,path])=>{
  try{
   const response=await http(`https://openrouter.ai/api/v1/${path}`,{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(15000)});
   if(!response.ok)return [kind,{ok:false,status:response.status,models:[] as any[]}];
   const data=await response.json() as any;
   if(!Array.isArray(data?.data)||data.data.some((model:any)=>typeof model?.id!=='string'))return [kind,{ok:false,status:response.status,models:[] as any[]}];
   return [kind,{ok:true,status:response.status,models:data.data}];
  }catch{return [kind,{ok:false,status:undefined,models:[] as any[]}];}
 })));
 const selections=[...Object.keys(defaultTextModels).map(role=>({role,kind:'text',model:textModelId(role as keyof typeof defaultTextModels,env)})),
  {role:'image',kind:'image',model:env.OPENROUTER_IMAGE_MODEL?.trim()||'google/gemini-nano-banana-2.1'},
  {role:'video',kind:'video',model:env.OPENROUTER_VIDEO_MODEL?.trim()||'bytedance/seedance-2.5'},
  {role:'voice',kind:'voice',model:env.OPENROUTER_VOICE_MODEL?.trim()||'elevenlabs/eleven-multilingual-v2'}];
 const models=selections.map(selection=>{
  const catalog=catalogs[selection.kind] as any;
  const match=catalog.models.find((model:any)=>model.id===selection.model);
  const modalities=match?.architecture?.output_modalities;
  const available=catalog.ok?Boolean(match&&(selection.kind!=='text'||(Array.isArray(modalities)&&modalities.includes('text')))):null;
  return {...selection,available};
 });
 let authentication:{status:'missing-key'|'valid'|'rejected'|'unverified';httpStatus?:number}={status:'missing-key'};
 if(key){
  try{
   const response=await http('https://openrouter.ai/api/v1/auth/key',{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(15000)});
   const body=response.ok?await response.json() as any:undefined;
   authentication={status:response.ok&&body?.data&&typeof body.data==='object'?'valid':[401,403].includes(response.status)?'rejected':'unverified',httpStatus:response.status};
  }catch{authentication={status:'unverified'};}
 }
 return {paidRequestsSubmitted:0,authentication,
  catalogs:Object.fromEntries(Object.entries(catalogs).map(([kind,value])=>[kind,{ok:(value as any).ok,httpStatus:(value as any).status}])),models,
  voiceIdConfigured:Boolean(env.OPENROUTER_VOICE_ID?.trim()||env.ELEVENLABS_VOICE_ID?.trim()),
  ready:authentication.status==='valid'&&models.every(model=>model.available===true),
  notes:['Metadata checks verify catalog listings and key authentication, not successful generation or account balance.','Narration still needs a voice identifier. Music and forced alignment use direct ElevenLabs.']};
}
