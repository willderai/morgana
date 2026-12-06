/** The continuous template does not select production image/video planes. */
export function continuousLayerManifest(props:any){
 const common={from:0,durationInFrames:props.durationInFrames};
 const tracks:any={
  aRoll:[{...common,treatment:'continuous-product-objects',source:{kind:'procedural-vector',module:'video/motion-world.ts',objects:['original knowledge','delivered copy','new request','memory and tool portals','future-access gate']}}],
  bRoll:[{...common,treatment:'continuous-world',source:{kind:'procedural-vector',module:'video/motion-world.ts',objects:['architectural stage','blueprint assembly rings','camera and lighting']}}],
  effects:[{...common,treatment:'continuous-actions',source:{kind:'procedural-vector',module:'video/motion-world.ts',objects:['drawn connection','light pass','request travel']}}],
  text:[{...common,treatment:'kinetic-type-and-aligned-captions',source:{kind:'authored-text-and-inline-brand-vector',module:'video/motion-type.ts',copy:props.scenes.map((s:any)=>s.headline),brandSources:props.assets.filter((a:any)=>['brand-mark','brand-wordmark'].includes(a.id)).map((a:any)=>({assetId:a.id,sha256:a.sha256,source:a.source}))}}],
  voice:[{...common,treatment:'scheduled-voice',source:{file:props.narration,kind:'scene-scheduled-narration'}}],
  music:[{...common,treatment:'speech-ducked-music',source:{file:props.music,kind:'accepted-music'}}],
 };
 const bed=props.assets.find((a:any)=>a.id==='cut-accents'&&a.kind==='audio');
 if(bed)tracks.effects.push({...common,treatment:'accepted-full-bed-audio',source:{assetId:bed.id,file:bed.file,sha256:bed.sha256,source:bed.source}});
 return tracks;
}
