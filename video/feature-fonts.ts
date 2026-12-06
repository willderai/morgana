import React,{useEffect,useState} from 'react';
import {cancelRender,continueRender,delayRender,staticFile} from 'remotion';
export type FeatureFonts={fraunces:string;manrope:string};
/** Rendering cannot proceed with fallback typography. URLs resolve to local render-input assets. */
export function FeatureFontLoader({fonts}:{fonts:FeatureFonts}){
 const [handle]=useState(()=>delayRender('Load actual Willder brand fonts'));
 useEffect(()=>{let disposed=false;
  (async()=>{
   if(!fonts?.fraunces||!fonts?.manrope)throw new Error('Actual Fraunces and Manrope font URLs are required');
   const resolve=(url:string)=>/^(?:https?:|data:|blob:|\/)/.test(url)?url:staticFile(url);
   const faces=[new FontFace('CrewFraunces',`url(${JSON.stringify(resolve(fonts.fraunces))})`,{style:'normal',weight:'100 900'}),new FontFace('CrewManrope',`url(${JSON.stringify(resolve(fonts.manrope))})`,{style:'normal',weight:'200 800'})];
   const loaded=await Promise.all(faces.map(f=>f.load()));loaded.forEach(f=>document.fonts.add(f));
   await Promise.all([document.fonts.load('600 48px CrewFraunces'),document.fonts.load('600 36px CrewManrope'),document.fonts.load('400 28px CrewManrope')]);
   if(!document.fonts.check('600 48px CrewFraunces')||!document.fonts.check('400 28px CrewManrope'))throw new Error('Brand fonts failed readiness check');
   if(!disposed)continueRender(handle);
  })().catch(error=>cancelRender(error instanceof Error?error:new Error(String(error))));
  return()=>{disposed=true;};
 },[fonts?.fraunces,fonts?.manrope,handle]);
 return null;
}
