export function shotLayout(width:number,height:number,headline:string) {
 const portrait=height>width;
 const headlineBox={left:width*.07,top:height*.05,width:width*.86,height:height*(portrait?.20:.19)};
 const mediaBox={left:width*.07,top:height*(portrait?.29:.28),width:width*.86,height:height*(portrait?.45:.48)};
 const captionBox={left:width*.08,top:height*.81,width:width*.84,height:height*.13};
 const maxFont=Math.round(width*(portrait?.075:.055));
 const availableWidth=headlineBox.width-width*.025-6;
 const lineCount=(font:number)=>{
  const chars=Math.max(1,Math.floor(availableWidth/(font*.7)));
  let lines=1,line=0;
  for(const word of headline.trim().split(/\s+/)){
   if(word.length>chars){if(line){lines++;line=0;}lines+=Math.floor((word.length-1)/chars);line=((word.length-1)%chars)+1;}
   else if(line&&line+1+word.length>chars){lines++;line=word.length;}else line+=(line?1:0)+word.length;
  }
  return lines;
 };
 let headlineFont=maxFont;
 while(headlineFont>14&&lineCount(headlineFont)*headlineFont*1.1>headlineBox.height)headlineFont--;
 return {portrait,headlineBox,mediaBox,captionBox,headlineFont,captionFont:Math.max(18,Math.round(width*(portrait?.044:.027)))};
}
export function alignedCaption(words:any[],time:number):string {
 const cues:{text:string;start:number;end:number}[]=[];
 let group:any[]=[];
 const flush=()=>{if(group.length){cues.push({text:group.map(w=>w.text).join(' '),start:group[0].start,end:group.at(-1).end});group=[];}};
 for(const word of words){
  if(group.length&&(group.length>=5||group.map(w=>w.text).join(' ').length+1+String(word.text).length>42||word.start-group.at(-1).end>.45))flush();
  group.push(word);if(/[.!?]$/.test(String(word.text)))flush();
 }
 flush();
 return cues.find((cue,index)=>time>=cue.start&&time<Math.min(cue.end+.15,cues[index+1]?.start??Infinity))?.text??'';
}
export function musicVolume(frame:number,fps:number,totalFrames:number):number {
 const fadeIn=Math.min(1,Math.max(0,frame/(fps*.35)));
 const fadeOut=Math.min(1,Math.max(0,(totalFrames-1-frame)/(fps*.6)));
 return .12*Math.min(fadeIn,fadeOut);
}
