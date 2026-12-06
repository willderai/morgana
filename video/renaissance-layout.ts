export function renaissanceLayout(width:number,height:number){
 const portrait=height>width;
 return {portrait,margin:width*.065,titleTop:height*.10,titleFont:width*(portrait?.078:.053),planeTop:height*(portrait?.29:.31),planeHeight:height*(portrait?.44:.42),captionTop:height*.84,captionHeight:height*.10,bodyFont:Math.max(20,width*(portrait?.033:.019))};
}
export function renaissanceBeat(t:number){
 const reveal=Math.max(0,Math.min(1,(t-.4)/.85));
 const resolve=Math.max(0,Math.min(1,(t-3.8)/.7));
 return {reveal,resolve,light:Math.sin(Math.min(1,Math.max(0,t/1.8))*Math.PI)};
}

export function renaissanceTriptych(seconds:number){
 const expansion=Math.max(0,Math.min(1,(seconds-.6)/1.5));
 const eased=expansion*expansion*(3-2*expansion);
 return {left:.27*(1-eased),right:.19*(1-eased),center:1-.46*(1-eased)};
}
export function renaissanceWipe(seconds:number,duration:number){
 return Math.max(Math.max(0,1-seconds/.55),Math.max(0,Math.min(1,(seconds-(duration-.55))/.55)));
}

export function fitSourceCrop(sourceWidth:number,sourceHeight:number,availableWidth:number,availableHeight:number,crop={x:0,y:0,width:1,height:1}){
 if(![sourceWidth,sourceHeight,availableWidth,availableHeight].every(v=>Number.isFinite(v)&&v>0))throw new Error('Source crop requires positive intrinsic and available dimensions');
 const scale=Math.min(availableWidth/(sourceWidth*crop.width),availableHeight/(sourceHeight*crop.height));
 return {width:sourceWidth*crop.width*scale,height:sourceHeight*crop.height*scale,imageWidth:sourceWidth*scale,imageHeight:sourceHeight*scale,left:-crop.x*sourceWidth*scale,top:-crop.y*sourceHeight*scale};
}

export function renaissanceBrandRegions(width:number,height:number){
 return {markTop:height*.035,markSize:width*.032,chapterTop:height*.115,chapterFont:width*(height>width?.047:.028),proofTop:height*(height>width?.16:.18)};
}
/** Quadratic with midpoint control X; packet and rendered path share this exact curve. */
export function knowledgePathPoint(start:number,end:number,y:number,bend:number,progress:number){
 const p=Math.max(0,Math.min(1,progress));return {x:start+(end-start)*p,y:y-2*bend*p*(1-p)};
}
