import { mkdir, readFile, writeFile, open, unlink, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

export type VoiceSettings={stability?:number;similarity_boost?:number;style?:number;use_speaker_boost?:boolean;speed?:number};
export type MediaRequest = { provider: 'google'|'elevenlabs'|'runway'|'openrouter'; model: string; kind: 'image'|'voice'|'music'|'alignment'|'video'; prompt: string; durationSeconds?: number; resolution?:'480p'|'720p'|'1080p'; aspectRatio?:'16:9'|'9:16'; voiceId?: string; voiceSettings?:VoiceSettings; audioPath?: string };
type Operation = { request: MediaRequest; reservedUsd: number; status: 'ambiguous'|'pending'|'complete'|'failed'|'received'; attempts?:{reservedUsd:number;status:string;reason:string;evidence:string;retriedAt:string}[]; rawResult?:unknown; taskId?: string; path?: string; result?: unknown; sha256?:string };
export type ProviderOptions = { budgetUsd: number; estimateUsd: number; fetch?: typeof fetch; env?: NodeJS.ProcessEnv; retryRejectedResponse?:{reason:string;evidence:string} };

function validateBytes(bytes: Buffer, kind: MediaRequest['kind'], mime?: string): void {
  const valid = kind==='image'
    ? mime==='image/png' ? bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
      : mime==='image/jpeg' ? bytes[0]===255&&bytes[1]===216&&bytes[2]===255
      : mime==='image/webp' && bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'
    : kind==='video' ? bytes.length>=12&&bytes.toString('ascii',4,8)==='ftyp'
      : bytes.length>=3&&(bytes.toString('ascii',0,3)==='ID3'||(bytes[0]===255&&(bytes[1]!&224)===224));
  if(!valid)throw new Error(`Invalid ${kind} provider output; reconcile or resume the preserved operation`);
}
function normalizeAlignment(value: unknown): any {
  const words=(value as any)?.words;
  if(!Array.isArray(words)||!words.length)throw new Error('Invalid forced alignment response: words required');
  let previousStart=0;const normalized:any[]=[];
  for(const [index,word] of words.entries()){
    // Provider tokenization sometimes returns whitespace separator tokens with absent timings.
    if(typeof word?.text==='string'&&!word.text.trim())continue;
    if(typeof word?.text!=='string'||!Number.isFinite(word.start)||!Number.isFinite(word.end)||word.start<previousStart||word.end<word.start){
      const show=(value:unknown)=>typeof value==='number'||typeof value==='string'?JSON.stringify(value).slice(0,80):String(value===null?'null':typeof value);
      throw new Error(`Invalid forced alignment word timing index=${index} textType=${typeof word?.text} startType=${typeof word?.start} start=${show(word?.start)} endType=${typeof word?.end} end=${show(word?.end)}`);
    }
    previousStart=word.start;normalized.push(word);
  }
  if(!normalized.length)throw new Error('Invalid forced alignment response: no timed non-whitespace words');
  return {...value as object,words:normalized};
}
function validateAlignment(value:unknown):void{normalizeAlignment(value);}
function imageMime(path: string): string {return path.endsWith('.jpg')?'image/jpeg':path.endsWith('.webp')?'image/webp':'image/png';}

/** Reserves a conservative maximum before a POST. Ambiguous submissions require operator reconciliation, never automatic resubmission. */
export async function runMedia(request: MediaRequest, dir: string, options: ProviderOptions): Promise<{path?: string; result?: unknown; taskId?: string; reservedUsd:number;sha256?:string;request:MediaRequest}> {
  await mkdir(dir, {recursive:true});
  const lockPath=join(dir,'media-ledger.lock');
  const lock=await open(lockPath,'wx').catch(()=>{throw new Error('Media ledger busy; retry after current operation completes');});
  try {
    await lock.writeFile(JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()}));
    const ledgerPath=join(dir,'media-ledger.json');
    const ledger:Record<string,Operation>=await readFile(ledgerPath,'utf8').then(JSON.parse).catch((e)=>{if(e.code==='ENOENT')return {}; throw e;});
    if(request.voiceSettings!==undefined){
      if(request.provider!=='elevenlabs'||request.kind!=='voice')throw new Error('Voice settings require a direct ElevenLabs voice request');
      if(!request.voiceSettings||typeof request.voiceSettings!=='object'||Array.isArray(request.voiceSettings))throw new Error('Invalid ElevenLabs voice settings');
      for(const [setting,value] of Object.entries(request.voiceSettings)){
        if(setting==='use_speaker_boost'){if(typeof value!=='boolean')throw new Error('use_speaker_boost must be boolean');}
        else if(!['stability','similarity_boost','style','speed'].includes(setting)||typeof value!=='number'||!Number.isFinite(value)||value<(setting==='speed'?.7:0)||value>(setting==='speed'?1.2:1))throw new Error(`Invalid ElevenLabs voice setting ${setting}`);
      }
    }
    const settingsKey=(settings:VoiceSettings|undefined)=>JSON.stringify(Object.entries(settings??{}).sort(([a],[b])=>a.localeCompare(b)));
    const selectedResolution=request.resolution??(request.model==='x-ai/grok-imagine-video-1.5-lite'?'480p':'720p');
    const unresolved=Object.values(ledger).filter(operation=>operation.request.kind===request.kind&&operation.request.prompt===request.prompt&&operation.request.durationSeconds===request.durationSeconds&&operation.request.audioPath===request.audioPath&&settingsKey(operation.request.voiceSettings)===settingsKey(request.voiceSettings)&&(request.kind!=='video'||operation.request.resolution===undefined||operation.request.resolution===selectedResolution)&&(request.kind!=='video'||(operation.request.aspectRatio??'16:9')===(request.aspectRatio??'16:9')));
    if(unresolved.length>1)throw new Error('Multiple matching media routes require reconciliation before continuing');
    // An env/model change cannot move an already-submitted or accepted operation to another paid provider.
    if(unresolved[0])request=unresolved[0].request;
    else if(request.kind==='video'&&request.provider==='openrouter')request={...request,resolution:selectedResolution};
    const id=createHash('sha256').update(JSON.stringify(request)).digest('hex');
    let op=ledger[id];
    const persist=async()=>{const tmp=`${ledgerPath}.tmp`;await writeFile(tmp,JSON.stringify(ledger,null,2));await rename(tmp,ledgerPath);};
    const env=options.env??process.env, http=options.fetch??fetch;
    const finishAlignment=async()=>{
      op.result=normalizeAlignment(op.rawResult??op.result);
      op.path=join(dir,`${id}.json`);await writeFile(op.path,JSON.stringify(op.result));
      op.sha256=createHash('sha256').update(await readFile(op.path)).digest('hex');op.status='complete';await persist();return op;
    };
    if(op?.status==='received'&&request.kind==='alignment')return await finishAlignment();
    if(options.retryRejectedResponse){
      const retry=options.retryRejectedResponse;
      if(request.kind!=='alignment'||op?.status!=='ambiguous'||op.rawResult!==undefined||op.result!==undefined||!retry.reason.trim()||!retry.evidence.trim())throw new Error('Explicit replacement is only allowed for a lost locally rejected alignment response with reason and evidence');
      if(Object.values(ledger).some(operation=>!Number.isFinite(operation.reservedUsd)||operation.reservedUsd<0))throw new Error('Media ledger contains invalid reservations; reconcile before replacement');
      const committed=Object.values(ledger).reduce((sum,operation)=>sum+operation.reservedUsd,0);
      if(!Number.isFinite(options.estimateUsd)||options.estimateUsd<=0||!Number.isFinite(options.budgetUsd)||committed+options.estimateUsd>options.budgetUsd)throw new Error('Production budget exceeded before explicit alignment replacement');
      op.attempts=[...(op.attempts??[]),{reservedUsd:op.reservedUsd,status:op.status,reason:retry.reason,evidence:retry.evidence,retriedAt:new Date().toISOString()}];
      op.reservedUsd+=options.estimateUsd;await persist();
      // Preserve the existing receipt/reservation, then permit this one deliberately requested POST.
      op.status='ambiguous';
    }

    if(op?.status==='complete') {
      if(!op.path)throw new Error('Completed provider operation has no output path; reconcile before continuing');
      const bytes=await readFile(op.path);
      const hash=createHash('sha256').update(bytes).digest('hex');
      if(op.sha256&&op.sha256!==hash)throw new Error('Cached provider output hash mismatch; reconcile before continuing');
      if(!op.sha256){op.sha256=hash;await persist();}
      if(request.kind==='alignment')validateAlignment(JSON.parse(bytes.toString('utf8')));
      else validateBytes(bytes,request.kind,request.kind==='image'?imageMime(op.path):undefined);
      return op;
    }
    if(op?.status==='failed') throw new Error(`Video task ${op.taskId} is terminal; inspect the failure before authorizing a replacement`);
    if(op?.status==='ambiguous'&&!options.retryRejectedResponse) throw new Error(`Operation ${id} has an ambiguous submission; reconcile provider history before retrying`);
    const key=request.provider==='openrouter'?env.OPENROUTER_API_KEY?.trim():request.provider==='google'?(env.GEMINI_API_KEY?.trim()||env.GOOGLE_API_KEY?.trim()):request.provider==='runway'?(env.RUNWAYML_API_SECRET?.trim()||env.RUNWAY_API_KEY?.trim()):env.ELEVENLABS_API_KEY;
    if(!key)throw new Error(`Missing ${request.provider} API credential`);
    const headers:Record<string,string>=request.provider==='openrouter'?{Authorization:`Bearer ${key}`}:request.provider==='google'?{'x-goog-api-key':key}:request.provider==='runway'?{Authorization:`Bearer ${key}`,'X-Runway-Version':'2024-11-06'}:{'xi-api-key':key};
    const path=join(dir,`${id}.${request.kind==='image'?'png':request.kind==='video'?'mp4':request.kind==='alignment'?'json':'mp3'}`);
    if(!op||options.retryRejectedResponse){
      if(!request.prompt.trim()||!request.model.trim())throw new Error('Media prompt and model are required');
      if((request.provider==='google'&&request.kind!=='image')||(request.provider==='runway'&&request.kind!=='video')||(request.provider==='elevenlabs'&&!['voice','music','alignment'].includes(request.kind))||(request.provider==='openrouter'&&!['voice','image','video'].includes(request.kind)))throw new Error('Unsupported provider and media kind');
      if(request.kind==='video'&&request.aspectRatio!==undefined&&!['16:9','9:16'].includes(request.aspectRatio))throw new Error('Video aspect ratio must be 16:9 or 9:16');
      if(request.kind==='video'&&request.resolution!==undefined&&!['480p','720p','1080p'].includes(request.resolution))throw new Error('Video resolution must be 480p, 720p or 1080p');
      if(request.kind==='video'&&request.model==='x-ai/grok-imagine-video-1.5-lite'&&request.durationSeconds!>15)throw new Error('Grok Imagine Video 1.5 Lite duration must be between 4 and 15 seconds');
      if(request.kind==='video'&&(!Number.isInteger(request.durationSeconds)||request.durationSeconds!<4||request.durationSeconds!>30))throw new Error('Video duration must be an integer between 4 and 30 seconds');
      if(request.kind==='music'&&(!Number.isFinite(request.durationSeconds)||request.durationSeconds!<3||request.durationSeconds!>600))throw new Error('Music duration must be between 3 and 600 seconds');
      if(request.kind==='voice'&&!request.voiceId?.trim())throw new Error('Explicit narration voice ID required (OPENROUTER_VOICE_ID or ELEVENLABS_VOICE_ID)');
      if(request.kind==='alignment'&&!request.audioPath)throw new Error('Alignment audioPath required');
      if(!Number.isFinite(options.estimateUsd)||options.estimateUsd<=0)throw new Error('Configure a positive conservative media cost estimate');
      if(Object.values(ledger).some(o=>!Number.isFinite(o.reservedUsd)||o.reservedUsd<0))throw new Error('Media ledger contains invalid reservations; reconcile before submission');
      const committed=Object.values(ledger).reduce((n,o)=>n+o.reservedUsd,0);
      if(!Number.isFinite(options.budgetUsd)||committed+(op?0:options.estimateUsd)>options.budgetUsd)throw new Error('Production budget exceeded before provider submission');
      const alignmentAudio=request.kind==='alignment'?await readFile(request.audioPath!):undefined;
      if(alignmentAudio)validateBytes(alignmentAudio,'voice');
      op=ledger[id]=op??{request,reservedUsd:options.estimateUsd,status:'ambiguous'};
      await persist(); // Persist before external side effect; even a crash cannot cause duplicate submission.
      let url='',body:BodyInit;
      if(request.provider==='openrouter'){
        url=`https://openrouter.ai/api/v1/${request.kind==='image'?'images':request.kind==='voice'?'audio/speech':'videos'}`;
        body=JSON.stringify(request.kind==='image'?{model:request.model,prompt:request.prompt}:request.kind==='voice'?{model:request.model,input:request.prompt,voice:request.voiceId,response_format:'mp3'}:{model:request.model,prompt:request.prompt,aspect_ratio:request.aspectRatio??'16:9',resolution:request.resolution??'720p',duration:request.durationSeconds,generate_audio:false});
      }else if(request.provider==='google'){
        url=`https://generativelanguage.googleapis.com/v1/models/${encodeURIComponent(request.model)}:generateContent`;
        body=JSON.stringify({contents:[{parts:[{text:request.prompt}]}],generationConfig:{responseModalities:['TEXT','IMAGE']}});
      }else if(request.provider==='runway'){
        url='https://api.dev.runwayml.com/v1/text_to_video';
        body=JSON.stringify({model:request.model,promptText:request.prompt,ratio:'1280:720',duration:request.durationSeconds,audio:false});
      }else if(request.kind==='alignment'){
        url='https://api.elevenlabs.io/v1/forced-alignment';
        const form=new FormData();form.set('text',request.prompt);form.set('file',new Blob([alignmentAudio!]),'narration.mp3');body=form;
      }else if(request.kind==='voice'){
        if(!request.voiceId)throw new Error('ELEVENLABS_VOICE_ID required');
        url=`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(request.voiceId)}?output_format=mp3_44100_128`;
        body=JSON.stringify({text:request.prompt,model_id:request.model,...(request.voiceSettings!==undefined?{voice_settings:request.voiceSettings}:{})});
      }else{
        url='https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128';
        body=JSON.stringify({prompt:request.prompt,model_id:request.model,music_length_ms:Math.round((request.durationSeconds??30)*1000),force_instrumental:true});
      }
      if(!(body instanceof FormData))headers['Content-Type']='application/json';
      const response=await http(url,{method:'POST',headers,body,redirect:request.provider==='openrouter'?'error':'follow',signal:AbortSignal.timeout(180000)});
      if(!response.ok)throw new Error(`Provider HTTP ${response.status}; submission retained for reconciliation`);
      if(request.kind==='video'){
        const data=await response.json() as {id?:string};if(typeof data?.id!=='string'||!data.id.trim())throw new Error('Video provider response missing task ID');
        op.taskId=data.id;op.status='pending';await persist();
      }else if(request.kind==='image'){
        const data=await response.json() as any;
        const image=request.provider==='openrouter'?(Array.isArray(data?.data)&&data.data[0]?{data:data.data[0].b64_json,mimeType:data.data[0].media_type}:undefined):data.candidates?.flatMap((c:any)=>c.content?.parts??[]).find((p:any)=>p.inlineData?.data)?.inlineData;
        if(!image)throw new Error('Expected supported image from provider; retain request for reconciliation');
        if(typeof image.data!=='string'||!image.data.length||image.data.length%4!==0||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(image.data))throw new Error('Invalid provider image base64');
        const bytes=Buffer.from(image.data,'base64');
        // OpenRouter omits media_type when detection failed; infer only supported raster signatures.
        if(request.provider==='openrouter'&&image.mimeType===undefined){
          image.mimeType=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'?'image/webp':undefined;
        }
        if(!['image/png','image/jpeg','image/webp'].includes(image.mimeType))throw new Error('Expected supported image from provider; retain request for reconciliation');
        validateBytes(bytes,'image',image.mimeType);
        const imagePath=image.mimeType==='image/png'?path:path.replace(/\.png$/,image.mimeType==='image/jpeg'?'.jpg':'.webp');
        await writeFile(imagePath,bytes);op.path=imagePath;op.sha256=createHash('sha256').update(await readFile(op.path!)).digest('hex');op.status='complete';await persist();return op;
      }else{
        if(request.kind==='alignment'){op.rawResult=await response.json();op.status='received';await persist();return await finishAlignment();}
        else {const bytes=Buffer.from(await response.arrayBuffer());validateBytes(bytes,request.kind);await writeFile(path,bytes);}
        op.path=path;op.sha256=createHash('sha256').update(await readFile(op.path!)).digest('hex');op.status='complete';await persist();return op;
      }
    }
    // A pending job is resumed by ID. Poll once per invocation, avoiding long runtime sleeps.
    const openrouter=request.provider==='openrouter';
    const response=await http(openrouter?`https://openrouter.ai/api/v1/videos/${encodeURIComponent(op.taskId!)}`:`https://api.dev.runwayml.com/v1/tasks/${encodeURIComponent(op.taskId!)}`,{headers,redirect:openrouter?'error':'follow',signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw new Error(`Video poll HTTP ${response.status}; task ${op.taskId} preserved`);
    const data=await response.json() as {status:string;output?:string[];unsigned_urls?:string[]};
    if(typeof data?.status!=='string')throw new Error('Video poll response missing status; task ID preserved');
    if((openrouter?['failed','cancelled','expired']:['FAILED','CANCELED']).includes(data.status)){op.status='failed';await persist();throw new Error(`Video task ${op.taskId} is terminal: ${data.status}; inspect before authorizing a replacement`);}
    if(openrouter?data.status==='completed':data.status==='SUCCEEDED'&&data.output?.[0]){
      const downloadUrl=new URL(openrouter?`https://openrouter.ai/api/v1/videos/${encodeURIComponent(op.taskId!)}/content?index=0`:data.output![0]!);
      if(downloadUrl.protocol!=='https:'||downloadUrl.username||downloadUrl.password)throw new Error('Provider output must be a credential-free HTTPS URL');
      const download=await http(downloadUrl.toString(),{...(openrouter?{headers,redirect:'error' as const}:{}),signal:AbortSignal.timeout(120000)});if(!download.ok)throw new Error('Generated video download failed');
      const bytes=Buffer.from(await download.arrayBuffer());validateBytes(bytes,'video');await writeFile(path,bytes);op.path=path;op.sha256=createHash('sha256').update(await readFile(op.path!)).digest('hex');op.status='complete';await persist();return op;
    }
    throw new Error(`Video task ${op.taskId}: ${data.status}; resume generation to poll again`);
  } finally {await lock.close();await unlink(lockPath);}
}
