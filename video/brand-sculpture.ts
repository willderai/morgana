/** @deprecated REJECTED visual experiment. Five-blade geometry is NOT the official four-arm Willder mark. Do not import into new production. */
import React,{useLayoutEffect,useRef} from 'react';
import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
/** Sculptural five-blade interpretation, not a replacement for the authentic vector wordmark. */
export interface BrandSculptureProps {width:number;height:number;time:number;x?:number;y?:number;scale?:number;rotation?:number;mode?:'single'|'fan';layout?:'default'|'peripheral';fanProgress?:number;opacity?:number;stateProgress?:number;customPositions?:{x:number;y:number;scale?:number}[];turn?:number;spread?:number}
export function sculpturePose(time:number,rotation=0,turn=0){return {x:-.34+.11*Math.sin(time*.27),y:.28+turn+.22*Math.sin(time*.19),z:rotation+.10*Math.sin(time*.16)};}
function bladeGeometry(){
 const s=new THREE.Shape();s.moveTo(.15,.17);s.bezierCurveTo(.26,.25,.34,.38,.40,.57);s.bezierCurveTo(.54,.94,.97,1.11,1.24,.88);s.bezierCurveTo(1.30,.81,1.29,.72,1.20,.70);s.bezierCurveTo(.91,.74,.76,.60,.70,.40);s.bezierCurveTo(.59,.04,.30,-.02,.15,.17);s.closePath();
 const geometry=new THREE.ExtrudeGeometry(s,{depth:.24,bevelEnabled:true,bevelThickness:.075,bevelSize:.055,bevelSegments:6,steps:1,curveSegments:18});geometry.translate(0,0,-.12);
 // A bowed polished surface creates physically changing normals, unlike flat arrow plates.
 const positions=geometry.getAttribute('position');for(let i=0;i<positions.count;i++){const x=positions.getX(i),y=positions.getY(i);positions.setZ(i,positions.getZ(i)+.11*Math.sin(x*2.2)+.16*y*y);}positions.needsUpdate=true;geometry.deleteAttribute('normal');const smooth=mergeVertices(geometry);smooth.computeVertexNormals();geometry.dispose();return smooth;
}
function sculpture(geometry:THREE.BufferGeometry,face:THREE.Material,edge:THREE.Material){const group=new THREE.Group();for(let i=0;i<5;i++){const mesh=new THREE.Mesh(geometry,[face,edge]);mesh.rotation.z=i*Math.PI*2/5;group.add(mesh);}return group;}
export function BrandSculpture(props:BrandSculptureProps){
 const canvas=useRef<HTMLCanvasElement>(null),state=useRef<{renderer:THREE.WebGLRenderer;scene:THREE.Scene;camera:THREE.OrthographicCamera;objects:THREE.Group[];key:THREE.DirectionalLight;sourceFacet:THREE.MeshPhysicalMaterial;receivedFacet:THREE.MeshPhysicalMaterial;dispose:()=>void}|null>(null);
 useLayoutEffect(()=>{
  if(!canvas.current)return;const renderer=new THREE.WebGLRenderer({canvas:canvas.current,alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});renderer.setPixelRatio(1);renderer.setSize(props.width,props.height,false);renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
  const scene=new THREE.Scene(),aspect=props.width/props.height,camera=new THREE.OrthographicCamera(-3*aspect,3*aspect,3,-3,.1,50);camera.position.set(0,0,10);camera.lookAt(0,0,0);
  const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment(),environment=pmrem.fromScene(room,.04);scene.environment=environment.texture;scene.environmentIntensity=.72;room.dispose();pmrem.dispose();
  const face=new THREE.MeshPhysicalMaterial({color:'#93cdd0',metalness:.88,roughness:.095,clearcoat:1,clearcoatRoughness:.055,envMapIntensity:1.1,transmission:0,thickness:.28,ior:1.48});const edge=new THREE.MeshPhysicalMaterial({color:'#183f3d',metalness:.72,roughness:.14,clearcoat:1,clearcoatRoughness:.14,envMapIntensity:1.2});
  const geometry=bladeGeometry(),objects=[sculpture(geometry,face,edge),sculpture(geometry,face,edge),sculpture(geometry,face,edge)];objects.forEach(o=>scene.add(o));const sourceFacet=face.clone(),receivedFacet=face.clone();(objects[0]!.children[0] as THREE.Mesh).material=[sourceFacet,edge];(objects[1]!.children[0] as THREE.Mesh).material=[receivedFacet,edge];
  const key=new THREE.DirectionalLight('#e2ffff',3.4);key.position.set(-3,4,6);scene.add(key);const rim=new THREE.DirectionalLight('#c9fcfc',2.7);rim.position.set(4,1,-2);scene.add(rim);const warm=new THREE.DirectionalLight('#f59b76',1.4);warm.position.set(-4,-2,1);scene.add(warm);
  state.current={renderer,scene,camera,objects,key,sourceFacet,receivedFacet,dispose:()=>{geometry.dispose();sourceFacet.dispose();receivedFacet.dispose();face.dispose();edge.dispose();environment.dispose();renderer.dispose();renderer.forceContextLoss();}};
  return()=>{state.current?.dispose();state.current=null;};
 },[props.width,props.height]);
 useLayoutEffect(()=>{const s=state.current;if(!s)return;const {time,width,height}=props,aspect=width/height,pose=sculpturePose(time,props.rotation??0,props.turn??0),fan=props.mode==='fan',spread=props.spread??1;const baseScale=(props.scale??1)*Math.min(1,aspect),px=((props.x??.5)-.5)*6*aspect,py=(.5-(props.y??.52))*6;
 s.objects.forEach((o,i)=>{o.visible=props.customPositions?i<Math.min(3,props.customPositions.length):i===0||fan;if(!o.visible)return;const offset=fan?(i-1)*1.55*spread:0;if(props.customPositions?.[i]){const pos=props.customPositions[i]!;o.position.set((pos.x-.5)*6*aspect,(.5-pos.y)*6,-.2*i);}else if(fan&&props.layout==='peripheral'){const positions=[[.13,.58],[.5,.16],[.87,.58]];const [x,y]=positions[i]!,p=Math.max(0,Math.min(1,props.fanProgress??1));o.position.set(px+((x-.5)*6*aspect-px)*p,py+((.5-y)*6-py)*p,-.35*p);}else o.position.set(px+offset*baseScale,py+(fan&&i!==1?-.18:0)*baseScale,fan&&i!==1?-.55:0);o.scale.setScalar(baseScale*(props.customPositions?.[i]?.scale??(fan?.70:1))); o.rotation.set(pose.x,pose.y+(fan?(i-1)*.22:0),pose.z+(fan?(i-1)*.07:0));});
 const paired=Boolean(props.customPositions&&props.customPositions.length===2&&props.stateProgress!==undefined);s.sourceFacet.color.set(paired?'#f59b76':'#93cdd0');s.receivedFacet.color.copy(new THREE.Color('#93cdd0')).lerp(new THREE.Color('#f59b76'),paired?Math.max(0,Math.min(1,props.stateProgress??0)):0);
 // No wall-clock loop: each Remotion frame is drawn synchronously before capture.
 s.key.position.set(-3+1.9*Math.sin(time*.32),4,6);s.renderer.render(s.scene,s.camera);s.renderer.getContext().finish();
 },[props.time,props.width,props.height,props.x,props.y,props.scale,props.rotation,props.mode,props.layout,props.fanProgress,props.customPositions,props.stateProgress,props.turn,props.spread]);
 return React.createElement('canvas',{ref:canvas,width:props.width,height:props.height,style:{position:'absolute',inset:0,width:props.width,height:props.height,pointerEvents:'none',opacity:props.opacity??1},'aria-label':'Procedural bevelled five-blade memory sculpture'});
}
