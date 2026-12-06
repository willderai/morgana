/** Local shot seconds: anticipation → reveal → comprehension hold → bridge. */
export const hypePacing={anticipation:[0,1.15],reveal:[1.15,2.45],ahaHold:[2.45,3.1],settle:[3.1,4.5]} as const;
export function hypeCameraPhase(time:number){if(time<1.15)return 'anticipation';if(time<2.45)return 'reveal';if(time<3.1)return 'aha-hold';if(time<4.5)return 'settle';return 'bridge';}

/** Authored phonk arrangement: near-silence before the global 30s drop. */
export function hypeMusicEnvelope(time:number){
 if(time>=50.7&&time<51)return 1-.18*((time-50.7)/.3);
 if(time>=51&&time<55)return .82+.33*((time-51)/4);
 if(time>=55)return 1.15;
 if(time<27.8)return 1;
 if(time<28)return 1-.98*((time-27.8)/.2);
 if(time<30)return .02;
 if(time<30.08)return .02+.98*((time-30)/.08);
 return 1;
}
export function hypeImpactPhase(time:number){return time<28?'drive':time<30?'anticipation':time<30.35?'impact':'hold';}
