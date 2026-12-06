/** Complete sentence captions preserve readable thoughts; no transient single-word fragments. */
export function premiumCaption(words:any[],time:number){
 let group:any[]=[];
 for(const word of words){
  group.push(word);
  if(/[.!?]$/.test(word.text)||group.length===14||word===words.at(-1)){
   if(time>=group[0].start&&time<=group.at(-1).end+.08)return group.map(w=>w.text).join(' ');
   group=[];
  }
 }
 return '';
}
