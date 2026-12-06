import fs from 'node:fs';
import path from 'node:path';
function realpathOfNearestAncestor(target:string):string {
  let current=path.resolve(target);const rest:string[]=[];
  for(;;){
    try{return path.join(fs.realpathSync(current),...rest.reverse());}
    catch(error:any){
      if(error?.code!=='ENOENT'&&error?.code!=='ENOTDIR')throw error;
      const parent=path.dirname(current);
      if(parent===current)throw error;
      rest.push(path.basename(current));current=parent;
    }
  }
}
function isInside(child:string,parent:string):boolean {const rel=path.relative(parent,child);return rel!==''&&!rel.startsWith('..')&&!path.isAbsolute(rel);}
/** Output root must really live under /tmp (symlinks resolved) and never inside the source tree. */
export function resolveOutputRoot(projectDir:string):string {
  const outputDir=realpathOfNearestAncestor(projectDir);
  const tmpRoots=['/tmp','/private/tmp'].map(root=>{try{return fs.realpathSync(root);}catch{return root;}});
  if(!tmpRoots.some(root=>isInside(outputDir,root)))throw new Error('Generated video outputs must be under /tmp');
  const sourceRoot=realpathOfNearestAncestor(process.env.VIDEO_STUDIO_PROJECT_ROOT||process.cwd());
  if(outputDir===sourceRoot||isInside(outputDir,sourceRoot)||isInside(sourceRoot,outputDir))throw new Error('Generated video outputs must be under /tmp and outside the source tree');
  return outputDir;
}
