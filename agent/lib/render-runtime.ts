import { access } from 'node:fs/promises';
import { constants } from 'node:fs';

/** Explicit overrides fail visibly. Otherwise prefer installed Chrome on macOS, then Remotion's managed browser. */
export async function resolveRenderBrowser(env:NodeJS.ProcessEnv=process.env,platform=process.platform,canExecute=(file:string)=>access(file,constants.X_OK)) {
  const specified=env.REMOTION_BROWSER_EXECUTABLE?.trim();
  if(specified) {
    try{await canExecute(specified);}catch{throw new Error('REMOTION_BROWSER_EXECUTABLE does not point to an executable browser');}
    return specified;
  }
  if(platform==='darwin') {
    const local='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    try{await canExecute(local);return local;}catch{}
  }
  return undefined;
}
