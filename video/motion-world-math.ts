export const smooth=(value:number)=>{const p=Math.max(0,Math.min(1,value));return p*p*(3-2*p);};
export const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
export function worldState(seconds:number,revokedAtSeconds=20.5){
 const t=Math.max(0,Math.min(30,seconds));
 const save=smooth((t-5)/6),retrieve=smooth((t-11)/6),request=smooth((t-18)/4),resolve=smooth((t-24)/6);
 const objectX=mix(-1.75,-.65,save),objectY=mix(-.18,.08,save)+Math.sin(t*.5)*.025;
 const deliveredX=mix(-.65,1.55,retrieve),gateX=.53;
 const wide=smooth((t-9)/3),targetX=mix(mix(objectX,.45,wide),.25,resolve),cta=smooth((t-24)/3);
 return {t,assembly:smooth(t/4.5),save,retrieve,request,resolve,object:{x:objectX,y:objectY,z:.1},delivered:{x:deliveredX,y:.08,z:.16,visible:smooth((t-11)/.8)},newRequest:{x:mix(-.65,gateX-.40,request),y:.08,z:.16,visible:smooth((t-18)/.7)},gate:{x:gateX,closed:smooth((t-revokedAtSeconds)/.35)},camera:{x:targetX,y:mix(-.08,0,resolve),yaw:mix(-.13,.12,smooth(t/24)),zoom:mix(1.20,.66,wide),resolve:cta,wide},lightAngle:mix(-.5,.65,smooth(t/30))};
}
export function projectPoint(point:{x:number;y:number;z:number},camera:{x:number;y:number;yaw:number;zoom:number;resolve?:number;wide?:number},width:number,height:number){
 const x=point.x-camera.x,z=point.z,xx=x*Math.cos(camera.yaw)-z*Math.sin(camera.yaw),zz=x*Math.sin(camera.yaw)+z*Math.cos(camera.yaw);
 const scale=(height>width?width*.34:height*.34)*camera.zoom*(1-.45*(camera.resolve??0)),perspective=1/(1+zz*.13);
 return {x:width*.5+xx*scale*perspective,y:height*((height>width?.49:.54-.07*(camera.wide??0))+.18*(camera.resolve??0))+(point.y-camera.y)*scale*perspective-zz*scale*.19,scale:scale*perspective};
}
export function quadraticPoint(a:{x:number;y:number},b:{x:number;y:number},control:{x:number;y:number},p:number){const q=1-p;return {x:q*q*a.x+2*q*p*control.x+p*p*b.x,y:q*q*a.y+2*q*p*control.y+p*p*b.y};}

export function mixHex(a:string,b:string,p:number){const c=(s:string,i:number)=>parseInt(s.slice(1+i*2,3+i*2),16);return '#'+[0,1,2].map(i=>Math.round(mix(c(a,i),c(b,i),p)).toString(16).padStart(2,'0')).join('');}

export function worldTheme(seconds:number){const s=worldState(seconds),atmosphere=smooth((s.t-4)/5);return {atmosphere,background:mixHex('#eee9dc','#152c22',atmosphere),foreground:mixHex('#152c22','#eee9dc',atmosphere)};}
