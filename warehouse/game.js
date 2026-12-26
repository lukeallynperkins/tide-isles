/* Spooky Dark Warehouse: screens, touch, sound, the dark, and keeping two or three devices in step.
   One device (the "keeper") runs the monsters. Your own kid always moves on your device at once. */
(function(){
'use strict';
const SOLO=!!window.SOLO,{W,H,BOX,DOOR,K,MON,clamp,dist,r2}=Sim,{INK,PEN,COL,PAPER,TAU,hash}=Art;
const $=q=>document.querySelector(q),now=()=>performance.now(),NAME=['Orange','Blue','Purple'],ALL=[0,1,2];
const store=(k,v)=>{try{if(v===undefined)return localStorage['spooky_'+k];localStorage['spooky_'+k]=v}catch(_){}};
let S=null,V=null,keeper=false,ep=0,ks=-1,inp=[null,null,null],bots=[null,null,null],buf=[],fill=0,mask=0,cd=0,t0=0,fg=now(),lastFx=0,synced=false,gid=0;
let off=0,dev=0,gap=66,lastT=0,lastR=0;
/* L: my own kid, as this device knows it */
const L={x:9,y:13,fx:1,fy:0,n0:0,n1:0,a:null,h:null,c0:0,box:-1,mv:0,sw:0,face:1,pb:0};
const D=ALL.map(()=>({x:9,y:13,mv:0,sw:0,face:1,sc:0}));

/* ---------- network glue ---------- */
const net=SOLO?{seat:-1,taken:()=>true,here:()=>true,link:[1,1,1],rec:[],heard:[0,0,0],say(){},sit:async i=>{net.seat=i;return true},leave(){net.seat=-1},start(){},ready:true,online:true}
  :Net({change:()=>{if(!playing())lobby()},msg:hear,bumped:i=>{note('Someone else just took '+NAME[i]+'. Pick again.');quit();lobby()},name:()=>NAME[me()]||''});
const me=()=>net.seat,others=()=>ALL.filter(i=>i!==me()),away=i=>!SOLO&&!!(net.rec[i]&&net.rec[i].aw),playing=()=>!!S&&me()>=0;
function begin(mode,night){ // whoever taps the picture keeps the monsters
  ep=Math.max(ep,mx)+1+Math.floor(Math.random()*3);ks=me();keeper=true;const was=S?S.H.map(h=>h.on):[0,0,0],on=ALL.map(i=>i===me()?1:SOLO?2:net.taken(i)&&!away(i)?1:0);
  if(on.filter(Boolean).length<2){const f=others();on[f.find(i=>was[i])??f[0]]=2} // nobody plays alone
  S=Sim.make(1+Math.floor(Math.random()*9e8),mode,night,on);bots=[null,null,null];mask=0;cd=0;t0=now();buf=[];V=S;fresh();show('game');
}
function fresh(){ // a new game, or I have just come back to one
  const h=S.H[me()];gid=S.gid;Object.assign(L,{x:h.x,y:h.y,fx:h.fx||1,fy:h.fy||0,n0:Math.max(L.n0,h.n0),n1:Math.max(L.n1,h.n1),a:null,h:null,c0:0,box:h.hid,sw:0,pb:0});
  lastFx=S.fn;synced=true;fill=0;fxq=[];pop=[];bits=[];bub=[];trk={};S.H.forEach((q,i)=>{D[i].x=q.x;D[i].y=q.y;D[i].face=q.fx<0?-1:1});cam=null;light=0;
  if(endOn&&S.ph==='play')hideEnd();
}
let mx=0,ign=0; // the newest game number heard, and the finished game I walked away from
function hear(i,m){
  if(m.s){mx=Math.max(mx,m.e||0);if(m.s.g===ign)return;
    if(!S||m.e>ep||m.e===ep&&(i<ks||i===ks)){
      if(me()<0)return;
      const s=Sim.unpack(m.s),T=now();keeper=false;if(ks!==i||m.e!==ep||s.gid!==gid){buf=[];off=T-m.T;dev=20;gap=80;lastT=0}
      ks=i;ep=m.e;mask=m.z[0];cd=m.z[1];
      const o=T-m.T;dev+=(Math.abs(o-off)-dev)*.1;off+=(o-off)*(o<off?.3:.05);if(lastT)gap+=(clamp(m.T-lastT,20,900)-gap)*.1;lastT=m.T;lastR=T;
      buf.push({T:m.T,S:s});if(buf.length>14)buf.shift();S=s;
      if(s.gid!==gid||!synced)fresh();
      if(!$('#game').classList.contains('on'))show('game');
      queueFx(s);
    }
  }
  if(m.e===ep&&m.q)inp[i]=m.q;
}
const myInput=()=>synced?{g:gid,x:r2(L.x),y:r2(L.y),fx:r2(L.fx),fy:r2(L.fy),a:L.a,h:L.h,fl:fill}:{g:0};
let sayN=0;
setInterval(()=>{
  if(!playing()||SOLO||document.hidden)return;sayN++;
  const m={e:ep,q:myInput()};if(keeper){if(sayN%2)return;m.s=Sim.pack(S);m.T=Math.round(now());m.z=[mask,r2(cd)]}
  net.say(m);
},33);
setInterval(()=>{ // has the keeper gone? then the first device still here takes over
  if(!playing()||SOLO||document.hidden||keeper||now()-Math.max(lastR,fg)<2800)return;
  for(let i=0;i<me();i++)if(i!==ks&&Date.now()-net.heard[i]<2000)return;
  S=buf.length?buf[buf.length-1].S:S;keeper=true;ep++;ks=me();buf=[];t0=now()-2000;lastFx=S.fn;bots=[null,null,null];
},250);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){fg=now();if(!SOLO){synced=false;keeper=false;wake()}}else hum(0)});
function quit(){S=null;V=null;keeper=false;buf=[];gid=0;synced=false;hideEnd();ks=-1;hum(0);show('lobby')}

/* ---------- the loop ---------- */
let last=now();
function frame(){
  requestAnimationFrame(frame);const t=now(),dt=Math.min(.05,(t-last)/1000);last=t;
  if(!playing()){if($('#lobby').classList.contains('on'))lobbyArt(t);return}
  if(keeper){
    if(!SOLO){
      let k=0;for(const i of others()){const h=S.H[i],here=net.here(i),q=inp[i],hi=here&&q&&q.g===S.gid;
        if(h.on===2&&hi){h.on=1;bots[i]=null}
        if(!h.on&&hi&&S.mode==='team'&&S.ph==='play')Sim.join(S,i);
        if(h.on===1&&!here&&t-t0>4000)k|=1<<i}
      if(S.ph!=='play')k=0;if(!k&&mask)cd=3;mask=k;
      if(mask&&(fill||inp.some((q,i)=>q&&q.fl&&i!==me()&&net.here(i)))){for(const i of ALL)if(mask>>i&1){S.H[i].on=2;bots[i]=null}mask=0;cd=2;fill=0}
    }
    if(cd>0&&!mask)cd=Math.max(0,cd-dt);
    if(!mask&&cd<=0&&!(SOLO&&document.hidden)){
      const I=ALL.map(i=>{if(i===me())return synced?myInput():null;if(S.H[i].on===2){if(!bots[i])bots[i]=Bot(i,.55);return bots[i].tick(S,dt)}const q=inp[i];return q&&q.g===S.gid?q:null});
      if(!synced)fresh();
      Sim.step(S,dt,I);queueFx(S);
    }
    V=S;
  }else{V=blend(t);if(!mask)fill=0}
  if(!V)return;
  own(dt,t);runFx(t);draw(t,dt);
  if(V.ph!=='play'&&!endOn){endOn=1;stick.id=null;const g=gid;setTimeout(()=>{if(S&&S.ph!=='play'&&g===gid)showEnd()},V.ph==='win'?2800:1900)}
}
let endOn=0;
const late=()=>clamp(gap*1.15+dev*2.2,55,700);
/* the other device draws a moment behind the keeper, sliding between the last two reports */
function blend(t){
  const n=buf.length;if(!n)return S;const T=t-off-late();let a=buf[n-1],b=null;
  for(let i=n-1;i>=0;i--)if(buf[i].T<=T||i===0){a=buf[i];b=buf[i+1]||null;break}
  if(!b)return a.S;const k=clamp((T-a.T)/(b.T-a.T||1),0,1),m={},z=buf[n-1].S,mix=(p,q)=>Object.assign({},q,{x:p.x+(q.x-p.x)*k,y:p.y+(q.y-p.y)*k});
  for(const e of b.S.E)m[e.id]=e;
  const o=Object.assign({},z);o.E=a.S.E.filter(e=>m[e.id]).map(e=>mix(e,m[e.id]));o.H=z.H.map((h,i)=>Object.assign({},h,{x:a.S.H[i].x+(b.S.H[i].x-a.S.H[i].x)*k,y:a.S.H[i].y+(b.S.H[i].y-a.S.H[i].y)*k}));return o;
}

/* ---------- my own kid ---------- */
const stick={id:null,x:0,y:0,cx:0,cy:0},btn=[{id:null,at:-1e9},{id:null,at:-1e9}],keysD=new Set();
function vec(){
  let x=0,y=0;if(stick.id!==null){x=(stick.cx-stick.x)/38;y=(stick.cy-stick.y)/38}
  if(keysD.has('a')||keysD.has('arrowleft'))x-=1;if(keysD.has('d')||keysD.has('arrowright'))x+=1;if(keysD.has('w')||keysD.has('arrowup'))y-=1;if(keysD.has('s')||keysD.has('arrowdown'))y+=1;
  const l=Math.hypot(x,y);if(l<.22)return[0,0];return l>1?[x/l,y/l]:[x,y];
}
const live=()=>!mask&&cd<=0&&V.ph==='play';
function own(dt,t){
  const i=me(),h=S.H[i];L.c0=Math.max(0,L.c0-dt);L.sw=Math.max(0,L.sw-dt*4.2);D.forEach(d=>d.sw=Math.max(0,d.sw-dt*4.2));
  if(!synced)return;
  if(!L.h||h.n1>=L.h[0])L.box=h.hid;                               // the keeper has heard me: what it says goes
  L.mv=0;
  if(h.dn){L.x=h.x;L.y=h.y;L.a=null}
  else if(live()){const[x,y]=vec();
    if(L.box>=0){if((x||y)&&stick.moved)hide(-1)}
    else if(x||y){[L.x,L.y]=Sim.walk(L.x,L.y,x*K.kid*dt,y*K.kid*dt,.34);const l=Math.hypot(x,y);L.fx=x/l;L.fy=y/l;L.mv=l;if(Math.abs(x)>.15)L.face=x>0?1:-1}
    if(L.pb>0){L.pb-=dt;if(L.c0<=0)hit()}
    if(btn[0].id!==null&&L.c0<=0&&t-btn[0].at>250)hit();
  }
  Object.assign(D[i],{x:L.x,y:L.y,mv:L.mv,sw:L.sw,face:L.face});
  for(const o of others()){const q=V.H[o],d=D[o],k=1-Math.exp(-dt*18),dx=q.x-d.x,dy=q.y-d.y;d.mv=Math.hypot(dx,dy)>.04?1:Math.max(0,d.mv-dt*8);d.x+=dx*k;d.y+=dy*k;if(Math.abs(q.fx)>.15)d.face=q.fx>0?1:-1}
}
function hit(){
  if(!S||!live()||S.H[me()].dn||L.box>=0)return;if(L.c0>0){if(L.c0<.3)L.pb=.32;return}
  L.pb=0;const a=Sim.aim(V,L.x,L.y,L.fx,L.fy);L.c0=K.hitGap;L.sw=1;L.a=[++L.n0,r2(a[0]),r2(a[1])];if(Math.abs(a[0])>.15)L.face=a[0]>0?1:-1;L.fx=a[0];L.fy=a[1];snd('swing');buzz(12);arc(L.x,L.y,a);
}
function hide(b){L.h=[++L.n1,b];L.box=b;snd(b<0?'peek':'hide');buzz(18);if(b>=0){stick.moved=0;stick.x=stick.cx;stick.y=stick.cy}}
const canHide=()=>L.box<0&&!S.H[me()].dn?Sim.boxNear(V,L.x,L.y,1.55):-1;

/* ---------- what happened, seen and heard ---------- */
let fxq=[],pop=[],bits=[],bub=[],arcs=[],trk={},shake=0,flash=null,bigT=null,said=[0,0],growled={};
function queueFx(s){const w=keeper?0:late();for(const f of s.fx)if(f[0]>lastFx){lastFx=f[0];fxq.push([now()+w,f])}}
function runFx(t){while(fxq.length&&fxq[0][0]<=t)see(fxq.shift()[1])}
const puff=(x,y,col,n,v,r)=>{for(let i=0;i<n&&bits.length<200;i++){const a=Math.random()*TAU,q=v*(.3+Math.random());bits.push({x,y,vx:Math.cos(a)*q,vy:Math.sin(a)*q-1,t:0,T:.3+Math.random()*.5,c:col,r:(r||.1)*(.5+Math.random())})}};
const arc=(x,y,a)=>arcs.push({x,y:y-.45,a:Math.atan2(a[1],a[0]),t:0});
const word=(x,y,s,c)=>{pop.push({x,y,s,c,t:0});if(pop.length>12)pop.shift()},quake=v=>shake=Math.max(shake,v);
const up3=()=>others().filter(j=>V.H[j].on&&!V.H[j].dn),hope=()=>{const a=up3();return a.length===1?NAME[a[0]]:'Your friends'};
const speak=(k,i,ms)=>{bub=bub.filter(b=>b.k!==k||b.i!==i);bub.push({k,i,t:now(),T:ms||1300})};
const big=(s,sub)=>{bigT={s,sub,t:now()}};
function see(f){
  const[,k,x,y,a,b]=f,i=me();
  switch(k){
  case'level':snd('roar');quake(.35);if(a===1)big('Run!','Hide from the monsters');else big('More monsters!');break;
  case'door':snd('door');puff(x,y,'#8a90a8',12,2);break;
  case'spot':if(b===i){snd('spot');buzz(30)}if(now()-(said[b]||0)>3500){said[b]=now();speak('ahh',b,1500)}break;
  case'swing':if(f[6]!==i){D[f[6]].sw=1;snd('swing',.5);arc(x,y,[a/50,b/50])}if(Math.random()<.16&&S.E.some(e=>dist(e.x,e.y,x,y)<3))speak('kill',f[6],1500);break;
  case'hit':puff(x,y-1,PEN,9,4);snd('hit');quake(.14);if(trk[a])trk[a].hf=.12;if(b===i)buzz(20);break;
  case'poof':puff(x,y-1,PEN,34,5,.15);puff(x,y-1,'#f4ffe0',10,4);snd('poof');quake(.3);word(x,y-2,'Poof!',PEN);break;
  case'miss':snd('whoosh');break;
  case'grab':speak('growl',a,1200);break;
  case'ow':puff(x,y-.5,COL[a],10,3);if(a===i){snd('ow');buzz([60,40,60]);flash={t:now(),c:'#ff3b4f'};quake(.6)}else snd('ow',.4);break;
  case'got':puff(x,y-.5,PEN,24,4);snd('got');quake(.8);if(a===i){buzz([120,60,120]);flash={t:now(),c:'#ff3b4f'}}if(S.mode==='team'&&S.ph==='play')big(a===i?'The monster got you!':NAME[a]+' got caught!',a===i?hope()+' can get you out':'Go and get them out');break;
  case'free':puff(x,y-.5,COL[a],22,4);snd('free');word(x,y-1.7,b?'Hi!':'Free!',COL[a]);break;
  case'hide':puff(x,y,'#d9a864',8,2);if(a!==i)snd('hide',.5);break;
  case'peek':puff(x,y,'#d9a864',5,2);break;
  case'saw':snd('spot');speak('growl',a,1200);break;
  case'achoo':puff(x,y-.3,'#cfe8ff',20,4);snd('achoo');word(x,y-1.2,'Achoo!','#cfe8ff');if(a===i)buzz(50);break;
  case'coin':puff(x,y,'#ffcf3a',6,2.4);snd('coin',a===i?1:.35);break;
  case'heart':word(x,y-1.7,'♥',"#ff6d80");snd('heart');puff(x,y-.7,'#ff6d80',12,3);break;
  case'dawn':snd('win');S.E.forEach(e=>puff(e.x,e.y-1,PEN,20,4,.14));big('Morning!');break;
  }
}

/* ---------- drawing ---------- */
const cv=$('#cv'),c=cv.getContext('2d'),dk=document.createElement('canvas'),dg=dk.getContext('2d');
let VW=0,VH=0,DPR=1,s=30,top=0,bot2=0,lef=0,rig=0,cam=null,ground=null,things=null,gs=0,light=0;
function size(){const r=cv.getBoundingClientRect();VW=r.width||innerWidth;VH=r.height||innerHeight;DPR=Math.min(2,devicePixelRatio||1);cv.width=VW*DPR;cv.height=VH*DPR;
  const p=getComputedStyle($('#safe'));top=parseFloat(p.paddingTop)||0;bot2=parseFloat(p.paddingBottom)||0;lef=parseFloat(p.paddingLeft)||0;rig=parseFloat(p.paddingRight)||0;
  const m=Math.min(VW,VH);s=clamp(m/(9.9+clamp((m-430)/200,0,2.6)),24,96);
  if(Math.abs(gs-s)>.5){gs=s;const d=Math.min(DPR,Math.sqrt(7e6/(W*H*s*s)));ground=document.createElement('canvas');ground.width=Math.round(W*s*d);ground.height=Math.round(H*s*d);const g=ground.getContext('2d');g.setTransform(ground.width/W/s,0,0,ground.height/H/s,0,0);Art.floor(g,s);
    things=Art.THING.filter(q=>q.a!=='B').map(q=>Object.assign(Art.thing(q,s,d),{z:q.a==='#'||q.a==='D'?(q.y===0?-1:q.y+q.h>=H-1?99:q.y+q.h):q.y+q.h}))}
  dk.width=Math.max(1,Math.round(VW/4));dk.height=Math.max(1,Math.round(VH/4))}
addEventListener('resize',()=>{size()});
const font=(z,w)=>{c.font=(w||800)+' '+z+'px ui-rounded,"SF Pro Rounded","Baloo 2","Nunito","Trebuchet MS",system-ui,sans-serif'};
function label(t,x,y,z,col,al){font(z);c.textAlign=al||'center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=Math.max(4,z*.26);c.strokeStyle=INK;c.strokeText(t,x,y);c.fillStyle=col||PAPER;c.fillText(t,x,y)}
function fit(t,z,w){font(z);const m=c.measureText(t).width;return m>w?z*w/m:z}
const beat=t=>Math.floor(t/170)%3;
function hole(g,x,y,r,a){const q=g.createRadialGradient(x,y,r*.12,x,y,r);q.addColorStop(0,'rgba(0,0,0,'+a+')');q.addColorStop(.55,'rgba(0,0,0,'+a*.72+')');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
function cone(g,x,y,an,r,w,a){const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(0,0,0,'+a+')');q.addColorStop(.6,'rgba(0,0,0,'+a*.75+')');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;for(const f of[1,.72]){g.globalAlpha=f===1?.5:.75;g.beginPath();g.moveTo(x,y);g.arc(x,y,r,an-w*f,an+w*f);g.closePath();g.fill()}g.globalAlpha=1}
const LAMP=[[10,3.4],[4.4,8.6],[15.6,8.6],[10,17.2],[2.2,19.6],[17.8,19.6]];
function draw(t,dt){
  const i=me(),h=V.H[i],B=beat(t),eye=(!h.on||h.dn&&V.mode==='last')&&up3().length?up3()[0]:i,E=eye===i?L:V.H[eye]; // out, or waiting for the next game: watch someone else
  // the camera keeps my kid a little above the thumbs, and stays inside the warehouse
  const eb=eye===i?L.box:E.hid,hx=eb>=0?BOX[eb].x:D[eye].x,hy=eb>=0?BOX[eb].y:D[eye].y,vw=VW/s,vh=VH/s,mid=(vw>=W+.4)?W/2:clamp(hx+E.fx*.6,vw/2-.2,W-vw/2+.2),miy=(vh>=H+2)?H/2:clamp(hy+E.fy*.6+(VH>VW?.8:.2),vh/2-1.9,H-vh/2+(VH>VW?2.4:1));
  if(!cam)cam={x:mid,y:miy};const k=1-Math.exp(-dt*7);cam.x+=(mid-cam.x)*k;cam.y+=(miy-cam.y)*k;
  shake=Math.max(0,shake-dt*2);const q=shake*shake*14,ox=VW/2-cam.x*s+(Math.random()-.5)*q,oy=VH/2-cam.y*s+(Math.random()-.5)*q;
  c.setTransform(DPR,0,0,DPR,0,0);c.fillStyle=INK;c.fillRect(0,0,VW,VH);c.setTransform(DPR,0,0,DPR,ox*DPR,oy*DPR);
  c.drawImage(ground,0,0,W*s,H*s);
  const inV=(x,y,m)=>x*s+ox>-m*s&&x*s+ox<VW+m*s&&y*s+oy>-m*s&&y*s+oy<VH+m*s*2;
  for(const m of V.C)if(inV(m.x,m.y,1))Art.coin(c,m.x*s,m.y*s,s,t,m.id);
  // everything that stands up, back to front
  const Z=[];for(const m of things)Z.push([m.z,0,m]);BOX.forEach((b,n)=>Z.push([b.y+.45,1,n]));for(const e of V.E)Z.push([e.y+.05,2,e]);for(const n of ALL)if(V.H[n].on&&(n===i?L.box:V.H[n].hid)<0)Z.push([D[n].y+.06,3,n]);
  Z.sort((a,b)=>a[0]-b[0]);const near=live()?canHide():-1,alive={},glow=[];let danger=99;
  for(const[,kind,m]of Z){
    if(kind===0){if(inV(m.x+m.w/2,m.y+m.h/2,Math.max(m.w,m.h)))c.drawImage(m.img,m.x*s,m.y*s,m.w*s,m.h*s)}
    else if(kind===1){const b=BOX[m];if(!inV(b.x,b.y,1))continue;const w=ALL.findIndex(n=>V.H[n].on&&(n===i?L.box:V.H[n].hid)===m),tl=w<0?9:V.H[w].ht,pull=V.E.some(e=>e.m==='pull'&&e.bx===m&&dist(e.x,e.y,b.x,b.y)<1.9);Art.box(c,b.x,b.y,s,t,w,pull?1.6:w>=0&&tl<2?.7:0,V.B[m],near===m);
      if(w>=0){const z=V.H[w].ht/K.hide;c.lineCap='round';c.lineWidth=.16*s;c.strokeStyle='rgba(10,12,22,.7)';c.beginPath();c.arc(b.x*s,(b.y-.95)*s,.26*s,0,TAU);c.stroke();c.strokeStyle=z<.3?'#ff6d80':PAPER;c.beginPath();c.arc(b.x*s,(b.y-.95)*s,.26*s,-Math.PI/2,-Math.PI/2+TAU*clamp(z,.001,1));c.stroke()}}
    else if(kind===2){alive[m.id]=1;const r=trk[m.id]||(trk[m.id]={x:m.x,y:m.y,mv:0,hf:0,re:0,b:m.id*3});r.hf=Math.max(0,r.hf-dt);r.mv=Math.hypot(m.x-r.x,m.y-r.y)>.004?.15:Math.max(0,r.mv-dt);r.x=m.x;r.y=m.y;r.re+=((m.m==='wind'||m.m==='pull'&&r.mv<=0?1:m.m==='gloat'&&m.t>.9?.8:0)-r.re)*(1-Math.exp(-dt*11));
      const u=(m.k?2.05:2.85)*s,g=m.m==='in'?clamp(1-m.t/1.1,0,1):1,op={face:m.fx<0?-1:1,move:r.mv>0,reach:r.re,dizzy:m.m==='dizzy',hf:r.hf,b:B+r.b,k:m.k,id:m.id};
      const dd=dist(m.x,m.y,L.x,L.y);if(m.m!=='in'&&dd<danger)danger=dd;
      if(!inV(m.x,m.y,3))continue;Art.el(c,m.x*s,m.y*s,.5*s,.17*s,'rgba(6,8,18,.45)');c.globalAlpha=g;Art.monster(c,m.x*s,(m.y+.1)*s,u*(.6+.4*g),t,op);c.globalAlpha=1;
      if(m.m!=='dizzy')glow.push([m,u*(.6+.4*g),op,g]);
      if(m.hp<MON[m.k].hp)for(let n=0;n<MON[m.k].hp;n++)Art.el(c,(m.x+(n-(MON[m.k].hp-1)/2)*.17)*s,(m.y+.36)*s,.065*s,null,n<m.hp?PEN:'rgba(10,12,22,.7)')}
    else{const d=D[m],p=V.H[m],sc=!p.dn&&V.E.some(e=>(e.m==='chase'||e.m==='wind')&&e.tg===m&&dist(e.x,e.y,d.x,d.y)<4.5);Art.el(c,d.x*s,d.y*s,.36*s,.13*s,m===i?'rgba(255,244,220,.5)':'rgba(6,8,18,.45)');
      if(p.inv>0&&!p.dn&&Math.sin(t/45)>.2)c.globalAlpha=.45;
      if(p.dn){Art.kid(c,m,d.x*s,(d.y+.05)*s,1.25*s,t,{face:d.face,scared:1,b:B,empty:1});Art.knot(c,d.x*s,d.y*s,1.35*s,B);c.lineWidth=.17*s;c.lineCap='round';c.strokeStyle='rgba(10,12,22,.7)';if(V.mode==='team'){c.beginPath();c.arc(d.x*s,(d.y-.5)*s,1.02*s,0,TAU);c.stroke();if(p.rv>0){c.strokeStyle=COL[m];c.beginPath();c.arc(d.x*s,(d.y-.5)*s,1.02*s,-Math.PI/2,-Math.PI/2+TAU*p.rv);c.stroke()}}}
      else Art.kid(c,m,d.x*s,(d.y+.08)*s,1.55*s,t,{face:d.face,move:d.mv>.1,swing:d.sw,scared:sc,b:B});c.globalAlpha=1}
  }
  for(const m in trk)if(!alive[m])delete trk[m];
  // the dark: a black sheet with holes where the flashlights point
  const day=V.ph==='win';light+=((day?1:0)-light)*(1-Math.exp(-dt*1.6));
  const f=dk.width/VW,sx=x=>(x*s+ox)*f,sy=y=>(y*s+oy)*f,u=s*f;dg.globalCompositeOperation='source-over';dg.clearRect(0,0,dk.width,dk.height);
  dg.fillStyle='rgba(4,5,14,'+(Math.min(.972,.935+.007*V.l)*(1-light))+')';dg.fillRect(0,0,dk.width,dk.height);dg.globalCompositeOperation='destination-out';
  for(const n of ALL){const p=V.H[n],d=D[n];if(!p.on)continue;const bx=n===i?L.box:p.hid,fl=.96+.04*Math.sin(t/70+n*9);
    if(bx>=0)hole(dg,sx(BOX[bx].x),sy(BOX[bx].y),(n===i?2.7:1.8)*u,.8);
    else if(p.dn)hole(dg,sx(d.x),sy(d.y-.5),1.9*u,.8);
    else{const fx=n===i?L.fx:p.fx,fy=n===i?L.fy:p.fy;d.an=d.an===undefined?Math.atan2(fy,fx):d.an+Math.atan2(Math.sin(Math.atan2(fy,fx)-d.an),Math.cos(Math.atan2(fy,fx)-d.an))*(1-Math.exp(-dt*12));hole(dg,sx(d.x),sy(d.y-.6),(n===i?3.3:2.5)*u*fl,.93);cone(dg,sx(d.x),sy(d.y-.5),d.an,(n===i?7.6:6)*u*fl,.5,.95)}}
  LAMP.forEach((p,n)=>{const a=hash(Math.floor(t/90)+n*31)>.38-.05*(V.l||0)?.05:.3;hole(dg,sx(p[0]),sy(p[1]),2.3*u,a)});
  for(const e of V.E)if(e.m==='in')hole(dg,sx(e.x),sy(e.y-.7),2.4*u,.65);
  for(const m of V.C)hole(dg,sx(m.x),sy(m.y),.62*u,.42+.2*Math.sin(t/200+m.id));
  c.setTransform(DPR,0,0,DPR,0,0);c.imageSmoothingEnabled=true;c.drawImage(dk,0,0,VW,VH);
  if(light>.02){c.fillStyle='rgba(255,196,92,'+.22*light+')';c.fillRect(0,0,VW,VH)}
  c.setTransform(DPR,0,0,DPR,ox*DPR,oy*DPR);
  // things that shine in the dark by themselves
  for(const[m,z,op,g]of glow)Art.eyeglow(c,m.x*s,(m.y+.1)*s,z,t,op,(.62+.2*Math.sin(t/160+m.id))*g*(1-light));
  for(const a of arcs){a.t+=dt/.2;c.globalAlpha=Math.max(0,1-a.t)*.85;c.strokeStyle='#d6ffe4';c.lineWidth=.3*s*(1-a.t*.6);c.lineCap='round';c.beginPath();c.arc(a.x*s,a.y*s,(1+.55*a.t)*s,a.a-1.05+a.t*.5,a.a+.5+a.t*.6);c.stroke();c.globalAlpha=1}arcs=arcs.filter(a=>a.t<1);
  for(const p of bits){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=5*dt;p.vx*=.96;const z=1-p.t/p.T;if(z>0){c.fillStyle=p.c;c.globalAlpha=Math.min(1,z*1.6);c.beginPath();c.arc(p.x*s,p.y*s,p.r*s*(.4+.6*z),0,TAU);c.fill()}}c.globalAlpha=1;bits=bits.filter(p=>p.t<p.T);
  for(const b of bub){const z=(t-b.t)/b.T,g=Math.min(1,z*9,(1-z)*7);if(z>=1||g<=0)continue;c.globalAlpha=g;
    if(b.k==='growl'){const e=V.E.find(e=>e.id===b.i);if(e)Art.growl(c,(e.x+(e.fx<0?-.9:.9))*s,(e.y-(e.k?2:2.75))*s,.42*s*(.6+.4*g),B)}
    else{const d=D[b.i],p=V.H[b.i];if(!p.dn&&p.hid<0){if(b.k==='ahh')Art.ahh(c,(d.x+.55)*s,(d.y-2.15)*s,.44*s*(.6+.4*g),B);else saying(['I’m gonna','kill you!'],d.x*s,(d.y-2.2)*s)}}c.globalAlpha=1}
  bub=bub.filter(b=>t-b.t<b.T);
  for(const p of pop){p.t+=dt;const z=p.t/1.1;c.globalAlpha=clamp(2.6-2.6*z,0,1);label(p.s,p.x*s,(p.y-z*.8)*s,Math.max(15,.7*s*(p.t<.09?1.4:1)),p.c);c.globalAlpha=1}pop=pop.filter(p=>p.t<1.1);
  for(const o of others())if(V.H[o].on&&V.H[o].dn&&V.mode==='team'&&V.ph==='play')label('Help!',D[o].x*s,(D[o].y-2+Math.sin(t/140)*.1)*s,.62*s,COL[o]);
  heartbeat(t,eye!==i?99:L.box>=0?danger+.6:danger);
  hud(t,ox,oy,near,danger);
}
function saying(a,x,y){const z=.44*s;font(z);const w=Math.max(...a.map(q=>c.measureText(q).width))+.6*s,h=a.length*z*1.12+.35*s;c.fillStyle=PAPER;c.beginPath();c.moveTo(x-.15*s,y+h/2-2);c.lineTo(x,y+h/2+.4*s);c.lineTo(x+.3*s,y+h/2-2);c.fill();Art.rr(c,x-w/2,y-h/2,w,h,.4*s,PAPER);c.fillStyle=INK;c.textAlign='center';c.textBaseline='middle';a.forEach((q,n)=>c.fillText(q,x,y+(n-(a.length-1)/2)*z*1.12))}

/* ---------- around the edge of the screen ---------- */
let hot=[];
const BP=()=>{const u=clamp(Math.min(VW,VH)/390,1,1.45);return[{x:VW-rig-68*u,y:VH-bot2-74*u,r:54*u},{x:VW-rig-(VW>VH?186:70)*u,y:VH-bot2-(VW>VH?66:192)*u,r:46*u}]};
function hud(t,ox,oy,near){
  c.setTransform(DPR,0,0,DPR,0,0);hot=[];const i=me(),h=V.H[i],pals=others().filter(j=>V.H[j].on),many=pals.length>1,u=clamp(Math.min(VW,VH)/390,1,1.5),y0=top+12*u,x0=lef+14*u;
  if(flash&&t-flash.t<420){c.globalAlpha=.5*(1-(t-flash.t)/420);c.fillStyle=flash.c;c.fillRect(0,0,VW,VH);c.globalAlpha=1}
  const side=(n,x,dir,y0)=>{const p=V.H[n],r=(n===i?23:18)*u;Art.face(c,n,x+dir*r,y0+r+4*u,r*.92,t,{dn:p.dn,b:0});const z=(n===i?10.5:7.5)*u,m=Math.max(K.hearts,p.hp);for(let q=0;q<m;q++)Art.heart(c,x+dir*(r*2+(n===i?16:12)*u+q*z*2.35),y0+(n===i?16:22)*u,z*(q===0&&p.hp===1&&!p.dn?1+.16*Math.sin(t/110):1),q<p.hp?'#ff5268':'rgba(255,255,255,.12)',INK,2.5*u);
    if(n===i){const bx=x+dir*(r*2+7*u),w=84*u,by=y0+34*u;Art.rr(c,bx,by,w,13*u,7*u,'rgba(10,12,22,.8)');if(p.co)Art.rr(c,bx+2*u,by+2*u,Math.max(9*u,(w-4*u)*clamp(p.co/K.coinsPerHeart,0,1)),9*u,5*u,'#ffcf3a');Art.coin(c,bx+w+13*u,by+6*u,36*u,0,0);if(p.co>=K.coinsPerHeart)label('full',bx+w/2,by+6*u,12*u,PAPER)}};
  if(h.on)side(i,x0,1,y0);pals.forEach((o,q)=>side(o,VW-rig-14*u,-1,y0+q*46*u));
  // how far away is morning, or how many monsters are out
  {const w=Math.min(VW*.62,360*u),x=VW/2-w/2,y=y0+(VW>VH?16:many?104:72)*u,T=K.level*K.levels;if(V.mode==='team'){const q=clamp(V.t/T,0,1);Art.rr(c,x,y,w,10*u,5*u,'rgba(255,255,255,.14)');if(q>0)Art.rr(c,x,y,Math.max(10*u,w*q),10*u,5*u,'#ffb347');for(let n=1;n<K.levels;n++)Art.el(c,x+w*n/K.levels,y+5*u,2.4*u,null,q>n/K.levels?INK:PAPER);
      Art.el(c,x-2*u,y+5*u,10*u,null,'#dfe6ff');Art.el(c,x+3*u,y+1*u,8*u,null,INK);const X=x+w+2*u,Y=y+5*u;for(let n=0;n<8;n++){const a=n*TAU/8+t/3000;c.strokeStyle='#ffd34d';c.lineWidth=3*u;c.lineCap='round';c.beginPath();c.moveTo(X+Math.cos(a)*11*u,Y+Math.sin(a)*11*u);c.lineTo(X+Math.cos(a)*15*u,Y+Math.sin(a)*15*u);c.stroke()}Art.el(c,X,Y,8.5*u,null,'#ffd34d')}
    else{const n=V.E.length;for(let q=0;q<n;q++){const X=VW/2+(q-(n-1)/2)*20*u;for(const e of[[-4,-3],[3,-4],[0,3]])Art.el(c,X+e[0]*u,y+6*u+e[1]*u,2.6*u,3.6*u,'#d8ff9a')}}}
  // where is the other kid?
  if(V.ph==='play')for(const o of pals){if(V.mode==='last'&&V.H[o].dn||!h.on)continue;const d=D[o],bx=V.H[o].hid,X=(bx>=0?BOX[bx].x:d.x)*s+ox,Y=((bx>=0?BOX[bx].y:d.y)-.7)*s+oy,m=30*u;if(X<8||X>VW-8||Y<top+8||Y>VH-8){const a=Math.atan2(Y-VH/2,X-VW/2),px=clamp(X,lef+m,VW-rig-m);let py=clamp(Y,top+(VW>VH?70:many?146:112)*u,VH-bot2-m);if(!h.dn)for(const b of BP())if(Math.hypot(px-b.x,py-b.y)<b.r+m)py=b.y-b.r-m;const w=V.H[o].dn,r=22*u*(w?1+.1*Math.sin(t/100):1);c.save();c.translate(px,py);c.rotate(a);c.fillStyle=w?'#ff5268':COL[o];c.beginPath();c.moveTo(r*1.5,0);c.lineTo(r*.62,-r*.72);c.lineTo(r*.62,r*.72);c.fill();c.restore();Art.el(c,px,py,r,null,w?'#ff5268':COL[o]);Art.el(c,px,py,r*.84,null,'#1b2036');Art.face(c,o,px,py,r*.62,t,{dn:w,b:0})}}
  // buttons
  if(V.ph==='play'&&!mask&&cd<=0&&!h.dn){const P=BP(),b=P[0],on=btn[0].id!==null||t-btn[0].at<120;
    if(L.box<0){c.globalAlpha=.94;Art.el(c,b.x,b.y,b.r*(on?.92:1),null,L.c0>0?'#1f6b45':'#2fb868',INK,4);c.globalAlpha=1;c.save();c.translate(b.x-b.r*.04,b.y+b.r*.62);c.rotate(on?.6:.12);Art.leaf(c,b.r/215,0,on);c.restore();label('Hit',b.x+b.r*.36,b.y+b.r*.58,b.r*.36)}
    const q=P[1],can=near>=0,inB=L.box>=0;if(can||inB){const r=q.r*(1+.07*Math.sin(t/120));Art.el(c,q.x,q.y,r,null,inB?'#58617f':'#ffcf3a',INK,4);Art.box(c,q.x/(r*.95),(q.y-r*.02)/(r*.95),r*.95,t,inB?-1:i);label(inB?'Out':'Hide',q.x,q.y+r*.74,r*.42)}
    else{c.globalAlpha=.3;Art.el(c,q.x,q.y,q.r*.84,null,'#262c48',INK,3);Art.box(c,q.x/(q.r*.7),q.y/(q.r*.7),q.r*.7,t,-1);c.globalAlpha=1}}
  else if(h.dn&&V.ph==='play'&&!mask){const a=up3(),q=!h.on?'You’re in the next game!':V.mode==='last'?'You’re out. Who will win?':a.length===1?NAME[a[0]]+' is coming!':'They’re coming!';label(q,VW/2,VH-bot2-90*u,fit(q,26*u,VW-40),a.length===1?COL[a[0]]:PAPER)}
  if(stick.id!==null&&!mask){c.globalAlpha=.28;Art.el(c,stick.x,stick.y,52*u,null,PAPER);c.globalAlpha=.9;const l=Math.hypot(stick.cx-stick.x,stick.cy-stick.y),m=Math.min(1,42*u/(l||1));Art.el(c,stick.x+(stick.cx-stick.x)*m,stick.y+(stick.cy-stick.y)*m,24*u,null,COL[i],INK,3);c.globalAlpha=1}
  else if(V.t<9&&V.ph==='play'&&!mask&&!L.mv&&!keysD.size&&!h.dn){const X=lef+88*u,Y=VH-bot2-110*u,z=Math.sin(t/330);c.globalAlpha=.75;Art.el(c,X,Y,50*u,null,'rgba(255,244,220,.2)',PAPER,3*u);Art.el(c,X+z*22*u,Y,23*u,null,COL[i],INK,3);label('Run',X,Y-70*u,22*u);c.globalAlpha=1}
  if(V.t<0&&!mask&&cd<=0){const n=Math.ceil(-V.t);label(n>3?'Ready?':''+n,VW/2,VH*.32,n>3?40*u:80*u)}
  if(bigT&&t-bigT.t<2100){const k=(t-bigT.t)/2100,z=k<.1?1.5-5*k:1;c.globalAlpha=Math.min(1,(1-k)*5);label(bigT.s,VW/2,VH*.27,fit(bigT.s,46*u,VW-36)*z,PAPER);if(bigT.sub)label(bigT.sub,VW/2,VH*.27+42*u,fit(bigT.sub,24*u,VW-40),PEN);c.globalAlpha=1}
  if(mask||cd>0){c.fillStyle='rgba(10,12,22,.78)';c.fillRect(0,0,VW,VH);
    if(mask){const g=ALL.filter(n=>mask>>n&1),q='Waiting for '+g.map(n=>NAME[n]).join(' and ');g.forEach((n,z)=>Art.face(c,n,VW/2+(z-(g.length-1)/2)*110*u,VH*.27,46*u,t,{b:0}));label(q,VW/2,VH*.27+84*u,fit(q,32*u,VW-40),COL[g[0]]);const w=Math.min(VW-40,320*u),y=VH*.27+130*u;Art.rr(c,VW/2-w/2,y,w,64*u,20*u,fill?'#58617f':PEN);c.fillStyle=INK;font(21*u);c.textAlign='center';c.fillText(fill?'Coming…':'Play with a computer friend',VW/2,y+33*u,w-20);hot=[{x:VW/2-w/2,y,w,h:64*u,id:'fill'}]}
    else label(Math.ceil(cd)+'',VW/2,VH*.4,96*u)}
}

/* ---------- touch ---------- */
cv.addEventListener('pointerdown',e=>{e.preventDefault&&e.preventDefault();audio();if(!playing()||!V)return;const x=e.clientX,y=e.clientY;try{cv.setPointerCapture(e.pointerId)}catch(_){}
  for(const h of hot)if(x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h){fill=1;snd('tick');return}
  if(mask)return;const P=BP();
  if(L.box<0&&btn[0].id===null&&Math.hypot(x-P[0].x,y-P[0].y)<P[0].r+16){btn[0].id=e.pointerId;btn[0].at=now();hit();return}
  if(Math.hypot(x-P[1].x,y-P[1].y)<P[1].r+12){if(live()){const b=canHide();if(L.box>=0)hide(-1);else if(b>=0)hide(b)}return}
  if(stick.id===null){stick.id=e.pointerId;stick.x=stick.cx=x;stick.y=stick.cy=y;stick.moved=1}});
cv.addEventListener('pointermove',e=>{if(e.pointerId!==stick.id)return;const x=e.clientX,y=e.clientY;if(!stick.moved&&Math.hypot(x-stick.x,y-stick.y)>30)stick.moved=1;stick.cx=x;stick.cy=y;const l=Math.hypot(x-stick.x,y-stick.y);if(l>60){stick.x+=(x-stick.x)*(1-60/l);stick.y+=(y-stick.y)*(1-60/l)}});
const up=e=>{if(e.pointerId===stick.id)stick.id=null;for(const b of btn)if(b.id===e.pointerId)b.id=null};
for(const k of['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(k,up);
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(playing()&&!e.repeat){if(k===' '){e.preventDefault();hit()}if((k==='e'||k==='shift')&&V&&live()){const b=canHide();if(L.box>=0)hide(-1);else if(b>=0)hide(b)}}if(/^(arrow|[wasd]$)/.test(k)){keysD.add(k);stick.moved=1}});
addEventListener('keyup',e=>keysD.delete(e.key.toLowerCase()));addEventListener('blur',()=>keysD.clear());
for(const k of['gesturestart','contextmenu','dblclick'])document.addEventListener(k,e=>{if(playing())e.preventDefault()});
const buzz=v=>{try{navigator.vibrate&&navigator.vibrate(v)}catch(_){}};
async function wake(){try{if(navigator.wakeLock&&playing())await navigator.wakeLock.request('screen')}catch(_){}}

/* ---------- sound, made on the spot ---------- */
let ac=null,nb=null,out=null,dr=null,muted=store('mute')==='1',lastS={},hb=0,vol=1;
function audio(){if(ac){if(ac.state!=='running')ac.resume().catch(()=>{});return}try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;ac=new A();out=ac.createGain();out.connect(ac.destination);nb=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch(_){ac=null}}
function tone(f,f2,d,v,ty,at){const o=ac.createOscillator(),g=ac.createGain(),T=ac.currentTime+(at||0);o.type=ty||'triangle';o.frequency.setValueAtTime(f,T);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),T+d);g.gain.setValueAtTime(v*vol,T);g.gain.exponentialRampToValueAtTime(.0008,T+d);o.connect(g);g.connect(out);o.start(T);o.stop(T+d+.02)}
function hiss(d,v,f,at,f2){const n=ac.createBufferSource(),g=ac.createGain(),q=ac.createBiquadFilter(),T=ac.currentTime+(at||0);n.buffer=nb;n.loop=true;q.type='lowpass';q.frequency.setValueAtTime(f,T);q.frequency.exponentialRampToValueAtTime(f2||Math.max(60,f*.2),T+d);g.gain.setValueAtTime(v*vol,T);g.gain.exponentialRampToValueAtTime(.0008,T+d);n.connect(q);q.connect(g);g.connect(out);n.start(T);n.stop(T+d+.02)}
const SND={swing:()=>hiss(.14,.2,3800),whoosh:()=>hiss(.2,.16,2200),hit:()=>{hiss(.09,.26,2600);tone(240,80,.13,.24)},poof:()=>{hiss(.35,.26,3000);[660,520,400,260].forEach((f,i)=>tone(f,f*.8,.12,.12,'triangle',i*.05))},
  spot:()=>{tone(180,420,.18,.16,'sawtooth');tone(190,440,.22,.13,'sawtooth',.02)},roar:()=>{tone(120,52,1.1,.26,'sawtooth');tone(127,47,1.2,.22,'sawtooth',.04);hiss(1,.2,700)},door:()=>{hiss(.7,.16,500);for(let i=0;i<5;i++)tone(90,60,.06,.12,'square',i*.11)},
  ow:()=>{tone(420,150,.25,.2,'sawtooth');hiss(.12,.2,1500)},got:()=>{tone(400,70,.8,.22,'sawtooth');hiss(.5,.2,900)},free:()=>[523,659,784,1047].forEach((f,i)=>tone(f,f,.16,.13,'triangle',i*.07)),
  hide:()=>{hiss(.12,.22,900);tone(150,95,.1,.2)},peek:()=>{hiss(.1,.16,1600);tone(120,200,.1,.16)},achoo:()=>{tone(300,520,.22,.1,'sine');hiss(.3,.4,5000,.24);tone(500,170,.2,.16,'square',.24)},
  coin:()=>{tone(988,988,.05,.09,'square');tone(1319,1319,.14,.08,'square',.05)},heart:()=>[659,880,1175].forEach((f,i)=>tone(f,f,.18,.13,'triangle',i*.08)),tick:()=>tone(620,560,.05,.12),
  win:()=>[523,659,784,1047,784,1047,1319].forEach((f,i)=>tone(f,f,.3,.14,'triangle',i*.14)),lose:()=>[330,294,247,165].forEach((f,i)=>tone(f,f*.96,.45,.16,'sawtooth',i*.27))};
function snd(k,v){if(!ac||muted||ac.state!=='running')return;const t=now();if(t-(lastS[k]||0)<45)return;lastS[k]=t;vol=v||1;try{SND[k]&&SND[k]()}catch(_){}vol=1}
function hum(on){if(!ac)return;try{if(on&&!dr&&!muted){const g=ac.createGain();g.gain.value=.05;g.connect(out);const o=[55,58.3,82].map((f,i)=>{const q=ac.createOscillator();q.type=i===2?'sine':'triangle';q.frequency.value=f;q.connect(g);q.start();return q});dr={g,o}}else if((!on||muted)&&dr){dr.o.forEach(q=>q.stop());dr.g.disconnect();dr=null}}catch(_){dr=null}}
function heartbeat(t,d){hum(V.ph==='play'&&!mask);if(V.ph!=='play'||mask||d>6.5||!ac||muted||ac.state!=='running')return;if(t<hb)return;hb=t+330+d*130;const v=clamp(.42-d*.05,.06,.4);tone(64,40,.12,v,'sine');tone(56,36,.13,v*.8,'sine',.15)}

/* ---------- lobby and end screens ---------- */
function show(k){for(const q of['lobby','game'])$('#'+q).classList.toggle('on',q===k);if(k==='game'){size();wake()}else hideEnd()}
const note=q=>{$('#note').textContent=q||''};
let lobK='',auto=0,fresher=0;const VER=window.SPOOKY_V||3;
function lobby(){
  if(!net.ready){$('#say').textContent='Opening the warehouse…';return}
  const m=me(),T=ALL.map(i=>SOLO?i===m:net.taken(i));
  if(!SOLO&&net.rec.some(r=>r&&r.v>VER)&&!fresher){fresher=1;try{if(!sessionStorage.spookyNew){sessionStorage.spookyNew=1;location.reload();return}}catch(_){}} // someone has a newer copy of the game
  if(!auto&&!SOLO){auto=1;const i=ALL.find(i=>net.rec[i]&&net.rec[i].p===net.pid);if(i!==undefined&&Date.now()-(+store('sat')||0)<108e5){sit(i);return}}
  const aw=ALL.map(i=>T[i]&&i!==m&&away(i)),k=JSON.stringify([T,m,net.table,aw]);if(k===lobK)return;lobK=k;
  for(const i of ALL){const b=$('#k'+i);b.className='card k'+i+(i===m?' mine':T[i]?' gone':'');b.disabled=T[i]&&i!==m;b.setAttribute('aria-pressed',i===m);b.querySelector('span').textContent=i===m?'You':T[i]?(aw[i]?'Away':'Here!'):NAME[i]}
  const pals=ALL.filter(i=>i!==m&&T[i]&&!aw[i]).length,go=m>=0&&(SOLO||pals>0),all=T.every(Boolean),gone=aw.indexOf(true);
  $('#say').textContent=m<0?(all&&!SOLO?'Three kids are already in here.':'Which kid are you?'):go?'How do you want to play?':gone>=0?NAME[gone]+' stepped away.':'Now get a friend in here!';
  $('#modes').hidden=!go;$('#join').hidden=SOLO||m<0||all;$('#other').hidden=SOLO||!all||m>=0;$('#qr').hidden=$('#jt').hidden=net.table>1||!$('#qr').children.length;$('#kids').hidden=SOLO&&m>=0;$('#lobby').classList.toggle('in2',go&&!SOLO);
  $('#jt').textContent=go?'There’s room for one more.':'Or point the other camera at this.';
}
async function sit(i){
  audio();if(!SOLO&&i!==me()&&net.taken(i)&&!(net.rec[i]&&net.rec[i].p===net.pid))return;note('');
  if(me()>=0&&me()!==i)net.leave();store('sat',Date.now());
  const ok=await net.sit(i,NAME[i]);if(!ok)note('Couldn’t get in. Check the internet and tap again.');lobK='';lobby();
}
for(const i of ALL)$('#k'+i).addEventListener('click',()=>{audio();snd('tick');sit(i)});
for(const[k,m]of[['#team','team'],['#last','last']])$(k).addEventListener('click',()=>{audio();if(me()>=0)begin(m,1)});
$('#other').addEventListener('click',()=>{const t=net.table%9+1;history.replaceState(null,'','#'+t);lobK='';net.move(t)});
$('#share').addEventListener('click',async()=>{const u=location.href.split('#')[0]+(net.table>1?'#'+net.table:'');try{if(navigator.share){await navigator.share({title:'Spooky Dark Warehouse',url:u});return}}catch(e){if(e&&e.name==='AbortError')return}try{await navigator.clipboard.writeText(u);note('Link copied.')}catch(_){note(u)}});
const mu=()=>{$('#mute').textContent=muted?'Sound off':'Sound on';$('#mute').setAttribute('aria-pressed',!muted)};mu();
$('#mute').addEventListener('click',()=>{audio();muted=!muted;store('mute',muted?'1':'0');mu()});
/* the drawing itself, glowing in the dark under a wandering flashlight */
const pic={};for(const k of['drawing','t1','t2']){const q=new Image();q.onload=()=>{const e=document.createElement('canvas');e.width=q.naturalWidth||q.width;e.height=q.naturalHeight||q.height;const g=e.getContext('2d');g.drawImage(q,0,0);g.globalCompositeOperation='source-in';g.fillStyle=k==='drawing'?PEN:PAPER;g.fillRect(0,0,e.width,e.height);pic[k]=e};q.src=k+'.png'}
function poster(t){const e=$('#poster'),g=e.getContext('2d'),r=e.getBoundingClientRect();if(!r.width)return;const d=Math.min(2,devicePixelRatio||1),w=Math.round(r.width*d),h=Math.round(r.height*d);if(e.width!==w||e.height!==h){e.width=w;e.height=h}
  g.setTransform(1,0,0,1,0,0);g.fillStyle=INK;g.fillRect(0,0,w,h);const pt=(parseFloat(getComputedStyle($('#safe')).paddingTop)||0)*d;
  const tw=Math.min(w*.94,h*1.75,1240*d),th=tw*.155,ty=pt+h*.025,dh=h-ty-th-h*.03,dw=Math.min(w*.97,dh*1240/848),hh=dw*848/1240,dx=(w-dw)/2,dy=ty+th+(dh-hh)/2+h*.01;
  const lx=w/2+Math.sin(t/1700)*dw*.42,ly=dy+hh*(.55+.16*Math.sin(t/1100)),R=dw*.36,q=g.createRadialGradient(lx,ly,0,lx,ly,R);q.addColorStop(0,'#3a4168');q.addColorStop(.6,'#1f2542');q.addColorStop(1,'rgba(10,12,22,0)');g.fillStyle=q;g.fillRect(0,0,w,h);
  if(pic.drawing){g.globalAlpha=.55;g.drawImage(pic.drawing,dx,dy,dw,hh);g.globalAlpha=1;const n=poster.n||(poster.n=document.createElement('canvas')),z=.75;if(n.width!==Math.ceil(dw*z)){n.width=Math.ceil(dw*z);n.height=Math.ceil(hh*z)}const m=n.getContext('2d');m.setTransform(1,0,0,1,0,0);m.globalCompositeOperation='source-over';m.clearRect(0,0,n.width,n.height);m.drawImage(pic.drawing,0,0,n.width,n.height);m.globalCompositeOperation='destination-in';const v=m.createRadialGradient((lx-dx)*z,(ly-dy)*z,0,(lx-dx)*z,(ly-dy)*z,R*z);v.addColorStop(0,'#000');v.addColorStop(.65,'rgba(0,0,0,.9)');v.addColorStop(1,'rgba(0,0,0,0)');m.fillStyle=v;m.fillRect(0,0,n.width,n.height);g.drawImage(n,dx,dy,dw,hh);
    const k=dw/1240,bl=hash(Math.floor(t/150))>.46;if(!bl)for(const[x,y,a,b]of[[597,262,8,20],[622,248,8,19],[647,252,7,16],[604,302,6,11],[629,292,7,12]])Art.el(g,dx+x*k,dy+y*k,a*k,b*k,'#f4ffb0')}
  if(pic.t1&&pic.t2){const f=hash(Math.floor(t/80))>.47?.45:1,w1=tw*.53,w2=tw*.45;g.globalAlpha=f;g.drawImage(pic.t1,(w-tw)/2,ty,w1,w1*pic.t1.height/pic.t1.width);g.drawImage(pic.t2,(w-tw)/2+tw*.55,ty+tw*.012,w2,w2*pic.t2.height/pic.t2.width);g.globalAlpha=1}}
function lobbyArt(t){poster(t);const B=beat(t),P=(q,f)=>{const e=$(q);if(!e||e.closest('[hidden]'))return;const g=e.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,300,250);f(g)};
  for(const i of ALL)P('#a'+i,g=>Art.kid(g,i,150+(i===1?22:-22),244,196,t,{face:i===1?-1:1,b:B,move:me()===i}));
  P('#m0',g=>{Art.el(g,150,236,136,24,'#ffcf3a');for(const[i,x]of[[2,150],[0,62],[1,238]])Art.kid(g,i,x,i===2?226:244,i===2?150:160,t,{face:i===1?-1:1,b:B});Art.heart(g,150,40+Math.sin(t/260)*5,22,'#ff5268',INK,7)});
  P('#m1',g=>{for(const[i,x,y]of[[2,112,226],[0,50,244]]){Art.kid(g,i,x,y,128,t,{face:1,b:B,empty:1,scared:1});Art.knot(g,x,y-4,140,B)}Art.rr(g,164,196,120,50,10,'#fff4dc',INK,6);Art.kid(g,1,222,202,165,t,{face:-1,b:B})})}
let endArt=null;
function showEnd(){
  const z=S,i=me(),w=z.win,win=z.ph==='win',won=win||w===i,who=ALL.filter(n=>z.H[n].on),both=who.length>2?'all':'both';snd(won?'win':'lose');
  $('#end').className=win?'on day':'on';
  $('#et').textContent=win?'You '+both+' made it to morning!':z.mode==='last'?(w===i?'You are the last survivor!':NAME[w]+' is the last survivor!'):'The monsters got you '+both+'!';
  $('#why').textContent=win?'Night '+z.nt+' is over.':z.mode==='last'?z.st[1]+' coins grabbed':z.l<=1?'So close. Hide sooner!':'You held out through '+(z.l-1)+' of '+K.levels+' waves.';
  $('#again').textContent=win?'Play night '+(z.nt+1)+', harder':'Play again';
  clearInterval(endArt);const g=$('#ea').getContext('2d'),paint=()=>{const t=now(),B=beat(t),tied=(n,x,h,f)=>{Art.kid(g,n,x,312,h,t,{face:f,b:B,scared:1,empty:1});Art.knot(g,x,308,h*1.08,B)};g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,640,320);
    if(win){Art.el(g,320,330,150+40*(who.length-2),150,'#ffb347');who.forEach((n,q)=>Art.kid(g,n,320+(q-(who.length-1)/2)*170,312,235,t,{face:q===who.length-1?-1:1,b:B}))}
    else if(z.mode==='last'){who.filter(n=>n!==w).forEach((n,q)=>tied(n,70+q*115,165,1));Art.rr(g,320,262,170,56,12,'#ffcf3a');Art.kid(g,w,405,268,230,t,{face:-1,b:B});Art.monster(g,570,314,280,t,{face:-1,b:B,id:1})}
    else{Art.monster(g,who.length>2?370:320,314,300,t,{face:-1,b:B,reach:.5+.3*Math.sin(t/300)});who.forEach((n,q)=>tied(n,who.length>2?[60,165,575][q]:[90,550][q],who.length>2?165:185,q===who.length-1?-1:1))}};paint();endArt=setInterval(paint,60);
}
function hideEnd(){endOn=0;clearInterval(endArt);$('#end').className=''}
$('#again').addEventListener('click',()=>{audio();if(!S||S.ph==='play')return;begin(S.mode,S.ph==='win'?S.nt+1:S.nt)});
$('#lob').addEventListener('click',()=>{ign=gid;if(SOLO)net.leave();quit();lobK='';auto=1;lobby()});
size();show('lobby');
if(!SOLO)net.start(clamp(Math.floor(+(location.hash.slice(1))||1),1,99));
lobby();requestAnimationFrame(frame);
window.Spooky={net,L,D,btn,stick,get S(){return S},get V(){return V},get keeper(){return keeper},get ep(){return ep},get mask(){return mask},get cd(){return cd},get late(){return late()},get hot(){return hot},hit,hide,canHide,begin,BP,sit};
})();
