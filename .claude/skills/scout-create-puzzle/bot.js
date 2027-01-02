(function(){const P=Forest.Puzzles;Forest.Puzzles=class extends P{constructor(...a){super(...a);window.__pz=this;}};})();
const log=[];const L=(...a)=>log.push(a.join(' '));
const sleepG=ms=>new Promise(r=>{const t=performance.now()+ms;const id=setInterval(()=>{if(performance.now()>=t){clearInterval(id);r();}},2);});
const until=async(f,ms=15000)=>{const t=performance.now()+ms;while(performance.now()<t){if(f())return true;await sleepG(16);}return false;};
const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code,bubbles:true}));
const tap=async(code,ms=80)=>{key(code,true);await sleepG(ms);key(code,false);};
const G=()=>Forest.Config.GROUND_Y;
const f2=v=>v.toFixed(2);
const sw=id=>__pz.switches.find(s=>s.id===id);
const door=x=>__pz.doors.find(d=>Math.abs(d.x-x)<0.01);
const crateNear=(x,y)=>__pz.blocks.reduce((b,e)=>!b||Math.hypot(e.startX-x,e.startY-y)<Math.hypot(b.startX-x,b.startY-y)?e:b,null);
const boy=()=>`boy ${f2(__p.x)},${f2(__p.y-G())}`;
async function place(x,h){__p.x=x;__p.y=G()+h+0.03;__p.velocityX=0;__p.velocityY=0;__p.facing=1;await sleepG(350);}
async function walkTo(x,ms=8000){const d=Math.sign(x-__p.x);if(!d)return true;const k=d>0?'ArrowRight':'ArrowLeft';const tr=[];let n=0;key(k,true);const ok=await until(()=>{if(n++%15===0)tr.push(`${f2(__p.x)}/${f2(__p.y-G())}/${f2(__p.velocityX||0)}/${__p.state}`);return (__p.x-x)*d>=0;},ms);key(k,false);await sleepG(150);if(!ok)L("    walk blocked going to",f2(x),"at",boy(),"trace",tr.slice(0,12).join(' '));if(!ok)__pz.terrain.solids.filter(s=>!s.isGone&&s.right>__p.x-2.5&&s.left<__p.x+1).forEach(s=>L("      solid",f2(s.left),f2(s.right),f2(s.bottom-G()),f2(s.top-G()),s.isCrate?"crate":"",s.isGround?"ground":"",__pz.blocks.map(b=>b.solid===s?("block start "+f2(b.startX)+" x "+f2(b.x)):"").join("")));return ok;}
async function pushTo(crate,x,ms=12000){const d=Math.sign(x-crate.x);const k=d>0?'ArrowRight':'ArrowLeft';key(k,true);const ok=await until(()=>(crate.x-x)*d>=0||!crate.isGrounded,ms);key(k,false);await sleepG(250);return ok&&!crate.isAway;}
/** A full double jump that steers to land at x = target; true when he lands at about height `onto`. */
async function doubleJump(target,onto){const trace=[];
 const steer=()=>{const dx=target-__p.x;const want=Math.abs(dx)<0.12?0:Math.sign(dx);key('ArrowRight',want>0);key('ArrowLeft',want<0);};
 const tick=async()=>{steer();trace.push(f2(__p.x)+'/'+f2(__p.y-G()));await sleepG(16);};
 key('Space',true);await sleepG(40);
 let t=performance.now()+5000;while(performance.now()<t&&__p.velocityY>0.2)await tick();
 key('Space',false);await tick();key('Space',true);await tick();await tick();
 t=performance.now()+5000;while(performance.now()<t&&__p.velocityY>0.2)await tick();
 key('Space',false);t=performance.now()+6000;while(performance.now()<t&&!__p.isGrounded)await tick();
 for(let i=0;i<45&&__p.isGrounded;i++)await tick();key('ArrowRight',false);key('ArrowLeft',false);await sleepG(200);
 const okLand=Math.abs((__p.y-G())-onto)<0.15;if(!okLand)L('    jump trace',trace.filter((_,i)=>i%6===0).join(' '));return okLand;}
/** Walk off the edge (dir -1 left, 1 right), then brake in the air so he drops close to it. */
async function stepOff(dir){const k=dir<0?'ArrowLeft':'ArrowRight';const k2=dir<0?'ArrowRight':'ArrowLeft';key(k,true);await until(()=>!__p.isGrounded,4000);key(k,false);key(k2,true);await sleepG(110);key(k2,false);await until(()=>__p.isGrounded,3000);await sleepG(200);}
/** Keep pushing right through the crate's tip onto a lift or ferry, until it's at x (false if it was lost). */
async function pushOnto(crate,x,ms=4000){key('ArrowRight',true);const ok=await until(()=>crate.x>=x||crate.isAway,ms);key('ArrowRight',false);await sleepG(150);return ok&&!crate.isAway;}
async function hopPast(x,ms=10000){key('ArrowRight',true);const t=performance.now()+ms;
 while(performance.now()<t&&__p.x<=x){if(__p.isGrounded){key('Space',true);await sleepG(250);key('Space',false);await sleepG(40);key('Space',true);await sleepG(200);key('Space',false);}await sleepG(30);}
 key('ArrowRight',false);await sleepG(200);return __p.x>x;}
async function swing(){await tap('KeyJ');await sleepG(450);}
const ok=(name,v)=>{L("   ",v?"ok  ":"FAIL",typeof name==="function"?name():name);if(!v)window.__fails=(window.__fails||0)+1;return v;};

const S={
 async highLever(p,h,ids){const o=p.o;const c=crateNear(o+1.5,G()+h);const gate=door(p.exit);
  await place(o+0.6,h);
  ok('gate shut at the start',!gate.isOpen);
  ok(()=>`crate pushed to the ledge (${f2(c.x)})`,await pushTo(c,o+5.2));
  await place(c.x,h+1);ok('stood on the crate',Math.abs(__p.y-G()-(h+1))<0.1);
  ok(()=>`double jump onto the high ledge (${boy()})`,await doubleJump(o+6.8,h+p.hi));
  await walkTo(o+6.9);__p.facing=1;await swing();
  ok('lever thrown, gate open',sw(ids[0]).isOn&&gate.isOpen);
  ok('through the gate',await hopPast(p.exit+0.6));},
 async dropCrate(p,h,ids){const o=p.o;const c=crateNear(o+3.5,G()+h+p.lo);const gate=door(p.exit);
  await place(o+0.9,h);ok("gate shut at the start",!gate.isOpen);
  ok(()=>`double jump onto the ledge (${boy()})`,await doubleJump(o+2.5,h+p.lo));
  L("    dbg before push",boy(),"crate",f2(c.x),f2(c.y-G()),c.isGrounded);const pushed=await pushTo(c,o+9);L("    dbg after push",pushed,boy(),"crate",f2(c.x),f2(c.y-G()),c.isGrounded);await until(()=>c.isGrounded,3000);await sleepG(400);
  ok(()=>`crate pushed off, landed at ${f2(c.x)},${f2(c.y-G())}`,Math.abs(c.x-(o+7.5))<0.6);
  ok('button down, gate open',sw(ids[0]).isOn&&gate.isOpen);
  ok('through the gate',await hopPast(p.exit+0.6));},
 async timedPerch(p,h,ids){const o=p.o;const c=crateNear(o+1.5,G()+h);const gate=door(p.exit);
  await place(o+0.6,h);ok('gate shut at the start',!gate.isOpen);
  ok(()=>`crate pushed to the ledge (${f2(c.x)})`,await pushTo(c,o+5.2));
  await place(c.x,h+1);
  ok(()=>`double jump onto the high ledge (${boy()})`,await doubleJump(o+6.8,h+p.hi));
  await walkTo(o+8);await until(()=>sw(ids[0]).isOn,2000);ok(()=>`timed button down (${p.timer}s), gate open`,sw(ids[0]).isOn&&gate.isOpen);
  key('ArrowRight',true);let openWhenPassed=null;const t0=performance.now();
  await until(()=>{if(openWhenPassed===null&&__p.x>p.exit-0.3)openWhenPassed=gate.isOpen&&gate.shown<0.5;return __p.x>p.exit+0.6;},8000);key('ArrowRight',false);
  const left=sw(ids[0]).timeLeft;ok(()=>`raced through before it shut (${f2((performance.now()-t0)/1000)}s used, ${f2(left)}s to spare)`,openWhenPassed&&__p.x>p.exit+0.6);},
 async airlock(p,h,ids){const o=p.o;const c=crateNear(o+4,G()+h);const A=door(o+6.5),B=door(o+11),E=door(p.exit);
  await place(o+0.2,h);ok('A shut, B open (inverted), exit shut at the start',!A.isOpen&&B.isOpen&&!E.isOpen);
  __p.facing=1;await swing();ok(()=>`lever thrown: A opens, B shuts, crate whole (${f2(c.x)})`,sw(ids[0]).isOn&&A.isOpen&&!B.isOpen&&!c.isAway);
  ok(()=>`crate pushed through A (${f2(c.x)})`,await pushTo(c,o+8));
  await until(()=>!sw(ids[0]).isOn,8000);await sleepG(900);
  ok(()=>`lever sprang back: A shut, B open, boy inside (${boy()})`,!A.isOpen&&B.isOpen&&__p.x>o+6.6&&__p.x<o+11);
  ok(()=>`crate pushed through B onto the button (${f2(c.x)})`,await pushTo(c,o+13.8));await sleepG(300);
  ok('button down, exit open',sw(ids[1]).isOn&&E.isOpen);
  ok('through the exit',await hopPast(p.exit+0.6));},
 async liftUp(p,h,ids){const o=p.o;const c=crateNear(o+2.8,G()+h);const gate=door(p.exit);
  const lift=__pz.terrain.movingPlatforms.find(m=>Math.abs(m.start.x-p.lift)<0.05);const tr=()=>(lift.top-lift.start.y)/lift.move.dy;
  ok('gate shut at the start, lift found',!gate.isOpen&&lift);
  await place(o+2.0,h);await until(()=>tr()>0.5,20000);await until(()=>tr()<0.02,20000);await sleepG(2000);
  ok(()=>`crate pushed onto the lift at the bottom (${f2(c.x)})`,await pushOnto(c,o+5.0)&&c.support===lift);
  ok(()=>`boy rides the lift too (${boy()})`,__p.isGrounded&&__p.x>o+3.6&&__p.x<o+6.6);
  await until(()=>tr()>0.97,15000);
  await pushTo(c,o+8);await until(()=>c.isGrounded,3000);await sleepG(300);
  ok(()=>`crate pushed off at the top onto the high button (${f2(c.x)},${f2(c.y-G())})`,sw(ids[0]).isOn&&gate.isOpen);
  ok('through the gate',await hopPast(p.exit+0.6));},
 async cascade(p,h,ids){const o=p.o;const b=crateNear(o+5,G()+h+2*p.lo);const gate=door(p.exit);
  await place(o-0.3,h);ok("gate shut at the start",!gate.isOpen);
  ok(()=>`double jump onto the middle ledge (${boy()})`,await doubleJump(o+1.2,h+p.lo));
  ok(()=>`double jump onto the top ledge (${boy()})`,await doubleJump(o+3.6,h+2*p.lo));
  await pushTo(b,o+9);await until(()=>b.isGrounded,3000);await sleepG(300);
  ok(()=>`crate dropped onto the middle ledge (${f2(b.x)},${f2(b.y-G())})`,Math.abs(b.y-G()-(h+p.lo))<0.05);
  await stepOff(-1);
  ok(()=>`down on the middle ledge (${boy()})`,Math.abs(__p.y-G()-(h+p.lo))<0.1);
  await pushTo(b,o+11);await until(()=>b.isGrounded,3000);await sleepG(300);
  ok(()=>`crate dropped onto the raised button (${f2(b.x)},${f2(b.y-G())})`,sw(ids[0]).isOn&&gate.isOpen);
  ok('through the gate',await hopPast(p.exit+0.6));},
 async ferry(p,h,ids){const o=p.o;const c=crateNear(o+2.8,G()+h);const gate=door(p.exit);
  const fe=__pz.terrain.movingPlatforms.find(m=>Math.abs(m.start.x-p.ferry)<0.05);const tr=()=>(fe.left-fe.start.x)/fe.move.dx;
  ok('gate shut at the start, ferry found',!gate.isOpen&&fe);
  await place(o+2.0,h);await until(()=>tr()>0.5,20000);await until(()=>tr()<0.03,20000);await sleepG(2000);
  ok(()=>`crate pushed onto the ferry (${f2(c.x)})`,await pushOnto(c,o+5.0)&&c.support===fe);
  ok(()=>`boy on the ferry too (${boy()})`,__p.isGrounded&&__p.groundSurface===fe);
  await until(()=>tr()>0.97,15000);
  await pushTo(c,o+12);await until(()=>c.isGrounded,3000);await sleepG(300);
  ok(()=>`crate dropped into the slot, on the button (${f2(c.x)},${f2(c.y-G())})`,sw(ids[0]).isOn&&gate.isOpen);
  ok('across the crate and through the gate',await hopPast(p.exit+0.6));},
 /** A big puzzle (levels 8-22): plays its steps from bot-plans.json one by one; stops at the first that fails. */
 async scripted(p,h){const o=p.o;const X=u=>o+u;const lv=()=>__p.y-G()-h;const pzl=__pz;const f=v=>typeof v==='number'?f2(v):v;
  const near=(list,u)=>list.reduce((m,e)=>!m||Math.abs(e.x-X(u))<Math.abs(m.x-X(u))?e:m,null);
  const [from,to]=p.patch;const crates=pzl.blocks.filter(c=>c.startX>=from&&c.startX<=to);
  const movers=pzl.terrain.movingPlatforms.filter(m=>m.start.x>=from&&m.start.x<=to);
  const tr=m=>m.move.dy?(m.top-m.start.y)/m.move.dy:(m.left-m.start.x)/m.move.dx;
  const steerTo=x=>{const d=x-__p.x;const w=Math.abs(d)<0.12?0:Math.sign(d);key('ArrowRight',w>0);key('ArrowLeft',w<0);};
  const letGo=()=>{key('ArrowRight',false);key('ArrowLeft',false);key('Space',false);};
  const settled=async(ms=5000)=>{const v=await until(()=>__p.isGrounded,ms);await sleepG(200);return v;};
  const hopTo=async x=>{await settled();key('Space',true);const t=performance.now()+4000;await until(()=>{steerTo(x);return !__p.isGrounded;},500);await until(()=>{steerTo(x);return __p.isGrounded||performance.now()>t;},4000);letGo();await sleepG(200);if(Math.abs(__p.x-x)>0.3)await walkTo(x,1500);return Math.abs(__p.x-x)<0.9;};
  // On a slippery floor: steer against the slide until he stands
  const brake=async()=>{if(!__p.isGrounded||Math.abs(__p.velocityX)<0.8)return;const d=Math.sign(__p.velocityX);const k=d>0?'ArrowLeft':'ArrowRight';key(k,true);await until(()=>__p.velocityX*d<0.4||!__p.isGrounded,1200);key(k,false);};
  const does={
   go:async u=>{const r=await walkTo(X(u),14000);await brake();return r;},
   land:()=>settled(),
   jump:async(u,v)=>{await settled();return doubleJump(X(u),h+v);},
   hopOver:u=>hopTo(X(u)),
   behind:async i=>{await settled();const c=crates[i];for(let k=0;k<3&&__p.x>c.x-0.7;k++)await hopTo(c.x-1.0);return __p.x<c.x-0.65;},
   far:async i=>{await settled();const c=crates[i];for(let k=0;k<3&&__p.x<c.x+0.7;k++)await hopTo(c.x+1.0);return __p.x>c.x+0.65;},
   on:async i=>{await settled();const c=crates[i];await doubleJump(c.x,c.y-G()+1);return Math.abs(__p.y-c.y-1)<0.1;},
   push:async(i,u)=>{const c=crates[i];for(let k=0;k<4;k++){const y=c.y;if(!await pushTo(c,X(u),20000))return false;if(Math.abs(c.x-X(u))<0.15)return true;await until(()=>c.isGrounded,4000);if(c.isAway)return false;if(y-c.y>0.5)return true;}return false;},
   settle:async(i,u,v)=>{const c=crates[i];await until(()=>c.isGrounded,4000);await sleepG(250);return Math.abs(c.x-X(u))<0.7&&Math.abs(c.y-G()-h-v)<0.1;},
   pushOn:async(i,u,m)=>await pushOnto(crates[i],X(u))&&crates[i].support===movers[m]&&__p.isGrounded,
   liftAt:async(m,when)=>{const l=movers[m];if(when==='top'||when==='end')return until(()=>(1-tr(l))*Math.abs(l.move.dy||l.move.dx)<0.05,30000);if(when.endsWith('New'))await until(()=>tr(l)>0.5,30000);return until(()=>tr(l)*Math.abs(l.move.dy||l.move.dx)<0.05,30000);},
   liftOver:(m,v)=>until(()=>movers[m].top-G()-h>=v,20000),
   lever:async(id,u,state)=>{await settled();const s=sw(id);const want=state!=='off';for(let k=0;k<8&&s.isOn!==want;k++){const right=__p.x>s.x;const off=Math.abs(__p.x-s.x);if(off<0.3||off>1.1){await walkTo(s.x+(right?0.75:-0.75),20000);await brake();await sleepG(300);await settled();if(Math.abs(__p.x-s.x)>1.1&&k<7)continue;}const r2=__p.x>s.x;await tap(r2?'ArrowLeft':'ArrowRight',40);await swing();}return s.isOn===want;},
   isOn:async id=>until(()=>sw(id).isOn,2000),
   open:async u=>{const d=near(pzl.doors,u);return until(()=>d.isOpen&&d.shown<1,3000);},
   shut:async u=>{const d=near(pzl.doors,u);return until(()=>!d.isOpen,1500);},
   hop:u=>hopPast(X(u),25000),
   bounce:async(pad,u,v)=>{await settled();const x0=X(pad);for(let k=0;k<4;k++){let down=false;if(await until(()=>{steerTo(x0);if(__p.isGrounded&&!down){down=true;key('Space',true);}return __p.velocityY>10;},1600))break;key('Space',false);await sleepG(60);}key('Space',false);await until(()=>{steerTo(__p.velocityY>2&&Math.abs(X(u)-__p.x)>9?x0:X(u));return __p.isGrounded&&__p.velocityY<=0;},6000);letGo();await sleepG(200);return Math.abs(lv()-v)<0.15;}
  };
  does.ferryAt=does.liftAt;
  await place(X(p.steps[0][1]),h);
  // Where he has been lately, and the lifts, for the log when a step fails
  const track=[];const watch=setInterval(()=>{track.push(f2(__p.x-o)+','+f2(lv())+(movers.length?'('+movers.map(m=>f2(m.top-G()-h)).join(' ')+')':''));if(track.length>40)track.shift();},150);
  for(const [op,...args] of p.steps){const good=await does[op](...args);letGo();
   if(!ok(()=>[op,...args.map(f)].join(' ')+'  | boy '+f2(__p.x-o)+','+f2(lv())+(crates.length?' crates '+crates.map(c=>f2(c.x-o)+','+f2(c.y-G()-h)).join(' '):''),good)){L('    lately',track.join(' '));clearInterval(watch);return;}}
  clearInterval(watch);}
};

(async()=>{const plan=window.__plans[Number(new URLSearchParams(location.search).get('campaignTest'))-1];
 await until(()=>window.__p&&window.__pz,20000);const btn=document.getElementById('loading-continue');const ls=document.getElementById('loading-screen');
 for(let i=0;i<8&&getComputedStyle(ls).display!=='none';i++){btn.click();await sleepG(800);}await sleepG(1000);
 if(window.__imp)(__imp.list||[]).forEach(e=>{if(e.kind==='glitch')e.skip=0;if(e.kind==='bassDrop')__imp.state.bassTimer=1e9;});L(`L${plan.level} ${plan.world} D ${plan.D} h ${plan.h}`);
 const only=Number(new URLSearchParams(location.search).get("only"));for(let k=0;k<plan.puzzles.length;k++){if(only&&only!==k+1)continue;const p=plan.puzzles[k],t0=performance.now();const id=101+10*k;L(' ',p.kind,'at',p.o);
  try{__p.invulnerableSeconds=1e9;await (p.steps?S.scripted({patch:plan.patch,...p},plan.h):S[p.kind](p,plan.h,[id,id+1]));}catch(e){ok('EXCEPTION '+e.message,false);}
  L('   ',p.kind,'took',Math.round((performance.now()-t0)/1000),'s');
  for(const k2 of ['ArrowRight','ArrowLeft','Space'])key(k2,false);}
})().catch(e=>L('EXC',e.stack)).finally(()=>{const p=document.createElement('pre');p.id='__out';p.textContent='RESULT\n'+log.join('\n')+'\nFAILS '+(window.__fails||0)+'\nEND';document.body.append(p);window.__stopClock();});
