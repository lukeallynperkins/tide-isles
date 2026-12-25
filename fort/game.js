/* Hold the Fort: screens, touch controls, sound, and keeping the three phones in step.
   One phone (the "keeper") runs the monsters. Your own fighter always moves on your phone at once. */
(function(){
'use strict';
const SOLO=!!window.SOLO,{W,H,CX,CY,GP,DIR,KEEP,LAST,ROLES,HERO,FOE,TYPES,UP}=Sim,{INK,HC}=Art;
const $=q=>document.querySelector(q),now=()=>performance.now(),clamp=Sim.clamp,dist=Sim.dist,TAU=Math.PI*2;
const NAME=['Cannon','Shield','Runner'],BTN=[['FIRE','BIG ONE'],['BASH','DOME'],['DASH','DECOY']];
const store=(k,v)=>{try{if(v===undefined)return localStorage['fort_'+k];localStorage['fort_'+k]=v}catch(_){}};
let S=null,keeper=false,ep=0,ks=-1,inp=[null,null,null],bots=[null,null,null],buf=[],fill=0,mask=0,cd=0,pz0=0,t0=0,fg=now(),lastFx=0,synced=false,gid=0;
let off=0,dev=0,gap=66,lastT=0,lastR=0,V=null;
const L={x:CX,y:CY-3,fx:0,fy:-1,n0:0,n1:0,nb:0,buys:[],a:null,b:null,c0:0,c1:0,dash:0,ux:0,uy:0,mv:0,pb:[0,0],kick:0,rdy:0};
const D=[0,1,2].map(()=>({x:CX,y:CY,mv:0,kick:0}));
const names=['','',''];

/* ---------- network glue ---------- */
const net=SOLO?{seat:-1,taken:i=>true,here:i=>true,name:i=>i===net.seat?myName():'Bot '+NAME[i],link:[1,1,1],rec:[],say(){},heard:[0,0,0],sit:async i=>{net.seat=i;return true},leave(){net.seat=-1},start(){},ready:true,online:true}
  :Net({change:()=>{if(playing())for(let i=0;i<3;i++)names[i]=net.name(i)||names[i];else lobby()},msg:hear,bumped:i=>{note(NAME[i]+' was just taken. Pick another.');quit();lobby()},name:()=>myName()});
const me=()=>net.seat;
const playing=()=>!!S&&me()>=0;
function begin(from,lv){ // whoever taps Start keeps the monsters
  ep=ep+1+Math.floor(Math.random()*3);ks=me();keeper=true;S=Sim.make(1+Math.floor(Math.random()*9e8),lv||1,from||0);
  if(SOLO)for(let i=0;i<3;i++)if(i!==me())S.H[i].on=2;
  bots=[null,null,null];mask=0;cd=0;t0=now();buf=[];V=S;fresh();show('game');
}
function fresh(){ // a new fight, or I have just come back to one
  const h=S.H[me()];gid=S.gid;Object.assign(L,{x:h.x,y:h.y,fx:h.fx||0,fy:h.fy||-1,n0:Math.max(L.n0,h.n0),n1:Math.max(L.n1,h.n1),nb:Math.max(L.nb,h.nb),buys:[],a:null,b:null,c0:h.c0,c1:h.c1,dash:0,pb:[0,0],rdy:0});
  lastFx=S.fn;synced=true;fill=0;pop=[];fxq=[];trk={};S.H.forEach((q,i)=>{D[i].x=q.x;D[i].y=q.y});
  if(endOn&&S.ph!=='over'&&S.ph!=='win')hideEnd();
}
function hear(i,m){
  if(m.s){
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
function myInput(){return synced?{g:gid,x:r2(L.x),y:r2(L.y),fx:r2(L.fx),fy:r2(L.fy),a:L.a,b:L.b,buy:L.buys,rdy:L.rdy,fl:fill}:{g:0}}
const r2=v=>Math.round(v*50)/50;
let sayN=0;
setInterval(()=>{
  if(!playing()||SOLO||document.hidden)return;sayN++;
  const m={e:ep,q:myInput()};if(keeper){if(sayN%2)return;m.s=Sim.pack(S);m.T=Math.round(now());m.z=[mask,r2(cd)]}
  net.say(m);
},33);
setInterval(()=>{ // has the keeper gone? then the first phone still here takes over
  if(!playing()||SOLO||document.hidden||keeper||now()-Math.max(lastR,fg)<2800)return;
  for(let i=0;i<me();i++)if(i!==ks&&Date.now()-net.heard[i]<2000)return;
  const z=buf.length?buf[buf.length-1].S:S;S=Sim.resume(z);keeper=true;ep++;ks=me();buf=[];t0=now()-2000;lastFx=S.fn;
},250);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){fg=now();if(!SOLO){synced=false;keeper=false;wake()}}});
function quit(){S=null;V=null;keeper=false;buf=[];gid=0;synced=false;hideEnd();ks=-1;show('lobby')}

/* ---------- the loop ---------- */
let last=now(),shake=0,stop=0;
function frame(){
  requestAnimationFrame(frame);const t=now(),dt=Math.min(.05,(t-last)/1000);last=t;
  if(!playing()){if($('#lobby').classList.contains('on'))lobbyArt(t);return}
  if(keeper){
    if(!SOLO){
      let k=0;for(let i=0;i<3;i++){if(i===me())continue;const h=S.H[i],here=net.here(i);
        if(h.on===2&&here&&inp[i]&&inp[i].g===S.gid){h.on=1;bots[i]=null}
        if(h.on===1&&!here&&t-t0>4000)k|=1<<i}
      if(S.ph==='over'||S.ph==='win')k=0;if(k&&!mask)pz0=t;if(!k&&mask)cd=3;mask=k;
      if(mask&&(fill||inp.some((q,i)=>q&&q.fl&&net.here(i)))){for(let i=0;i<3;i++)if(mask>>i&1){S.H[i].on=2;bots[i]=null}mask=0;cd=2;fill=0}
    }
    if(cd>0&&!mask)cd=Math.max(0,cd-dt);
    if(!mask&&cd<=0&&!(SOLO&&document.hidden)){
      const I=S.H.map((h,i)=>{if(i===me())return synced?myInput():null;if(h.on===2){if(!bots[i])bots[i]=Bot(i,.5);bots[i].lead=false;return bots[i].tick(S,dt)}const q=inp[i];return q&&q.g===S.gid?q:null});
      if(!synced)fresh();
      Sim.step(S,dt,I);queueFx(S);
    }
    V=S;
  }else{V=blend(t);if(!mask)fill=0}
  if(!V)return;
  own(dt,t);runFx(t);draw(t,dt);
  if((V.ph==='over'||V.ph==='win')&&!endOn&&now()-endAt>0){endOn=1;setTimeout(()=>{if(S&&(S.ph==='over'||S.ph==='win'))showEnd()},1700)}
}
let endOn=0,endAt=0;
/* other phones draw a moment behind the keeper, sliding between the last two reports */
function blend(t){
  const n=buf.length;if(!n)return S;const late=clamp(gap*1.15+dev*2.2,55,700),T=t-off-late;let a=buf[n-1],b=null;
  for(let i=n-1;i>=0;i--)if(buf[i].T<=T||i===0){a=buf[i];b=buf[i+1]||null;break}
  const s=a.S,o=Object.assign({},s);const k=b?clamp((T-a.T)/(b.T-a.T||1),0,1):0,x=b?0:clamp((T-a.T)/1000,0,.15);
  const m={};if(b)for(const e of b.S.E)m[e.id]=e;
  o.E=s.E.map(e=>{const q=m[e.id];return q?Object.assign({},q,{x:e.x+(q.x-e.x)*k,y:e.y+(q.y-e.y)*k}):e}).filter(e=>!b||m[e.id]||k<.5);
  const run=b?(T-a.T)/1000:x,go=mask||cd>0?0:run;
  o.P=s.P.map(p=>{const q=Object.assign({},p);q.t+=go;if(p.k==='goo'){q.x+=p.vx*go;q.y+=p.vy*go}else{const z=Math.min(1,q.t/q.T);q.x=p.sx+(p.tx-p.sx)*z;q.y=p.sy+(p.ty-p.sy)*z}return q}).filter(p=>p.k==='goo'||p.t<p.T);
  const z=buf[n-1].S;for(const f of['gold','keep','wall','trap','up','ph','w','t','G','Z','st','hurt','why','H'])o[f]=z[f];
  if(b)o.H=z.H.map((h,i)=>{const p=s.H[i],q=b.S.H[i];return Object.assign({},h,{x:p.x+(q.x-p.x)*k,y:p.y+(q.y-p.y)*k})});
  return o;
}

/* ---------- my own fighter ---------- */
const stick={id:null,x:0,y:0,cx:0,cy:0},btn=[{id:null,x:0,y:0,dx:0,dy:0,drag:0},{id:null,x:0,y:0,dx:0,dy:0,drag:0}],keysD=new Set();
function vec(){
  let x=0,y=0;if(stick.id!==null){x=(stick.cx-stick.x)/46;y=(stick.cy-stick.y)/46}
  if(keysD.has('a')||keysD.has('arrowleft'))x-=1;if(keysD.has('d')||keysD.has('arrowright'))x+=1;if(keysD.has('w')||keysD.has('arrowup'))y-=1;if(keysD.has('s')||keysD.has('arrowdown'))y+=1;
  const l=Math.hypot(x,y);if(l<.18)return[0,0];return l>1?[x/l,y/l]:[x,y];
}
function own(dt,t){
  const i=me(),h=V.H[i],real=keeper?S.H[i]:S.H[i];L.kick=Math.max(0,L.kick-dt*5);D.forEach(d=>d.kick=Math.max(0,d.kick-dt*5));
  if(!synced)return;
  const live=!mask&&cd<=0&&V.ph!=='over'&&V.ph!=='win';
  if(live){L.c0=Math.max(0,L.c0-dt);L.c1=Math.max(0,L.c1-dt)}
  if(t-(L.at||0)>700){if(Math.abs(L.c0-real.c0)>.4)L.c0=real.c0;if(Math.abs(L.c1-real.c1)>.6)L.c1=real.c1}
  L.mv=0;
  if(real.dn||!live){if(real.dn){L.x=real.x;L.y=real.y;L.a=L.b=null}L.dash=0}
  else if(L.dash>0){L.dash-=dt;const v=4.2/.18*dt;L.x=clamp(L.x+L.ux*v,.6,W-.6);L.y=clamp(L.y+L.uy*v,1.3,H-.7);[L.x,L.y]=Sim.walk(V,i,L.x,L.y,0,0,0);L.mv=1;puff(L.x,L.y+.3,'#fff',1)}
  else{const[x,y]=vec();if(x||y){[L.x,L.y]=Sim.walk(V,i,L.x,L.y,x,y,dt);const l=Math.hypot(x,y);if(!(L.look>t)){L.fx=x/l;L.fy=y/l}L.mv=1}}
  D[i].x=L.x;D[i].y=L.y;D[i].mv=L.mv;
  for(let j=0;j<3;j++)if(j!==i){const q=V.H[j],d=D[j],k=1-Math.exp(-dt*(keeper?16:22)),dx=q.x-d.x,dy=q.y-d.y;d.mv=Math.hypot(dx,dy)>.05||V.H[j].on===2&&Math.hypot(dx,dy)>.01?1:Math.max(0,(d.mv||0)-dt*8);d.x+=dx*k;d.y+=dy*k}
  if(live&&V.ph==='fight'&&!real.dn)for(let b=0;b<2;b++){
    const B=btn[b];if(L.pb[b]>0){L.pb[b]-=dt;if((b?L.c1:L.c0)<=0){fire(b,L.pv);L.pb[b]=0}}
    if(B.id!==null&&!b&&!B.drag&&(b?L.c1:L.c0)<=0&&t-B.at>140&&!B.lock){fire(b,null)}
  }
}
function fire(b,v){
  if(!S||V.ph!=='fight'||mask||cd>0||S.H[me()].dn)return;const i=me();
  if((b?L.c1:L.c0)>0){if((b?L.c1:L.c0)<.35){L.pb[b]=.4;L.pv=v}else if(!v)snd('no');return}
  const a=v||Sim.aim(V,i,b,L.x,L.y,L.fx,L.fy),l=Math.hypot(a[0],a[1])||1;L.fx=a[0]/l;L.fy=a[1]/l;L.look=now()+260;L.at=now();
  const q=[b?++L.n1:++L.n0,r2(a[0]),r2(a[1]),r2(L.x),r2(L.y)];if(b)L.b=q;else L.a=q;
  if(b)L.c1=HERO[i].cd[1];else L.c0=i===0?UP[0].cd[S.up[0]]:HERO[i].cd[0];
  if(i===2&&!b){L.dash=.18;L.ux=L.fx;L.uy=L.fy}
  D[i].kick=L.kick=1;buzz(b?30:14);
  see([0,i===0?(b?'fire2':'fire'):i===1?(b?'dome':'bash'):(b?'decoy':'dash'),L.x,L.y,Math.round(L.fx*50),Math.round(L.fy*50)],true);
  if(i===0){const m=Math.min(l,10.5);ghosts.push({k:b?'mega':'ball',sx:L.x,sy:L.y,tx:clamp(L.x+L.fx*m,0,W),ty:clamp(L.y+L.fy*m,0,H),t:0,T:.18+m/(b?13:16),r:b?3.1:UP[0].rad[S.up[0]]})}
}
let ghosts=[];

/* ---------- what happened, seen and heard ---------- */
let pop=[],bits=[],rings=[],fxq=[],trk={};
const MINE={fire:0,fire2:0,bash:1,dome:1,dash:2,decoy:2};
function queueFx(s){const late=keeper?0:clamp(gap*1.15+dev*2.2,55,700);for(const f of s.fx)if(f[0]>lastFx){lastFx=f[0];if(MINE[f[1]]===me()&&!(S.H[me()].on===2))continue;fxq.push([now()+late,f])}}
function runFx(t){while(fxq.length&&fxq[0][0]<=t)see(fxq.shift()[1],false)}
const puff=(x,y,col,n,v,r)=>{for(let i=0;i<n&&bits.length<260;i++){const a=Math.random()*TAU,q=(v||1.5)*(.3+Math.random());bits.push({x,y,vx:Math.cos(a)*q,vy:Math.sin(a)*q-(v>3?1.5:0),t:0,T:.25+Math.random()*.4,c:col,r:(r||.13)*(.6+Math.random()*.8)})}};
const text=(x,y,s,c,z)=>{pop.push({x,y,s,c:c||'#fff',z:z||.62,t:0});if(pop.length>26)pop.shift()};
const quake=v=>{shake=Math.min(1,Math.max(shake,v))};
function see(f,mine){
  const[,k,x,y,a,b]=f,i=me();
  switch(k){
  case'fire':puff(x+a/50,y+b/50,'#fff',5,2);snd('fire');D[0].kick=1;if(mine)quake(.12);break;
  case'fire2':puff(x+a/50,y+b/50,'#ffd54a',9,3);snd('fire2');D[0].kick=1;quake(.2);break;
  case'blast':case'mega':if(i===0&&!mine&&V.H[0].on!==2){if(b>2)text(x,y-1,b+' hit!','#fff',.7);break}blast(x,y,a/10,k==='mega');break;
  case'boom':case'die':{const c={grunt:'#7b3fa8',bomber:'#ff8a1f',spit:'#1fa79a',shell:'#ff8fa8',thief:'#5d6b3c',brute:'#6f86ba',egg:'#a9ecff'};
    if(k==='boom'||TYPES[a]==='bomber'){rings.push({x,y,r:1.5,t:0,T:.3,c:'#ff8a1f'});puff(x,y,'#ff8a1f',10,4);puff(x,y,'#3a2a35',6,3);snd('pop');quake(k==='boom'?.3:.08)}else{puff(x,y,c[TYPES[a]]||'#e9e2ee',TYPES[a]==='ram'||TYPES[a]==='king'?40:9,3.4,.17);snd('die');if(TYPES[a]==='ram'||TYPES[a]==='king'){quake(1);snd('win')}}break}
  case'combo':text(x,y-.8,'Combo!','#ffd54a',.62);break;
  case'bash':{const an=Math.atan2(b,a);rings.push({x,y,r:2.7,t:0,T:.2,c:'#fff',an});snd('bash');D[1].kick=1;if(mine)quake(.15);break}
  case'crack':text(x,y-.9,'Open!','#ff8fa8',.66);snd('crack');break;
  case'dome':rings.push({x,y,r:2.9,t:0,T:.35,c:'#8ec5ff'});snd('dome');break;
  case'dash':for(let q=0;q<8;q++)puff(x+a/50*q*.5,y+b/50*q*.5,'#fff',1,1);snd('dash');break;
  case'decoy':puff(x,y,'#f7b718',10,2.5);snd('dash');break;
  case'slash':rings.push({x:D[2].x,y:D[2].y,r:1.35,t:0,T:.14,c:'#fff',an:Math.random()*TAU});D[2].kick=1;snd('slash');break;
  case'spike':puff(x,y,'#fff',4,2);break;
  case'chip':puff(x,y,'#c07f49',4,2);snd('chip');break;
  case'break':puff(x,y,'#c07f49',22,4,.2);quake(.4);snd('break');text(x,y-.6,'Wall down!','#ffb3a8',.62);break;
  case'spit':snd('spit');break;case'bonk':puff(x,y,'#f7b718',3,2);break;case'bite':break;
  case'keep':quake(.18+a/160);puff(CX,CY,'#c9514a',6,3);snd('keep');keepHit=now();text(CX+(Math.random()-.5)*2,CY-2.4,'-'+a,'#ff9c90',.6);if(a>20)buzz(60);break;
  case'ow':if(a===i){buzz(20);ouch=now();snd('ow')}puff(x,y,HC[a],3,2);break;
  case'down':text(x,y-1,(a===i?'You are':nm(a)+' is')+' down!','#ff9c90',.72);snd('down');quake(.4);if(a===i)buzz([80,60,80]);break;
  case'up':text(x,y-1,'Back up!','#b8ffcf',.72);puff(x,y,'#b8ffcf',12,3);snd('up');break;
  case'gold':if(a)text(x,y-.4,'+'+a,'#ffe07a',.5);snd('coin');break;
  case'steal':text(x,y-1,'Thief! -'+a,'#ffe07a',.7);snd('no');break;case'stole':text(x,y,'Got away','#ffb3a8',.6);break;
  case'buy':{const w=[ 'a wall','spikes','repairs','an upgrade'][b];text(x,y-1.2,(a===i?'':nm(a)+': ')+w,'#ffe07a',.6);puff(x,y,'#fff',8,2.5);snd('buy');break}
  case'aim':snd('horn2');tip(DIR[a]?'It charges from the '+Sim.SIDES[a]+'. Shield, stand in its way!':'',2600);break;
  case'stop':quake(.8);snd('stop');puff(x,y,'#fff',24,5,.2);text(x,y-1.6,'Stopped!','#fff',1);tip('It’s dizzy. Everyone hit it now!',2600);break;
  case'slam':quake(1);snd('break');break;
  case'hatch':puff(x,y,'#a9ecff',10,3);snd('pop');break;
  case'wave':big(a%5===0?(a===LAST?'The Winter King':'The Ram'):'Wave '+a);snd('horn');break;
  case'clear':big('Wave '+a+' held');snd('clear');break;
  case'lose':quake(1);snd('lose');endAt=now()+300;for(let q=0;q<5;q++)puff(CX+(Math.random()-.5)*3,CY+(Math.random()-.5)*3,'#c9514a',14,5,.22);break;
  case'win':snd('win');endAt=now()+300;break;
  }
}
function blast(x,y,r,m){rings.push({x,y,r,t:0,T:m?.45:.28,c:'#fff',f:1});puff(x,y,'#fff',m?34:14,m?7:4.5,m?.24:.18);puff(x,y,'#8ec5ff',m?14:5,3);snd(m?'mega':'blast');quake(m?.6:.2)}
let keepHit=-1e9,ouch=-1e9,bigT=null,tipT=null;
const nm=i=>names[i]||NAME[i];
const big=s=>{bigT={s,t:now()}},tip=(s,ms)=>{if(s)tipT={s,t:now(),ms:ms||4200}};
const TIP={bomber:'Bombers sprint for the fort. Runner, cut them off!',shell:'Shots bounce off Shells. Shield, bash them open!',spit:'Spitters keep their distance. Cannon, reach them!',thief:'Thieves steal your gold. Runner, catch them!',brute:'Yetis can’t be shoved. Everyone on it!',ram:'Only the Shield can stop the Ram’s charge.',king:'Stop his charge, then hit him. Runner, smash the eggs!'};
const ROLETIP=['Hold FIRE to hit the nearest crowd, or drag it to aim.','BASH shoves and stuns. Knock them into spikes!','Your blade swings by itself. Only you can pick up gold!'];
const met=new Set();let roleTold='';

/* ---------- drawing ---------- */
const cv=$('#cv'),c=cv.getContext('2d');let VW=0,VH=0,DPR=1,s=20,ox=0,oy=0,top=0,bot=0,bg=null,bgw=-1,fgc=null;
function size(){const r=cv.getBoundingClientRect();VW=r.width||innerWidth;VH=r.height||innerHeight;DPR=Math.min(2,devicePixelRatio||1);cv.width=VW*DPR;cv.height=VH*DPR;
  const p=getComputedStyle($('#safe'));top=(parseFloat(p.paddingTop)||0)+58;bot=parseFloat(p.paddingBottom)||0;
  s=Math.min(VW/W,(VH-top-bot)/(H-1));s=Math.max(8,s);ox=(VW-W*s)/2;oy=top+Math.max(0,Math.min(18,(VH-top-bot-H*s)/2));bgw=-1}
addEventListener('resize',size);
const X=x=>ox+x*s,Y=y=>oy+y*s;
function layer(w){ // ground and stone are drawn once per wave, not every frame
  if(bgw===w)return;bgw=w;if(!bg)bg=document.createElement('canvas');bg.width=cv.width;bg.height=cv.height;const g=bg.getContext('2d');g.setTransform(DPR,0,0,DPR,ox*DPR,oy*DPR);Art.ground(g,s,w);Art.stone(g,s,w);
}
const font=(z,w)=>{c.font=(w||800)+' '+z+'px ui-rounded,"SF Pro Rounded","Baloo 2","Nunito","Trebuchet MS",system-ui,sans-serif'};
function label(t,x,y,z,col,al,w){font(z,w);c.textAlign=al||'center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=Math.max(3,z*.24);c.strokeStyle=INK;c.strokeText(t,x,y);c.fillStyle=col||'#fff';c.fillText(t,x,y)}
function plain(t,x,y,z,col,al,w){font(z,w);c.textAlign=al||'center';c.textBaseline='middle';c.fillStyle=col;c.fillText(t,x,y)}
function draw(t,dt){
  const w=V.ph==='win'?11:V.w;layer(w);
  shake=Math.max(0,shake-dt*2.6);const q=shake*shake*13,sx=(Math.random()-.5)*q*2,sy=(Math.random()-.5)*q*2;
  c.setTransform(1,0,0,1,0,0);c.drawImage(bg,Math.round(sx*DPR),Math.round(sy*DPR));
  c.setTransform(DPR,0,0,DPR,(ox+sx)*DPR,(oy+sy)*DPR);
  for(let i=0;i<4;i++){Art.spikes(c,i,s,V.trap[i]);Art.logs(c,i,s,V.wall[i])}
  // where a charging boss is headed
  for(const e of V.E)if(e.m==='aim'){c.globalAlpha=.25+.2*Math.sin(t/70);c.strokeStyle='#e8452f';c.lineWidth=2.6*s;c.lineCap='butt';c.beginPath();c.moveTo(e.x*s,e.y*s);c.lineTo(CX*s,CY*s);c.stroke();c.globalAlpha=1}
  for(const z of V.Z)if(z.k==='dome'){c.globalAlpha=.25;Art.el(c,z.x*s,z.y*s,z.r*s,null,'#8ec5ff');c.globalAlpha=1}
  for(const g of V.G)Art.coin(c,g.x*s,g.y*s,s,g.v,t,g.t<2.5&&Math.sin(t/60)>0?.35:1);
  aimGuide(t);
  const L2=[];for(const e of V.E)L2.push([e.y,0,e]);for(let i=0;i<3;i++)if(V.H[i].on)L2.push([D[i].y,1,i]);L2.push([CY+.9,2]);
  L2.sort((a,b)=>a[0]-b[0]);const alive={};
  for(const[,k,o]of L2){
    if(k===0){alive[o.id]=1;const r=trk[o.id]||(trk[o.id]={hp:o.hp,hf:0,x:o.x,f:1});r.hf=Math.max(0,r.hf-dt);if(o.hp<r.hp-1.5){r.hf=.1;if(r.hp-o.hp>9)text(o.x+(Math.random()-.5)*.6,o.y-.7,''+Math.round(r.hp-o.hp),'#fff',.46);r.hp=o.hp}else if(o.hp>r.hp)r.hp=o.hp;if(Math.abs(o.x-r.x)>.02){r.f=o.x>r.x?1:-1;r.x=o.x}
      if(!met.has(o.ty)&&TIP[o.ty]){met.add(o.ty);tip(TIP[o.ty],5000)}
      Art.foe(c,o,s,t,{hf:r.hf,face:r.f});if(o.hp<o.mx*.98&&o.ty!=='egg'&&o.ty!=='ram'&&o.ty!=='king')bar(o.x*s,(o.y-FOE[o.ty].r-.62)*s,FOE[o.ty].r*2*s,.13*s,o.hp/o.mx,'#ff6f61')}
    else if(k===1){const h=V.H[o],d=D[o];const f=o===me()?L:h;if(o===me()&&!h.dn){Art.el(c,d.x*s,(d.y+.5)*s,.72*s,.3*s,null,'#fff',.1*s)}
      if(h.inv>0&&!h.dn&&Math.sin(t/40)>0)c.globalAlpha=.55;Art.guy(c,o,d.x*s,d.y*s,s,t,{fx:f.fx,fy:f.fy,move:d.mv>0&&!h.dn,dn:h.dn,kick:d.kick});c.globalAlpha=1;
      const nz=Math.max(11,.52*s);
      if(h.dn){c.lineWidth=.2*s;c.strokeStyle='rgba(36,26,58,.55)';c.beginPath();c.arc(d.x*s,d.y*s,1.05*s,0,TAU);c.stroke();c.strokeStyle='#b8ffcf';c.beginPath();c.arc(d.x*s,d.y*s,1.05*s,-Math.PI/2,-Math.PI/2+TAU*h.rv);c.stroke();label('Help!',d.x*s,(d.y-1.45+Math.sin(t/150)*.12)*s,nz*1.15,'#ff9c90')}
      else{const m=Sim.maxhp(V,o);if(h.hp<m*.99)bar(d.x*s,(d.y-1.12)*s,1.25*s,.17*s,h.hp/m,HC[o]);if(o!==me())label(nm(o),d.x*s,(d.y+.95)*s,nz,'#fff',null,700)}}
    else{const hid=Math.abs(L.x-CX)<1.7&&L.y<CY-.6&&L.y>CY-4;c.globalAlpha=hid?.5:1;Art.keep(c,s,w,V.keep/V.km,t,t-keepHit<160?Math.sin(t/14)*.08*s:0);c.globalAlpha=1}
  }
  for(const k in trk)if(!alive[k])delete trk[k];
  for(const z of V.Z)if(z.k==='dome'){c.globalAlpha=.85;Art.el(c,z.x*s,z.y*s,z.r*s,null,null,'#e8f3ff',.12*s);c.globalAlpha=.3;Art.el(c,(z.x-z.r*.35)*s,(z.y-z.r*.45)*s,z.r*.3*s,z.r*.16*s,'#fff');c.globalAlpha=1}
    else{Art.guy(c,2,z.x*s,z.y*s,s,t,{fx:0,fy:1,move:true});label('?!',z.x*s,(z.y-1.4)*s,.8*s,'#ffe07a')}
  const mineC=me()===0&&V.H[0].on!==2;
  for(const g of ghosts){g.t+=dt;ball(g);if(g.t>=g.T){g.x=1;blast(g.tx,g.ty,g.r,g.k==='mega')}}ghosts=ghosts.filter(g=>g.t<g.T);
  for(const p of V.P){if(p.k==='goo'){Art.el(c,p.x*s,(p.y+.3)*s,.2*s,.09*s,'rgba(36,26,58,.25)');Art.el(c,p.x*s,p.y*s,.23*s,null,p.s==='king'?'#a9ecff':'#5fe0b8',INK,.07*s)}else if(!mineC)ball(p)}
  for(const r of rings){r.t+=dt;const k=Math.min(1,r.t/r.T),R=r.r*(.35+.65*Math.sqrt(k))*s;c.globalAlpha=1-k;if(r.f)Art.el(c,r.x*s,r.y*s,R,null,'rgba(255,255,255,.55)',r.c,.2*s);else if(r.an!==undefined){c.strokeStyle=r.c;c.lineWidth=.34*s*(1-k*.6);c.lineCap='round';c.beginPath();c.arc(r.x*s,r.y*s,R,r.an-1.05,r.an+1.05);c.stroke()}else Art.el(c,r.x*s,r.y*s,R,null,null,r.c,.22*s);c.globalAlpha=1}rings=rings.filter(r=>r.t<r.T);
  for(const p of bits){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=5*dt;p.vx*=.96;const k=1-p.t/p.T;if(k>0){c.fillStyle=p.c;c.globalAlpha=Math.min(1,k*1.6);c.beginPath();c.arc(p.x*s,p.y*s,p.r*s*(.4+.6*k),0,TAU);c.fill()}}c.globalAlpha=1;bits=bits.filter(p=>p.t<p.T);
  for(const p of pop){p.t+=dt;const k=p.t/.9;c.globalAlpha=Math.max(0,Math.min(1,2.4-2.4*k));label(p.s,clamp(p.x,1.6,W-1.6)*s,(p.y-k*.9)*s,Math.max(11,p.z*s*(p.t<.08?1.35:1)),p.c)}c.globalAlpha=1;pop=pop.filter(p=>p.t<.9);
  hud(t);
}
function ball(p){const k=Math.min(1,p.t/p.T),x=p.sx+(p.tx-p.sx)*k,y=p.sy+(p.ty-p.sy)*k,m=p.k==='mega',z=Math.sin(k*Math.PI)*Math.min(2.2,dist(p.sx,p.sy,p.tx,p.ty)*.28);
  c.globalAlpha=.5;Art.el(c,p.tx*s,p.ty*s,(m?3.1:UP[0].rad[V.up[0]])*s*(.5+.5*k),null,null,'#fff',.07*s);c.globalAlpha=1;Art.el(c,x*s,y*s,(m?.5:.26)*s,(m?.24:.13)*s,'rgba(36,26,58,.3)');Art.el(c,x*s,(y-z)*s,(m?.6:.34)*s,null,'#fff',INK,.09*s);Art.el(c,(x+.08)*s,(y-z+.1)*s,(m?.36:.18)*s,null,'#c9dcff')}
function bar(x,y,w,h,k,col){h=Math.max(4,h);Art.rr(c,x-w/2-1.5,y-1.5,w+3,h+3,h,INK);if(k>0)Art.rr(c,x-w/2,y,Math.max(h,w*clamp(k,0,1)),h,h/2,col)}
function aimVec(b){const B=btn[b],i=me(),k=i===0?.13:.05;return[B.dx*k,B.dy*k]}
function aimGuide(t){
  for(let b=0;b<2;b++){const B=btn[b];if(B.id===null||!B.drag||V.ph!=='fight')continue;const i=me(),v=aimVec(b),l=Math.hypot(v[0],v[1])||1;c.globalAlpha=(b?L.c1:L.c0)>0?.35:.85;
    if(i===0){const m=Math.min(l,10.5),x=L.x+v[0]/l*m,y=L.y+v[1]/l*m;c.setLineDash([.35*s,.3*s]);c.strokeStyle='#fff';c.lineWidth=.12*s;c.beginPath();c.moveTo(L.x*s,L.y*s);c.quadraticCurveTo((L.x+x)/2*s,((L.y+y)/2-m*.22)*s,x*s,y*s);c.stroke();c.setLineDash([]);Art.el(c,x*s,y*s,(b?3.1:UP[0].rad[V.up[0]])*s,null,'rgba(232,69,47,.25)','#e8452f',.14*s)}
    else if(!b){const a=Math.atan2(v[1],v[0]),R=i===1?2.8:4.2;c.fillStyle='rgba(255,255,255,.5)';c.beginPath();if(i===1){c.moveTo(L.x*s,L.y*s);c.arc(L.x*s,L.y*s,R*s,a-1.1,a+1.1);c.closePath();c.fill()}else{c.strokeStyle='#fff';c.lineWidth=1.1*s;c.lineCap='round';c.globalAlpha*=.55;c.moveTo(L.x*s,L.y*s);c.lineTo((L.x+Math.cos(a)*R)*s,(L.y+Math.sin(a)*R)*s);c.stroke()}}
    c.globalAlpha=1}
}
/* ---------- around the edge of the screen ---------- */
let hot=[];                                                          // tappable shop spots, in screen pixels
const BP=()=>[{x:VW-62,y:VH-bot-66,r:46},{x:VW-150,y:VH-bot-44,r:31}];
function hud(t){
  c.setTransform(DPR,0,0,DPR,0,0);hot=[];const y0=top-54,i=me(),h=V.H[i];
  if(t-ouch<220){c.globalAlpha=.35*(1-(t-ouch)/220);c.fillStyle='#e8452f';c.fillRect(0,0,VW,VH);c.globalAlpha=1}
  const mw=Math.min(VW,560),mx=(VW-mw)/2;
  c.fillStyle=INK;c.fillRect(0,0,VW,top-4);
  // the fort's strength, wave, gold
  const bw=mw*.36,k=V.keep/V.km;plain('Fort',mx+14,y0+14,13,'#cfc6ea','left',700);plain(Math.ceil(V.keep)+'',mx+14+bw,y0+14,14,'#fff','right');
  Art.rr(c,mx+14,y0+25,bw,15,8,'#43366a');Art.rr(c,mx+14,y0+25,Math.max(12,bw*k),15,8,k>.5?'#5fd38d':k>.25?'#ffc927':'#ff5a4a');
  const wx=mx+mw*.605;plain(V.w?'Wave '+V.w+'/'+LAST:'Get ready',wx,y0+20,17,'#fff');
  if(V.lv>1)plain('Harder ×'+(V.lv-1),wx,y0+39,13,'#cfc6ea',null,700);else if(V.ph==='fight'){const n=V.E.length+(keeper?V.Q.length:S.qn||0);plain(n+' left',wx,y0+39,13,'#cfc6ea',null,700)}
  Art.coin(c,mx+mw-72,y0+22,26,1,0,1);plain(''+V.gold,mx+mw-56,y0+23,21,'#ffe07a','left');
  const B=V.E.find(e=>e.ty==='ram'||e.ty==='king');let ty=top+18;
  if(B){const w=mw*.72,X0=VW/2-w/2;Art.rr(c,X0-3,top+5,w+6,16,8,INK);Art.rr(c,X0,top+8,Math.max(10,w*B.hp/B.mx),10,5,B.ck>0?'#ff8fa8':'#8d80c9');label(B.ck>0?'Hit it now!':B.ty==='king'?'The Winter King':'The Ram',VW/2,top+31,14,'#fff');ty=top+58}
  // muted / which seat keeps trying: small dot when messages take the slow road
  if(V.ph==='build')shopUI(t,mx,mw);
  if(V.ph==='fight'&&!mask){
    if(h.dn){label(Sim.ROLES.some((_,j)=>j!==i&&!V.H[j].dn)?'You’re down. Shout for help!':'Everyone is down!',VW/2,VH-bot-120,20,'#ff9c90')}
    else BP().forEach((b,j)=>{const cdn=j?L.c1:L.c0,mxc=j?HERO[i].cd[1]:i===0?UP[0].cd[V.up[0]]:HERO[i].cd[0],on=btn[j].id!==null,R=b.r*(on?.93:1);
      const al=j?.8:.88;c.globalAlpha=al;Art.el(c,b.x,b.y+4,R,null,INK);Art.el(c,b.x,b.y,R,null,cdn>0?'#6d6590':Art.HC[i],INK,4);
      if(cdn>0){c.beginPath();c.moveTo(b.x,b.y);c.arc(b.x,b.y,R-3,-Math.PI/2,-Math.PI/2+TAU*(1-cdn/mxc));c.closePath();c.fillStyle=Art.HC[i];c.globalAlpha=.6;c.fill();c.globalAlpha=al}
      c.globalAlpha=1;label(BTN[i][j],b.x,b.y,j?(BTN[i][j].length>6?12:13):19,'#fff');
      if(j&&cdn>1)label(Math.ceil(cdn)+'',b.x,b.y+b.r+1,13,'#fff')});
  }
  if(stick.id!==null&&!mask){c.globalAlpha=.35;Art.el(c,stick.x,stick.y,48,null,'#fff',INK,3);c.globalAlpha=.8;const l=Math.hypot(stick.cx-stick.x,stick.cy-stick.y),m=Math.min(1,46/(l||1));Art.el(c,stick.x+(stick.cx-stick.x)*m,stick.y+(stick.cy-stick.y)*m,22,null,HC[i],INK,3);c.globalAlpha=1}
  if(V.ph==='build'&&(V.w===(V.ws||0))&&roleTold!==gid+''+i){roleTold=gid+''+i;tip(ROLETIP[i],60000);tipT.role=1}
  if(tipT&&V.ph==='fight'&&tipT.role)tipT=null;
  if(tipT&&!tipT.role&&t-tipT.t<tipT.ms&&V.ph!=='over'&&V.ph!=='win'){const L3=wrap(tipT.s,Math.min(VW-44,400),16),bh=L3.length*20+16,yy=ty;font(16,700);const ww=Math.max(...L3.map(q=>c.measureText(q).width))+30;c.globalAlpha=Math.min(1,(tipT.ms-(t-tipT.t))/300);Art.rr(c,VW/2-ww/2,yy,ww,bh,14,'#fff',INK,3);L3.forEach((q,j)=>plain(q,VW/2,yy+18+j*20,16,INK,null,700));c.globalAlpha=1}
  if(bigT&&t-bigT.t<1500){const k=(t-bigT.t)/1500,z=k<.12?1.6-5*k:1;c.globalAlpha=Math.min(1,(1-k)*4);label(bigT.s,VW/2,oy+CY*s-5.2*s,Math.min(46,VW*.11)*z,'#fff');c.globalAlpha=1}
  if(mask||cd>0)pauseUI(t);
}
function wrap(q,w,z){font(z,700);const o=[];let l='';for(const p of q.split(' ')){const n=l?l+' '+p:p;if(c.measureText(n).width>w&&l){o.push(l);l=p}else l=n}o.push(l);return o}
function chip(x,y,w,h,id,a,b,ok,pr){ // a buy button
  const pressed=now()-(L.bt&&L.bt[id]||0)<140;Art.rr(c,x-w/2,y-h/2+3,w,h,11,INK);Art.rr(c,x-w/2,y-h/2+(pressed?2:0),w,h,11,ok?'#fff':'#b9b4cf',INK,3);
  plain(a,x,y-(pr===''?0:8),14,ok?INK:'#6d6590',null,800);if(pr!=='')plain(pr,x,y+9,13,ok?'#a65f00':'#6d6590',null,800);
  hot.push({x:x-w/2-2,y:y-h/2-2,w:w+4,h:h+6,id,b});
}
function shopUI(t,mx,mw){
  const nextW=V.w+1,cw=clamp(s*2.7,48,64);
  // what is coming, shown where it will come from
  const f=Sim.wave(nextW,V.gid%1e6,V.lv),by=[{},{},{},{}];f.forEach(g=>by[g.side][g.ty]=(by[g.side][g.ty]||0)+g.n);
  const rowY=VH-bot-40,tl=tipT&&tipT.role?wrap(tipT.s,Math.min(VW-28,480),16):[],ph=tl.length?tl.length*20+8:0;
  for(let i=0;i<4;i++){const L4=Object.entries(by[i]);const v=!!DIR[i][0],g=GP[i],tr=Sim.trapAt(i);
    if(L4.length){const pul=1+.05*Math.sin(t/180),ic=clamp(s*.86,14,22);
      L4.forEach(([ty,n],k)=>{let x,y;if(v){x=X(CX+DIR[i][0]*8)-DIR[i][0]*8;y=Y(CY)+(k+1)*ic*2.25+18}else{x=X(CX)+(k%2?1:-1)*(cw/2+ic*1.6+7+(k>>1)*ic*3.4);y=Y(g[1])+DIR[i][1]*Math.max(46,s*2.35)}
        const big=ty==='ram'||ty==='king'||ty==='brute';Art.rr(c,x-ic*(v?1.15:1.6),y-ic*1.02,ic*(v?2.3:3.2),ic*2.04,ic*.7,'rgba(232,69,47,.92)',INK,2.5);
        c.save();c.translate(x-(v?0:ic*.62),y+(v?-ic*.1:ic*.1));Art.foe(c,{ty,x:0,y:0,id:0,sn:1,ck:0,m:'',t:0,c:9},ic*(big?.62:1.12)*pul,t,{hf:0,face:1});c.restore();
        if(n>1)label('×'+n,x+(v?ic*.66:ic*.86),y+(v?ic*.66:0),13,'#fff')});}
    const gx=X(g[0]),gy=Y(g[1]),d=Math.max(46,s*2.35),p1=Sim.price(V,'wall',i),p2=Sim.price(V,'trap',i);
    chip(gx,gy,cw,40,'wall'+i,V.wall[i]>0?'Wall +':'Wall',['wall',i],p1&&p1<=V.gold,p1?p1+'':'max');
    chip(v?clamp(gx+DIR[i][0]*(cw+4),cw/2+4,VW-cw/2-4):gx,gy+DIR[i][1]*d,cw,40,'trap'+i,'Spikes',['trap',i],p2&&p2<=V.gold,p2?p2+'':'max');
  }
  // bottom row
  Art.rr(c,-4,rowY-38-ph,VW+8,VH,0,INK);tl.forEach((q,j)=>plain(q,VW/2,rowY-38-ph+18+j*20,16,'#fff',null,700));const n=5,g=6,w=(mw-20-g*(n-1))/n;
  ['Cannon','Shield','Runner'].forEach((q,i)=>{const p=Sim.price(V,'up',i),x=mx+10+w/2+i*(w+g);chip(x,rowY,w,54,'up'+i,q,['up',i],p&&p<=V.gold,p?p+'':'max');for(let k=0;k<3;k++)Art.el(c,x+(k-1)*11,rowY-21,3.4,null,k<V.up[i]?HC[i]:'#d9d4ea',INK,1.5)});
  {const p=Sim.price(V,'fix',0);chip(mx+10+w/2+3*(w+g),rowY,w,54,'fix','Repair',['fix',0],p&&p<=V.gold,p?p+'':'full')}
  {const x=mx+10+w/2+4*(w+g),on=L.rdy===nextW,k=V.H.filter(h=>h.rdy||h.on===2).length;Art.rr(c,x-w/2,rowY-27+3,w,54,11,INK);Art.rr(c,x-w/2,rowY-27,w,54,11,on?'#2f8f5b':'#5fd38d',INK,3);plain(on?'Ready':'Ready?',x,rowY-8,14,on?'#fff':INK);plain(k+' of 3',x,rowY+10,13,on?'#fff':INK,null,700);hot.push({x:x-w/2-2,y:rowY-32,w:w+4,h:64,id:'rdy'})}
  label(V.t>0?'Wave '+nextW+' in '+Math.ceil(V.t):'Here they come',VW/2,top+18,20,'#fff');
}
function pauseUI(t){
  c.fillStyle='rgba(36,26,58,.72)';c.fillRect(0,0,VW,VH);
  if(mask){const g=[0,1,2].filter(i=>mask>>i&1).map(nm).join(' and ');label('Paused',VW/2,VH*.34,40,'#fff');wrap('Waiting for '+g+' to come back. Nothing is lost.',VW-60,18).forEach((q,j)=>label(q,VW/2,VH*.34+44+j*24,18,'#fff',null,700));
    if(!pz0)pz0=t;const x=VW/2,y=VH*.34+140;Art.rr(c,x-125,y-25,250,54,16,INK);Art.rr(c,x-125,y-28,250,54,16,fill?'#6d6590':'#fff',INK,3);plain(fill?'Bot on its way…':'Go on, let a bot fill in',x,y,17,fill?'#fff':INK);hot=[{x:x-125,y:y-28,w:250,h:60,id:'fill'}]}
  else{pz0=0;hot=[];label(Math.ceil(cd)+'',VW/2,VH*.4,90,'#fff')}
}

/* ---------- touch ---------- */
function tapHot(x,y){for(const h of hot)if(x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h){
    if(h.id==='rdy'){L.rdy=L.rdy===V.w+1?0:V.w+1;snd('tick')}else if(h.id==='fill'){fill=1;snd('tick')}
    else if(h.b){const p=Sim.price(V,h.b[0],h.b[1]);if(!p||p>V.gold){snd('no')}else{L.bt=L.bt||{};if(now()-(L.bt[h.id]||0)<260)return true;L.bt[h.id]=now();L.buys=L.buys.concat([[++L.nb,h.b[0],h.b[1]]]).slice(-5);buzz(12);snd('tick')}}
    return true}return false}
cv.addEventListener('pointerdown',e=>{e.preventDefault&&e.preventDefault();audio();if(!playing()||!V)return;const x=e.clientX,y=e.clientY;try{cv.setPointerCapture(e.pointerId)}catch(_){}
  if(tapHot(x,y)||mask)return;
  if(V.ph==='fight'){const P=BP();for(let b=0;b<2;b++)if(Math.hypot(x-P[b].x,y-P[b].y)<P[b].r+(b?8:14)&&btn[b].id===null){Object.assign(btn[b],{id:e.pointerId,x,y,dx:0,dy:0,drag:0,at:now(),lock:0});if(b===0||true){if(!(b?L.c1:L.c0))btn[b].tap=1}return}}
  if(stick.id===null){stick.id=e.pointerId;stick.x=stick.cx=x;stick.y=stick.cy=y}});
cv.addEventListener('pointermove',e=>{const x=e.clientX,y=e.clientY;if(e.pointerId===stick.id){stick.cx=x;stick.cy=y;const l=Math.hypot(x-stick.x,y-stick.y);if(l>62){stick.x+=(x-stick.x)*(1-62/l);stick.y+=(y-stick.y)*(1-62/l)}}
  for(const B of btn)if(B.id===e.pointerId){B.dx=x-B.x;B.dy=y-B.y;if(Math.hypot(B.dx,B.dy)>16)B.drag=1}});
const up=(e,cancel)=>{if(e.pointerId===stick.id)stick.id=null;btn.forEach((B,b)=>{if(B.id!==e.pointerId)return;B.id=null;if(cancel===true||!playing()||!V)return;
    if(B.drag){if(Math.hypot(B.dx,B.dy)>12)fire(b,aimVec(b))}else if(now()-B.at<=140||b||(L.c0>0&&L.c0<.35))fire(b,null)})};
cv.addEventListener('pointerup',e=>up(e));cv.addEventListener('pointercancel',e=>up(e,true));
addEventListener('keydown',e=>{if(e.target&&e.target.tagName==='INPUT')return;const k=e.key.toLowerCase();if(playing()&&!e.repeat){if(k===' '||k==='j'){e.preventDefault();fire(0,null)}if(k==='k'||k==='shift')fire(1,null)}keysD.add(k)});
addEventListener('keyup',e=>keysD.delete(e.key.toLowerCase()));addEventListener('blur',()=>keysD.clear());
for(const k of['gesturestart','contextmenu','dblclick'])document.addEventListener(k,e=>{if(playing())e.preventDefault()});
const buzz=v=>{try{navigator.vibrate&&navigator.vibrate(v)}catch(_){}};
let lock=null;async function wake(){try{if(navigator.wakeLock&&playing())lock=await navigator.wakeLock.request('screen')}catch(_){}}

/* ---------- sound, made on the spot ---------- */
let ac=null,nb=null,muted=store('mute')==='1',lastS={};
function audio(){if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;ac=new A();nb=ac.createBuffer(1,ac.sampleRate*.6,ac.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch(_){ac=null}}
function tone(f,f2,d,v,ty,at){const o=ac.createOscillator(),g=ac.createGain(),T=ac.currentTime+(at||0);o.type=ty||'square';o.frequency.setValueAtTime(f,T);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),T+d);g.gain.setValueAtTime(v,T);g.gain.exponentialRampToValueAtTime(.0008,T+d);o.connect(g);g.connect(ac.destination);o.start(T);o.stop(T+d+.02)}
function hiss(d,v,f,at){const n=ac.createBufferSource(),g=ac.createGain(),q=ac.createBiquadFilter(),T=ac.currentTime+(at||0);n.buffer=nb;q.type='lowpass';q.frequency.setValueAtTime(f,T);q.frequency.exponentialRampToValueAtTime(Math.max(60,f*.2),T+d);g.gain.setValueAtTime(v,T);g.gain.exponentialRampToValueAtTime(.0008,T+d);n.connect(q);q.connect(g);g.connect(ac.destination);n.start(T);n.stop(T+d+.02)}
const SND={fire:()=>{tone(170,45,.16,.22,'triangle');hiss(.12,.2,1800)},fire2:()=>{tone(110,28,.4,.3,'triangle');hiss(.3,.28,1400)},blast:()=>{hiss(.28,.32,900);tone(95,30,.25,.25,'sine')},mega:()=>{hiss(.55,.5,1100);tone(70,22,.6,.45,'sine')},
  die:()=>tone(420,90,.12,.07),pop:()=>{hiss(.18,.22,1600);tone(200,50,.14,.14,'triangle')},bash:()=>{hiss(.09,.24,2600);tone(230,80,.12,.2,'triangle')},crack:()=>{tone(900,300,.1,.12);hiss(.1,.15,5000)},dome:()=>tone(300,760,.35,.12,'sine'),dash:()=>hiss(.16,.16,4200),slash:()=>hiss(.06,.08,6500),
  chip:()=>hiss(.06,.09,900),break:()=>{hiss(.4,.34,800);tone(120,40,.3,.2,'triangle')},spit:()=>tone(260,520,.08,.04,'sine'),keep:()=>{tone(90,40,.2,.3,'sine');hiss(.1,.14,500)},ow:()=>tone(330,140,.12,.12,'sawtooth'),down:()=>{tone(400,100,.5,.16,'sawtooth')},up:()=>{[523,659,784].forEach((f,i)=>tone(f,f,.14,.1,'triangle',i*.07))},
  coin:()=>{tone(988,988,.05,.05);tone(1319,1319,.12,.05,'square',.05)},buy:()=>{tone(523,523,.07,.08,'triangle');tone(784,784,.12,.08,'triangle',.07)},tick:()=>tone(700,650,.04,.06,'triangle'),no:()=>tone(160,130,.12,.09),horn:()=>{tone(147,147,.5,.16,'sawtooth');tone(220,220,.7,.13,'sawtooth',.28)},horn2:()=>{tone(98,92,.8,.22,'sawtooth')},
  stop:()=>{hiss(.4,.5,1500);tone(140,35,.5,.4,'square')},clear:()=>[523,659,784,1047].forEach((f,i)=>tone(f,f,.2,.09,'triangle',i*.09)),lose:()=>[330,294,247,165].forEach((f,i)=>tone(f,f*.97,.42,.14,'sawtooth',i*.26)),win:()=>[523,659,784,1047,784,1047,1319].forEach((f,i)=>tone(f,f,.26,.11,'triangle',i*.13))};
function snd(k){if(!ac||muted||ac.state!=='running')return;const t=now();if(t-(lastS[k]||0)<45)return;lastS[k]=t;try{SND[k]&&SND[k]()}catch(_){}}

/* ---------- lobby and end screens ---------- */
const nameIn=$('#name');nameIn.value=store('name')||'';
function myName(){return (nameIn.value||'').replace(/[<>&"]/g,'').trim().slice(0,12)||(me()>=0?NAME[me()]:'Friend')}
nameIn.addEventListener('input',()=>store('name',nameIn.value));
nameIn.addEventListener('change',()=>{if(me()>=0&&!SOLO)net.sit(me(),myName())});
function show(k){for(const q of['lobby','game'])$('#'+q).classList.toggle('on',q===k);if(k==='game'){size();wake()}else{hideEnd()}}
const note=q=>{$('#note').textContent=q||''};
let lobK='',auto=0;
function lobby(){
  if(!net.ready)return $('#say').textContent!=='Finding the fort…'?void($('#say').textContent='Finding the fort…'):0;
  const T=[0,1,2].map(i=>SOLO?i===me():net.taken(i)),n=T.filter(Boolean).length,m=me();
  for(let i=0;i<3;i++)names[i]=net.name(i);
  if(!auto&&!SOLO){auto=1;const i=[0,1,2].find(i=>net.rec[i]&&net.rec[i].p===net.pid);if(i!==undefined&&Date.now()-(+store('sat')||0)<36e5*3){sit(i);return}}
  const aw=[0,1,2].map(i=>!SOLO&&T[i]&&i!==m&&!!net.rec[i].aw),gone=aw.indexOf(true);const k=JSON.stringify([T,m,names,net.table,aw]);if(k===lobK)return;lobK=k;
  for(let i=0;i<3;i++){const b=$('#p'+i);b.className='pick p'+i+(i===m?' mine':T[i]?' gone':'');b.disabled=T[i]&&i!==m;b.setAttribute('aria-pressed',i===m);b.querySelector('.who').textContent=i===m?'You':T[i]?(names[i]||'Taken')+(aw[i]?' (away)':''):'Tap to play'}
  const left=3-n,full=n===3&&m<0;
  $('#say').textContent=SOLO?(m<0?'Pick your fighter. Two bots play the others.':''):full?'This fort has its three players.':m<0?'Pick your fighter.':left?(left===2?'Waiting for two more players.':'Waiting for one more player.'):gone>=0?nm(gone)+' stepped away. Waiting for them to come back.':'All three are here!';
  $('#start').hidden=!(m>=0&&(SOLO||n===3&&gone<0));$('#share').hidden=SOLO||m<0||n===3;$('#other').hidden=!full;
}
async function sit(i){
  audio();if(net.taken(i)&&i!==me()&&!(net.rec[i]&&net.rec[i].p===net.pid)&&!SOLO)return;note('');
  if(me()>=0&&me()!==i)net.leave();store('sat',Date.now());
  const ok=await net.sit(i,(nameIn.value||'').trim().slice(0,12)||NAME[i]);if(!ok)note('Couldn’t reach the fort. Check your connection and tap again.');lobK='';lobby();
}
for(let i=0;i<3;i++)$('#p'+i).addEventListener('click',()=>{snd('tick');sit(i)});
$('#start').addEventListener('click',()=>{audio();if(me()<0)return;begin(0,1)});
$('#other').addEventListener('click',()=>{const t=net.table%9+1;history.replaceState(null,'','#'+t);lobK='';net.move(t)});
$('#share').addEventListener('click',async()=>{const u=location.href.split('#')[0]+(net.table>1?'#'+net.table:'');try{if(navigator.share){await navigator.share({title:'Hold the Fort',url:u});return}}catch(e){if(e&&e.name==='AbortError')return}try{await navigator.clipboard.writeText(u);note('Link copied.')}catch(_){note(u)}});
const mu=()=>{$('#mute').textContent=muted?'Sound off':'Sound on';$('#mute').setAttribute('aria-pressed',!muted)};mu();
$('#mute').addEventListener('click',()=>{audio();muted=!muted;store('mute',muted?'1':'0');mu()});
function poster(t){const e=$('#poster'),g=e.getContext('2d'),r=e.getBoundingClientRect();if(!r.width)return;const d=Math.min(2,devicePixelRatio||1),w=Math.round(r.width*d),h=Math.round(r.height*d);if(e.width!==w||e.height!==h){e.width=w;e.height=h}
  const k=Math.max(w/16.5,h/11.6);if(!poster.b||poster.b.width!==w||poster.b.height!==h){const b=poster.b=document.createElement('canvas');b.width=w;b.height=h;const q=b.getContext('2d');q.setTransform(1,0,0,1,w/2-CX*k,h*.49-CY*k);Art.ground(q,k,3);Art.stone(q,k,3)}
  g.setTransform(1,0,0,1,0,0);g.drawImage(poster.b,0,0);g.setTransform(1,0,0,1,w/2-CX*k,h*.49-CY*k);
  Art.logs(g,1,k,90);const F=[['brute',2.7,11,9],['grunt',3.4,14.3,2],['bomber',15.2,14.6,3],['grunt',15.3,11.2,4],['spit',2.6,16.2,5]];for(const[ty,x,y,id]of F)Art.foe(g,{ty,x,y,id,sn:0,ck:0,m:'',t:0,c:9,s:0},k,t,{hf:0,face:x<9?1:-1});
  Art.keep(g,k,4,1,t);Art.guy(g,0,6.6*k,14.6*k,k*1.25,t,{fx:-1,fy:.1,kick:0});Art.guy(g,2,11.4*k,14.9*k,k*1.25,t,{fx:1,fy:.2,move:true});Art.guy(g,1,9*k,15.9*k,k*1.25,t,{fx:.4,fy:1,kick:0})}
function lobbyArt(t){poster(t);for(let i=0;i<3;i++){const e=$('#a'+i),g=e.getContext('2d');if(!g||e.width<10)continue;const k=e.width;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,k,e.height);Art.guy(g,i,k*.5,e.height*.62,k*.38,t,{fx:1,fy:i===1?.3:0,move:me()===i,kick:0})}}
const WHY={bomber:['Bombers','Runner, meet them before the gate.'],spit:['Spitters','They shoot from outside. Cannon and Runner, go for them first.'],grunt:['Grunts','Wall the busy gate and let the Cannon hit the crowd.'],shell:['Shells','Nothing hurts them until the Shield bashes them open.'],brute:['Yetis','Save the Big One for them, and hit them all together.'],ram:['The Ram','Shield, stand on the red line before it charges.'],king:['The Winter King','Stop his charge, then all hit him while he’s dizzy.'],thief:['Thieves','']};
function showEnd(){
  const z=S,win=z.ph==='win',best=Math.max(+store('best')||0,win?LAST:z.w-1);store('best',best);
  $('#et').textContent=win?'You held the fort!':'The fort fell on wave '+z.w;
  const h=Object.entries(z.hurt).sort((a,b)=>b[1]-a[1]),sum=h.reduce((a,b)=>a+b[1],0)||1,p=$('#bars');p.textContent='';
  $('#why').textContent=win?'The sun is up and the monsters are gone.':z.why==='down'?'All three of you were down at once. Stay close enough to help each other up.':h[0]&&WHY[h[0][0]]?WHY[h[0][0]][1]:'';
  if(z.why!=='down'||win)h.slice(0,3).forEach(([k,v])=>{const d=document.createElement('div');d.className='bar';const a=document.createElement('span'),b=document.createElement('i'),q=document.createElement('b');a.textContent=(WHY[k]||[k])[0];b.style.width=Math.max(4,Math.round(v/sum*100))+'%';q.textContent=Math.round(v/sum*100)+'%';const w=document.createElement('em');w.appendChild(b);d.append(a,w,q);p.appendChild(d)});
  $('#bh').hidden=!p.children.length;$('#bh').textContent=win?'What hurt the fort most':'What broke the fort';
  const r=z.st.rev.reduce((a,b)=>a+b,0);
  $('#facts').textContent='Together: '+z.st.kills+' monsters stopped, '+r+(r===1?' rescue':' rescues')+', '+z.st.gold+' gold collected and '+z.st.lost+' lost.';
  $('#again').textContent=win?'Again, harder':'Again';$('#from').hidden=win||best<5||z.ws>=5;$('#end').classList.add('on');
}
function hideEnd(){endOn=0;$('#end').classList.remove('on')}
$('#again').addEventListener('click',()=>{audio();if(!S||S.ph!=='over'&&S.ph!=='win')return;begin(S.ph==='over'?S.ws:0,S.ph==='win'?S.lv+1:S.lv)});
$('#from').addEventListener('click',()=>{audio();if(!S||S.ph!=='over')return;begin(5,S.lv)});
$('#lob').addEventListener('click',()=>{if(SOLO){net.leave();quit();lobK='';lobby();return}net.leave();quit();auto=1;lobK='';lobby()});
size();show('lobby');
if(!SOLO){const t=+(location.hash.slice(1))||1;net.start(clamp(Math.floor(t),1,99))}
lobby();requestAnimationFrame(frame);
window.Fort={net,L,D,btn,stick,get S(){return S},get V(){return V},get keeper(){return keeper},get ep(){return ep},get mask(){return mask},get cd(){return cd},get late(){return clamp(gap*1.15+dev*2.2,55,700)},get hot(){return hot},fire,begin,frame,BP,sit};
})();
