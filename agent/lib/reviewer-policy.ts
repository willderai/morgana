/** Review routing is independent of the model used to author a stage. */
export function requiresTwelveLabs(brief:{mode?:string;reviewer?:string},env:NodeJS.ProcessEnv=process.env) {
  if(brief.mode==='offline')return false;
  const reviewer=brief.reviewer||env.VIDEO_STUDIO_REVIEWER?.trim()||'gemini';
  if(!['gemini','twelvelabs'].includes(reviewer))throw new ReviewerRequiredError('VIDEO_STUDIO_REVIEWER must be twelvelabs or gemini');
  return reviewer==='twelvelabs';
}
export class ReviewerRequiredError extends Error {
  readonly code='REVIEW_REQUIRED';
  constructor(message:string){super(message);this.name='ReviewerRequiredError';}
}
export function assertReviewerReady(brief:{mode?:string;reviewer?:string},env:NodeJS.ProcessEnv=process.env) {
  if(requiresTwelveLabs(brief,env)&&!env.TWELVELABS_API_KEY?.trim())
    throw new ReviewerRequiredError('Add TWELVELABS_API_KEY to .env before live production. Required TwelveLabs review is unavailable; no production requests submitted.');
}
