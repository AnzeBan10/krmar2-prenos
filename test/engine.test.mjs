import { solve } from '../www/js/animator.js';
import { EXERCISES } from '../www/js/exercises.js';
import { RepCounter } from '../www/js/coach-engine.js';
globalThis.performance ??= { now: () => Date.now() };
function interp(a,b,t){ if(typeof a==='number')return a+(b-a)*t; if(Array.isArray(a))return a.map((v,i)=>interp(v,b[i],t)); if(a&&typeof a==='object'){const o={};for(const k in a)o[k]=k in b?interp(a[k],b[k],t):a[k];return o;} return a;}
function toLm(p){
  const j=solve(p); const lm=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:1}));
  const P=(k)=>({x:j[k][0]/200,y:j[k][1]/200,z:0,visibility:1});
  if(p.view==='front'){
    const m={11:'shL',12:'shR',13:'elL',14:'elR',15:'wrL',16:'wrR',23:'hipL',24:'hipR',25:'knL',26:'knR',27:'anL',28:'anR',29:'anL',30:'anR',31:'toeL',32:'toeR',0:'head'};
    for(const i in m) lm[i]=P(m[i]);
  } else {
    const m={11:'sh',12:'sh',13:'elN',14:'elF',15:'wrN',16:'wrF',23:'hip',24:'hip',25:'knN',26:'knF',27:'anN',28:'anF',31:'toeN',32:'toeF',0:'head'};
    for(const i in m) lm[i]=P(m[i]);
    lm[29]={...lm[27],x:lm[27].x-0.02}; lm[30]={...lm[28],x:lm[28].x-0.02};
  }
  return lm;
}
let fails=0;
for (const ex of EXERCISES.filter(e=>e.track && !e.track.hold && e.cam)) {
  const fr=ex.anim.frames; if(fr.length!==2){continue;}
  const rc=new RepCounter(ex); let t=0;
  // start at rest pose: determine which frame is 'rest' by metric
  for(let rep=0;rep<4;rep++) for(const [a,b] of [[0,1],[1,0]]) for(let k=0;k<=20;k++){ t+=33; rc.update(toLm(interp(fr[a].p,fr[b].p,k/20)),null,1,t); }
  const s=rc.summary();
  const ok = s.reps>=3;
  if(!ok) fails++;
  console.log((ok?'OK  ':'FAIL')+' '+ex.id.padEnd(16)+' reps='+s.reps+' correct='+s.correct+' tips='+JSON.stringify(s.tips.map(x=>x.m)));
}
for (const ex of EXERCISES.filter(e=>e.track && e.track.hold)) {
  const rc=new RepCounter(ex); let t=0; for(let k=0;k<60;k++){t+=100; rc.update(toLm(ex.anim.frames[0].p),null,1,t);} console.log('HOLD', ex.id, JSON.stringify(rc.summary()));
}
// negativni testi: plitev počep in povešeni boki pri sklecah
{
  const ex=EXERCISES.find(e=>e.id==='squat'); const rc=new RepCounter(ex); let t=0;
  const shallow={...ex.anim.frames[1].p, hip:[90,120], torso:165};
  for(let rep=0;rep<3;rep++) for(const [a,b] of [[ex.anim.frames[0].p,shallow],[shallow,ex.anim.frames[0].p]]) for(let k=0;k<=20;k++){t+=33; rc.update(toLm(interp(a,b,k/20)),null,1,t);}
  const s=rc.summary(); console.log('NEG squat shallow', JSON.stringify(s)); if(s.correct!==0||s.reps<2) process.exit(1);
}
{
  const ex=EXERCISES.find(e=>e.id==='pushup'); const rc=new RepCounter(ex); let t=0;
  const sag=(p)=>({...p, torso:p.torso+22, hip:[p.hip[0],p.hip[1]+14]});
  const A=sag(ex.anim.frames[0].p), B=sag(ex.anim.frames[1].p);
  for(let rep=0;rep<3;rep++) for(const [a,b] of [[A,B],[B,A]]) for(let k=0;k<=20;k++){t+=33; rc.update(toLm(interp(a,b,k/20)),null,1,t);}
  const s=rc.summary(); console.log('NEG pushup sag', JSON.stringify(s));
}

// muscle-up: cel gib šteje, navaden zgib ne
{
  const ex=EXERCISES.find(e=>e.id==='muscle_up'); const F=ex.anim.frames.map(f=>f.p);
  const run=(seq)=>{const rc=new RepCounter(ex); let t=0; for(let r=0;r<3;r++) for(let i=0;i<seq.length-1;i++) for(let k=0;k<=20;k++){t+=33; rc.update(toLm(interp(F[seq[i]],F[seq[i+1]],k/20)),null,1,t);} return rc.summary();};
  const full=run([0,1,2,3,2,1,0]), pull=run([0,1,0]);
  console.log('MU full', JSON.stringify(full), 'pull-only', JSON.stringify(pull));
  if(full.correct<2 || pull.reps!==0) fails++;
}
process.exit(fails?1:0);
