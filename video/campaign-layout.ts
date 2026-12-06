export function campaignLayout(width:number,height:number) {
 const portrait=height>width;
 return {portrait,margin:width*.075,headlineTop:height*.12,headlineHeight:height*(portrait?.15:.17),visualTop:height*.34,visualHeight:height*(portrait?.38:.37),captionTop:height*.82,captionHeight:height*.12,headlineFont:width*(portrait?.072:.048),bodyFont:width*(portrait?.032:.019)};
}
export function campaignPhase(id:string,progress:number):'hook'|'scope'|'audit'|'permitted'|'revoked'|'cta' {
 if(id==='revoke')return progress<.5?'permitted':'revoked';
 return ['hook','scope','audit','cta'].includes(id)?id as 'hook'|'scope'|'audit'|'cta':'hook';
}

export function campaignRevocationTime(words:any[],sceneStart:number,sceneEnd:number):number {
 const access=words.find(word=>word.start>=sceneStart&&word.end<=sceneEnd&&String(word.text).toLowerCase().replace(/[^a-z]/g,'')==='access');
 return access?Math.max(0,access.end-sceneStart):Math.min(1.2,(sceneEnd-sceneStart)*.3);
}

/** Only genuine accepted site captures may occupy the site plane. */
export function campaignSiteAsset(assets:any[],sceneId:string,portrait=false):any|undefined {
 const candidates=assets.filter(a=>a.sceneId===sceneId&&a.kind==='image'&&['captured-site-asset','website-screenshot'].includes(a.source));
 const isPortrait=(a:any)=>a.provenance?.variant==='portrait'||String(a.id).endsWith('-portrait');
 return candidates.find(a=>isPortrait(a)===portrait)||candidates[0];
}
/** A capture holds before a wipe reveals the separately labelled illustration. */
export function campaignSitePhase(seconds:number) {
 const enter=Math.max(0,Math.min(1,(seconds-.45)/.6));
 const leave=Math.max(0,Math.min(1,(seconds-3.25)/.65));
 return {reveal:enter*(1-leave),wipe:leave,mechanism:leave,scale:1.02+Math.min(seconds/3.9,1)*.065};
}
