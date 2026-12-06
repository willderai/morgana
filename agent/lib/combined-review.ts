import {reviewExport} from './review.js';
/** Neither reviewer can erase the other's defects or substitute technical QA for creative judgment. */
export function combineReviews(peer:any,model:any){return {...peer,passed:peer.passed===true&&model.passed===true,defects:[...(peer.defects??[]),...(model.defects??[])],limitations:[...(peer.limitations??[]),...(model.limitations??[])],modelAudiovisualReview:model,mode:'seven-criteria-peer-plus-model-audiovisual'};}
export function combinedReviewService(peer:any){return async(brief:any,research:any,storyboard:any,editing:any,dir:string)=>{
 try{return combineReviews(peer,await reviewExport(brief,research,storyboard,editing,dir));}
 catch(error){return combineReviews(peer,{passed:false,defects:[],status:'unavailable',error:error instanceof Error?error.message:String(error),limitations:['The single model audiovisual review attempt failed. No automatic retry; audible assessment remains incomplete.']});}
};}
