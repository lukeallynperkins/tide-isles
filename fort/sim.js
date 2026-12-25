/* Hold the Fort: the rules of the fight. No drawing, no network.
   One phone runs step() for everyone; the others only see the result.
   Everything that matters lives in plain data (S), so another phone can take over at any moment. */
(function(root){
'use strict';
const W=18,H=26,CX=9,CY=12.5,HW=4.5,HH=5.2,GATE=1.6,KEEP=1.7,LAST=10;
const SIDES=['top','right','bottom','left'];
const DIR=[[0,-1],[1,0],[0,1],[-1,0]];
const GP=DIR.map(([a,b])=>[CX+a*HW,CY+b*HH]);                     // middle of each gate
const ROLES=['cannon','shield','runner'];
const HERO=[
  {hp:60, v:3.3, cd:[1.9,15], take:1},
  {hp:170,v:3.9, cd:[1.0,13], take:.45},
  {hp:80, v:5.6, cd:[1.7,14], take:1}];
/* hp, speed, damage per hit, hit gap, size, gold */
const FOE={
  grunt: {hp:30, v:1.6,d:9, g:.9, r:.42,au:2},
  bomber:{hp:13, v:2.9, d:34,g:0,  r:.38,au:2},
  spit:  {hp:24, v:1.45,d:6, g:1.9,r:.42,au:3},
  shell: {hp:58, v:1.1, d:13,g:1.1,r:.58,au:5},
  thief: {hp:22, v:3.3, d:0, g:0,  r:.38,au:4},
  brute: {hp:170,v:.95,d:26,g:1.5,r:.85,au:9},
  ram:   {hp:520,v:2.0, d:75,g:0,  r:1.15,au:40},
  king:  {hp:950,v:1.7, d:85,g:0,  r:1.35,au:0},
  egg:   {hp:16, v:0,   d:0, g:0,  r:.45,au:1}};
const TYPES=Object.keys(FOE);
const COST={wall:20,trap:25,fix:25,up:[35,60,95]};
const UP=[ // what each upgrade level gives
  {dmg:[36,48,62,80],rad:[1.7,1.95,2.2,2.5],cd:[1.9,1.7,1.5,1.3]},
  {hp:[170,220,280,350],dmg:[8,14,21,30],kb:[2.5,2.9,3.3,3.8]},
  {dmg:[6,9,13,18],dash:[14,20,28,38],mag:[1.9,2.4,2.9,3.4]}];
const BUILD=18,FIRST=12,KM=240;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,dist=(a,b,c,d)=>Math.hypot(a-c,b-d);
function rng(s){return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ---- what comes in each wave: the same answer on every phone, so all can see the forecast ---- */
function wave(w,seed,lv){
  const r=rng(seed*31+w*977),out=[],boss=w%5===0,k=(1.75-.03*w)*(1+.15*(lv-1));
  const sides=[0,1,2,3].sort(()=>r()-.5);
  const add=(ty,side,n,at,gap)=>{if(n>0)out.push({ty,side,n:Math.max(1,Math.round(n*k)),at,gap})};
  if(w===5){
    add('ram',sides[0],1/k,1,1);
    add('grunt',sides[1],6,4,2.2);add('bomber',sides[2],5,10,3);add('grunt',sides[3],6,20,2);add('spit',sides[1],3,26,3);add('bomber',sides[0],5,34,3);
  }else if(w===10){
    add('king',sides[0],1/k,1,1);
    add('shell',sides[1],4,5,3);add('bomber',sides[2],7,12,2.4);add('brute',sides[3],2,18,6);add('spit',sides[1],5,26,2);add('grunt',sides[2],10,32,1.2);add('thief',sides[3],3,36,3);add('bomber',sides[0],7,46,2);add('shell',sides[2],4,52,3);
  }else{
    const n=w+1;
    add('grunt',sides[0],5+w*1.5,.5,1.25-.05*w);
    if(w>=2)add('bomber',sides[1],2+w*.8,3,1.7);
    if(w>=2)add('grunt',sides[2],2+w,9,1.2);
    if(w>=3)add('shell',sides[w%2?2:3],1+w*.4,5,2.6);
    if(w>=3)add('spit',sides[3],1+w*.5,7,2);
    if(w>=4)add('bomber',sides[3],w*.6,15,1.3);
    if(w>=6)add('thief',sides[1],w-4,8,3);
    if(w>=6)add('brute',sides[2],(w-4)/2,4,5);
    if(w>=7)add('shell',sides[0],w-4,16,2);
    if(w>=8)add('spit',sides[1],w-4,18,1.5);
  }
  return out;
}
const hpMul=(w,lv)=>(1+.05*(w-1))*(1+.15*(lv-1));

function hero(i){const a=[[-2.9,1.9],[0,3.1],[2.9,1.9]][i];return {x:CX+a[0],y:CY+a[1],fx:0,fy:-1,hp:HERO[i].hp,dn:0,rv:0,c0:0,c1:0,inv:0,hot:0,n0:0,n1:0,nb:0,rdy:0,on:1}}
function make(seed,lv,from){
  const S={gid:seed,lv:lv||1,ph:'build',w:0,t:FIRST,gold:0,keep:KM,km:KM,wall:[0,0,0,0],trap:[0,0,0,0],up:[0,0,0],
    H:[0,1,2].map(hero),E:[],P:[],G:[],Z:[],Q:[],fx:[],fn:0,id:1,hurt:{},st:{k:[0,0,0],rev:[0,0,0],gold:0,lost:0,kills:0},why:'',ws:0};
  S.gold=45;
  if(from){S.w=from;S.ws=from;S.gold=45+from*42;S.t=BUILD+8}
  return S;
}
const maxhp=(S,i)=>i===1?UP[1].hp[S.up[1]]:HERO[i].hp;
function fx(S,k,x,y,a,b){S.fx.push([++S.fn,k,Math.round(x*20)/20,Math.round(y*20)/20,a||0,b||0]);if(S.fx.length>26)S.fx.shift()}

/* ---- shop ---- */
function price(S,item,slot){
  if(item==='wall')return S.wall[slot]>=270?0:COST.wall;
  if(item==='trap')return S.trap[slot]>=400?0:COST.trap;
  if(item==='fix')return S.keep>=S.km?0:COST.fix;
  if(item==='up')return COST.up[S.up[slot]]||0;
  return 0;
}
function buy(S,who,item,slot){
  if(!(slot>=0&&slot<4))return false;
  if(S.ph!=='build'&&item!=='wall'&&item!=='trap')return false;
  if(S.ph!=='build')return false;
  const p=price(S,item,slot);if(!p||S.gold<p)return false;
  S.gold-=p;
  if(item==='wall')S.wall[slot]=Math.min(270,S.wall[slot]+90);
  if(item==='trap')S.trap[slot]=Math.min(400,S.trap[slot]+200);
  if(item==='fix')S.keep=Math.min(S.km,S.keep+60);
  if(item==='up'){S.up[slot]++;if(slot===1&&!S.H[1].dn)S.H[1].hp+=UP[1].hp[S.up[1]]-UP[1].hp[S.up[1]-1]}
  fx(S,'buy',item==='wall'||item==='trap'?GP[slot][0]:CX,item==='wall'||item==='trap'?GP[slot][1]:CY,who,['wall','trap','fix','up'].indexOf(item));
  return true;
}

/* ---- damage ---- */
function kill(S,e,by){
  e.hp=0;e.dead=1;S.st.kills++;if(by>=0)S.st.k[by]++;
  fx(S,'die',e.x,e.y,TYPES.indexOf(e.ty));
  let v=FOE[e.ty].au+(e.loot||0);
  if(e.ty==='bomber')boom(S,e.x,e.y,1.5,18,by,1);
  if(v)drop(S,e.x,e.y,v);
  if(e.ty==='ram'||e.ty==='king'){for(const o of S.E)if(!o.dead&&(o.ty==='egg'))o.dead=1}
}
function drop(S,x,y,v){x=clamp(x,.6,W-.6);y=clamp(y,.6,H-.6);
  const near=S.G.find(g=>dist(g.x,g.y,x,y)<.7&&g.v<14);if(near){near.v+=v;near.t=9}else S.G.push({id:S.id++,x,y,v,t:9})}
function hit(S,e,d,by,kind){
  if(e.dead)return 0;const big=e.ty==='ram'||e.ty==='king';
  if(e.ty==='shell'&&!(e.ck>0))d*=.12;                             // shut shell: only a bash opens it
  if(big&&!(e.ck>0))d*=.14;
  if(e.ty==='egg'&&kind==='shell')d*=.25;
  if(e.ck>0&&e.ty!=='shell'&&!big&&kind==='shell')d*=1.4;          // stunned and then shot: combo
  e.hp-=d;e.hf=.12;
  if(e.hp<=0){kill(S,e,by);return d}
  return d;
}
function boom(S,x,y,r,d,by,foe){                                     // a blast that hurts monsters
  let n=0;
  for(const e of S.E){if(e.dead)continue;const q=dist(e.x,e.y,x,y)-FOE[e.ty].r;
    if(q<r){const c=e.ck>0&&e.ty!=='egg';hit(S,e,d*(1-.4*clamp(q/r,0,1)),by,'shell');if(c&&!foe)fx(S,'combo',e.x,e.y);n++;
      if(!e.dead&&e.ty!=='brute'&&!FOE[e.ty].boss&&e.ty!=='ram'&&e.ty!=='king'&&e.ty!=='egg'&&!(e.ty==='shell'&&!(e.ck>0)))shove(S,e,(e.x-x),(e.y-y),.8)}}
  return n;
}
function hurtHero(S,i,d,src){
  const h=S.H[i];if(h.dn||h.inv>0||!h.on)return;
  for(const z of S.Z)if(z.k==='dome'&&dist(h.x,h.y,z.x,z.y)<z.r)d*=.4;
  h.hp-=d*HERO[i].take;h.hot=4;fx(S,'ow',h.x,h.y,i);
  if(h.hp<=0){h.hp=0;h.dn=1;h.rv=0;fx(S,'down',h.x,h.y,i)}
}
function hurtKeep(S,d,src){S.keep-=d;S.hurt[src]=(S.hurt[src]||0)+d;fx(S,'keep',CX,CY,Math.round(d));if(S.keep<0)S.keep=0}
const inYard=(x,y)=>Math.abs(x-CX)<HW&&Math.abs(y-CY)<HH;
function sideOf(x,y){const a=(x-CX)/HW,b=(y-CY)/HH;return Math.abs(a)>Math.abs(b)?(a>0?1:3):(b>0?2:0)}
function moveFoe(S,e,nx,ny){                                         // stone walls stop monsters, gates let them by
  nx=clamp(nx,-1.5,W+1.5);ny=clamp(ny,-1.5,H+1.5);
  const a=inYard(e.x,e.y),b=inYard(nx,ny);
  if(a!==b){
    const s=sideOf(a?nx:e.x,a?ny:e.y),lat=DIR[s][0]?Math.abs(ny-CY):Math.abs(nx-CX);
    if(lat>GATE||(S.wall[s]>0&&!a)){ // blocked: slide along the stone
      if(DIR[s][0])nx=e.x;else ny=e.y;
      if(inYard(nx,ny)!==a){nx=e.x;ny=e.y}
      e.x=nx;e.y=ny;return false}
  }
  e.x=nx;e.y=ny;return true;
}
function shove(S,e,dx,dy,k){const l=Math.hypot(dx,dy)||1;
  const s=e.ty==='brute'?.25:1;for(let i=0;i<4;i++)if(!moveFoe(S,e,e.x+dx/l*k*s/4,e.y+dy/l*k*s/4)){break}}

/* ---- a fighter presses a button ---- */
function act(S,i,b,ax,ay,ox,oy){
  const h=S.H[i];if(S.ph!=='fight'||h.dn||!h.on)return false;
  if(b?h.c1>0:h.c0>0)return false;
  const l=Math.hypot(ax,ay)||1,ux=ax/l,uy=ay/l;let x=h.x,y=h.y;
  if(isFinite(ox)&&dist(ox,oy,x,y)<4){x=ox;y=oy}
  if(i===0){
    const m=Math.min(l,10.5),u=UP[0];
    S.P.push({id:S.id++,k:b?'mega':'ball',x,y,sx:x,sy:y,tx:clamp(x+ux*m,0,W),ty:clamp(y+uy*m,0,H),t:0,T:.18+m/(b?13:16),by:0});
    fx(S,b?'fire2':'fire',x,y,Math.round(ux*50),Math.round(uy*50));
    if(b)h.c1=HERO[0].cd[1];else h.c0=u.cd[S.up[0]];
  }else if(i===1){
    if(!b){
      h.c0=HERO[1].cd[0];const L=S.up[1];fx(S,'bash',x,y,Math.round(ux*50),Math.round(uy*50));
      for(const e of S.E){if(e.dead||e.ty==='egg')continue;const q=dist(e.x,e.y,x,y)-FOE[e.ty].r;if(q>2.3)continue;
        if(((e.x-x)*ux+(e.y-y)*uy)/(dist(e.x,e.y,x,y)||1)<.2&&q>.3)continue;
        if(e.ty==='ram'||e.ty==='king'){stopBoss(S,e,i);hit(S,e,UP[1].dmg[L],1);continue}
        const was=e.ck>0;e.ck=e.ty==='shell'?4.5:2;e.sn=e.ty==='brute'?.4:.9;hit(S,e,UP[1].dmg[L],1);
        if(e.ty==='shell'&&!was)fx(S,'crack',e.x,e.y);
        if(!e.dead)shove(S,e,ux+(e.x-x)*.25,uy+(e.y-y)*.25,UP[1].kb[L]);
        if(!e.dead)for(let s=0;s<4;s++)if(S.trap[s]>0&&onTrap(e,s)){hit(S,e,22,1);S.trap[s]-=12;fx(S,'spike',e.x,e.y)}
      }
      for(const p of S.P)if(p.k==='goo'&&dist(p.x,p.y,x,y)<2.6)p.dead=1;
    }else{h.c1=HERO[1].cd[1];S.Z.push({id:S.id++,k:'dome',x,y,r:2.9,t:4.5});fx(S,'dome',x,y)}
  }else{
    if(!b){
      h.c0=HERO[2].cd[0];h.inv=Math.max(h.inv,.35);const D=4.2,d=UP[2].dash[S.up[2]];fx(S,'dash',x,y,Math.round(ux*50),Math.round(uy*50));
      for(const e of S.E){if(e.dead)continue;const t=clamp((e.x-x)*ux+(e.y-y)*uy,0,D);
        if(dist(e.x,e.y,x+ux*t,y+uy*t)<FOE[e.ty].r+.75)hit(S,e,d,2)}
    }else{h.c1=HERO[2].cd[1];S.Z.push({id:S.id++,k:'decoy',x,y,r:6,t:4.5});fx(S,'decoy',x,y)}
  }
  return true;
}
function stopBoss(S,e,i){
  if(e.m==='go'){e.m='dizzy';e.t=5;e.ck=5;e.sn=0;fx(S,'stop',e.x,e.y,i);hurtHero(S,i,40,'ram');return true}
  return false;
}
const trapAt=s=>[GP[s][0]+DIR[s][0]*1.7,GP[s][1]+DIR[s][1]*1.7];
const onTrap=(e,s)=>{const t=trapAt(s);return Math.abs(e.x-t[0])<(DIR[s][0]?1.1:1.7)&&Math.abs(e.y-t[1])<(DIR[s][0]?1.7:1.1)};

/* ---- one tick ---- */
function spawn(S,ty,side,x,y,o){
  const f=FOE[ty],m=ty==='egg'?1:hpMul(S.w,S.lv),d=DIR[side];
  const e={id:S.id++,ty,s:side,x:x??CX+d[0]*(HW+5.2)+(d[0]?0:(Math.random()-.5)*7),y:y??CY+d[1]*(HH+8.2)+(d[1]?0:(Math.random()-.5)*9),hp:f.hp*m,mx:f.hp*m,o:(Math.random()-.5)*1.7,c:0,sn:0,ck:0,m:'',t:ty==='ram'||ty==='king'?3:0,hf:0};
  Object.assign(e,o||{});S.E.push(e);return e;
}
function step(S,dt,I){
  for(let i=0;i<3;i++){                                              // take in what each phone last said
    const h=S.H[i],q=I&&I[i];if(!q)continue;
    if(!h.dn&&isFinite(q.x)&&isFinite(q.y)){h.x=clamp(q.x,.5,W-.5);h.y=clamp(q.y,.5,H-.5)}
    if(isFinite(q.fx)){h.fx=q.fx;h.fy=q.fy}
    if(q.a&&q.a[0]>h.n0){if(act(S,i,0,q.a[1],q.a[2],q.a[3],q.a[4])||h.c0>.35||h.dn||S.ph!=='fight')h.n0=q.a[0]}
    if(q.b&&q.b[0]>h.n1){if(act(S,i,1,q.b[1],q.b[2],q.b[3],q.b[4])||h.c1>.35||h.dn||S.ph!=='fight')h.n1=q.b[0]}
    if(q.buy)for(const b of q.buy)if(b[0]>h.nb){h.nb=b[0];buy(S,i,b[1],b[2])}
    h.rdy=S.ph==='build'&&q.rdy===S.w+1?1:0;
  }
  if(S.ph==='over'||S.ph==='win')return;
  for(let i=0;i<3;i++){const h=S.H[i];h.c0=Math.max(0,h.c0-dt);h.c1=Math.max(0,h.c1-dt);h.inv=Math.max(0,h.inv-dt);h.hot=Math.max(0,h.hot-dt);
    if(!h.dn&&h.hot<=0)h.hp=Math.min(maxhp(S,i),h.hp+(S.ph==='build'?30:2)*dt)}
  gold(S,dt);
  if(S.ph==='build'){
    for(const h of S.H)if(h.dn){h.dn=0;h.hp=20}
    S.t-=dt;if(S.H.every(h=>h.rdy||!h.on))S.t=Math.min(S.t,1);
    if(S.t<=0){S.w++;S.ph='fight';S.t=0;S.Q=[];
      for(const g of wave(S.w,S.gid%1e6,S.lv))for(let n=0;n<g.n;n++)S.Q.push([g.at+n*g.gap,g.ty,g.side]);
      S.Q.sort((a,b)=>a[0]-b[0]);fx(S,'wave',CX,CY,S.w)}
    return;
  }
  S.t+=dt;
  while(S.Q.length&&S.Q[0][0]<=S.t&&S.E.length<48){const q=S.Q.shift();spawn(S,q[1],q[2])}
  revive(S,dt);foes(S,dt);shots(S,dt);
  // Runner's blades work by themselves on anything close
  const r=S.H[2];r.sl=(r.sl||0)-dt;
  if(!r.dn&&r.on&&r.sl<=0){let n=0;for(const e of S.E){if(e.dead)continue;if(dist(e.x,e.y,r.x,r.y)<FOE[e.ty].r+1.25){hit(S,e,UP[2].dmg[S.up[2]],2);n++}}
    if(n){r.sl=.3;fx(S,'slash',r.x,r.y)}else r.sl=.05}
  for(const z of S.Z)z.t-=dt;S.Z=S.Z.filter(z=>z.t>0);
  S.E=S.E.filter(e=>!e.dead);
  const all=S.H.filter(h=>h.on);
  if(S.keep<=0||(all.length&&all.every(h=>h.dn))){S.why=S.keep<=0?'keep':'down';S.ph='over';S.t=0;fx(S,'lose',CX,CY);return}
  if(!S.Q.length&&!S.E.length){
    if(S.w>=LAST){S.ph='win';S.t=0;fx(S,'win',CX,CY);return}
    S.ph='build';S.t=BUILD;S.Z=[];S.P=[];for(const g of S.G)g.t=Math.max(g.t,9);fx(S,'clear',CX,CY,S.w);
  }
}
function gold(S,dt){
  const r=S.H[2],m=UP[2].mag[S.up[2]];
  for(const g of S.G){g.t-=dt;
    if(!r.dn&&r.on&&dist(g.x,g.y,r.x,r.y)<m){S.gold+=g.v;S.st.gold+=g.v;g.t=-9;fx(S,'gold',g.x,g.y,g.v)}
    else if(g.t<=0)S.st.lost+=g.v}
  S.G=S.G.filter(g=>g.t>0);
}
function revive(S,dt){
  for(let i=0;i<3;i++){const h=S.H[i];if(!h.dn)continue;let v=0;
    for(let j=0;j<3;j++){const o=S.H[j];if(j===i||o.dn||!o.on||dist(o.x,o.y,h.x,h.y)>1.6)continue;const s=j===2?1/1.1:1/3.6;if(s>v){v=s;h.by=j}}
    h.rv=v?h.rv+v*dt:Math.max(0,h.rv-dt*.3);
    if(h.rv>=1){h.dn=0;h.rv=0;h.hp=maxhp(S,i)*.55;h.inv=1.5;h.hot=0;S.st.rev[h.by]++;fx(S,'up',h.x,h.y,i)}}
}
function toward(S,e,x,y,v,dt){const d=dist(e.x,e.y,x,y);if(d<.02)return;const k=Math.min(d,v*dt);moveFoe(S,e,e.x+(x-e.x)/d*k,e.y+(y-e.y)/d*k)}
function foes(S,dt){
  const E=S.E;
  for(const e of E){
    if(e.dead)continue;const f=FOE[e.ty];e.c-=dt;e.hf=Math.max(0,(e.hf||0)-dt);e.ck=Math.max(0,e.ck-dt);
    if(e.ty==='egg'){e.t+=dt;if(e.t>6.5){e.dead=1;fx(S,'hatch',e.x,e.y);const s=sideOf(e.x,e.y);spawn(S,'grunt',s,e.x,e.y);spawn(S,'bomber',s,e.x+.3,e.y)}continue}
    if(e.ty==='ram'||e.ty==='king'){boss(S,e,dt);continue}
    if(e.sn>0){e.sn-=dt;continue}
    let v=f.v,on=0;
    for(let s=0;s<4;s++)if(S.trap[s]>0&&onTrap(e,s)){v*=.5;on=1;const d=11*dt;S.trap[s]=Math.max(0,S.trap[s]-d*.8);e.hp-=(e.ty==='shell'&&!(e.ck>0))?d*.3:d;if(e.hp<=0){kill(S,e,-1);fx(S,'spike',e.x,e.y)}}
    if(e.dead)continue;
    for(const z of S.Z)if(z.k==='dome'&&dist(e.x,e.y,z.x,z.y)<z.r+.3)v*=.45;
    // who to go for
    let tg=null;
    const dec=S.Z.find(z=>z.k==='decoy'&&dist(e.x,e.y,z.x,z.y)<z.r);
    if(dec&&e.ty!=='brute'){if(dist(e.x,e.y,dec.x,dec.y)>.9)toward(S,e,dec.x,dec.y,v,dt);else if(e.ty==='bomber'){blow(S,e)}else if(e.c<=0){e.c=f.g||1;fx(S,'bonk',dec.x,dec.y)}continue}
    if(e.ty==='thief'){thief(S,e,v,dt);continue}
    if(e.ty==='bomber'){
      const s=wallAhead(S,e);
      if(s>=0){S.wall[s]-=f.d*1.6;blow(S,e);continue}
      if(dist(e.x,e.y,CX,CY)<KEEP+.7){hurtKeep(S,f.d,'bomber');blow(S,e);continue}
      let near=-1;for(let i=0;i<3;i++){const h=S.H[i];if(!h.dn&&h.on&&dist(h.x,h.y,e.x,e.y)<.85)near=i}
      if(near>=0){blow(S,e);continue}
      path(S,e,v,dt);continue;
    }
    if(e.ty==='spit'){
      let bi=-1,bd=6.2;for(let i=0;i<3;i++){const h=S.H[i];if(h.dn||!h.on)continue;const d=dist(h.x,h.y,e.x,e.y);if(d<bd){bd=d;bi=i}}
      const kd=dist(e.x,e.y,CX,CY);
      if(kd<7.4||bi>=0&&bd<4.5){if(e.c<=0){e.c=f.g;const t=kd<7.4&&(bi<0||e.id%2)?[CX,CY]:[S.H[Math.max(0,bi)].x,S.H[Math.max(0,bi)].y];goo(S,e,t[0],t[1],f.d)}}
      if(kd>=6.6)path(S,e,v,dt);continue;
    }
    const sh=S.H[1];
    if(!sh.dn&&sh.on&&dist(sh.x,sh.y,e.x,e.y)<(e.ty==='brute'?1.8:3.1))tg=1;
    else for(const i of[0,2]){const h=S.H[i];if(!h.dn&&h.on&&dist(h.x,h.y,e.x,e.y)<2.3){tg=i}}
    if(tg!==null){const h=S.H[tg],d=dist(h.x,h.y,e.x,e.y);
      if(d>f.r+.75)toward(S,e,h.x,h.y,v,dt);else if(e.c<=0){e.c=f.g;hurtHero(S,tg,f.d,e.ty);fx(S,'bite',e.x,e.y)}
      if(d<3.1)continue}
    const s=wallAhead(S,e);
    if(s>=0){if(e.c<=0){e.c=f.g;S.wall[s]-=f.d;fx(S,'chip',GP[s][0],GP[s][1],s);if(S.wall[s]<=0){S.wall[s]=0;fx(S,'break',GP[s][0],GP[s][1],s)}}continue}
    if(dist(e.x,e.y,CX,CY)<KEEP+f.r+.25){if(e.c<=0){e.c=f.g;hurtKeep(S,f.d,e.ty)}continue}
    path(S,e,v,dt);
  }
  for(let s=0;s<4;s++)if(S.wall[s]<0)S.wall[s]=0;
  for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){const a=E[i],b=E[j];if(a.dead||b.dead||a.ty==='egg'||b.ty==='egg')continue;
    const m=(FOE[a.ty].r+FOE[b.ty].r)*.85,dx=b.x-a.x,dy=b.y-a.y;if(Math.abs(dx)>m||Math.abs(dy)>m)continue;const d=Math.hypot(dx,dy)||.01;if(d<m){const k=(m-d)*.3/d;
      const ba=a.ty==='ram'||a.ty==='king',bb=b.ty==='ram'||b.ty==='king';if(!ba)moveFoe(S,a,a.x-dx*k,a.y-dy*k);if(!bb)moveFoe(S,b,b.x+dx*k,b.y+dy*k)}}
}
function wallAhead(S,e){const s=e.s;if(S.wall[s]<=0||inYard(e.x,e.y))return -1;const g=GP[s];return dist(e.x,e.y,g[0]+DIR[s][1]*clamp(e.o,-1,1),g[1]+DIR[s][0]*clamp(e.o,-1,1))<FOE[e.ty].r+.75?s:-1}
function path(S,e,v,dt){
  if(inYard(e.x,e.y))return toward(S,e,CX+e.o*.6,CY+e.o*.4,v,dt);
  const d=DIR[e.s],g=GP[e.s],l=clamp(e.o,-1.1,1.1),gx=g[0]+d[1]*l,gy=g[1]+d[0]*l;
  const out=d[0]?(e.x-g[0])*d[0]:(e.y-g[1])*d[1],lat=d[0]?Math.abs(e.y-gy):Math.abs(e.x-gx);
  if(out<-.1||(lat>1&&out<1.3))return toward(S,e,gx+d[0]*2.2,gy+d[1]*2.2,v,dt);
  if(lat>.5&&out>1.2)return toward(S,e,gx+d[0]*Math.max(1.2,out-2.2),gy+d[1]*Math.max(1.2,out-2.2),v,dt);
  toward(S,e,gx-d[0]*.6,gy-d[1]*.6,v,dt);
}
function blow(S,e){if(e.dead)return;e.dead=1;fx(S,'boom',e.x,e.y,15);
  for(let i=0;i<3;i++)if(dist(S.H[i].x,S.H[i].y,e.x,e.y)<1.7)hurtHero(S,i,26,'bomber');}
function goo(S,e,x,y,d){const l=dist(e.x,e.y,x,y)||1;S.P.push({id:S.id++,k:'goo',x:e.x,y:e.y,vx:(x-e.x)/l*5.5,vy:(y-e.y)/l*5.5,t:0,T:3.2,d,s:e.ty});fx(S,'spit',e.x,e.y)}
function thief(S,e,v,dt){
  if(e.m==='run'){const d=DIR[e.s];if(inYard(e.x,e.y))toward(S,e,GP[e.s][0]+d[0]*.8,GP[e.s][1]+d[1]*.8,v*.9,dt);else{toward(S,e,e.x+d[0]*3,e.y+d[1]*3,v*.9,dt)}
    if(e.x<-.9||e.x>W+.9||e.y<-.9||e.y>H+.9){e.dead=1;S.st.lost+=e.loot||0;fx(S,'stole',clamp(e.x,1,W-1),clamp(e.y,1,H-1),e.loot)}return}
  const s=wallAhead(S,e);if(s>=0){if(e.c<=0){e.c=.8;S.wall[s]-=5}return}
  if(dist(e.x,e.y,CX,CY)<KEEP+.8){const t=Math.min(S.gold,14);S.gold-=t;e.loot=t;e.m='run';fx(S,'steal',e.x,e.y,t);return}
  path(S,e,v,dt);
}
function boss(S,e,dt){
  const f=FOE[e.ty],king=e.ty==='king';e.t-=dt;
  if(e.m===''){ // stalk to a lane outside a gate
    const d=DIR[e.s],x=clamp(CX+d[0]*8,1,W-1),y=clamp(CY+d[1]*11,1.2,H-1.2);
    toward2(e,x,y,f.v*1.7*dt);
    if(e.t<=0&&dist(e.x,e.y,x,y)<1){e.m='aim';e.t=king?1.5:1.9;fx(S,'aim',e.x,e.y,e.s)}
    return}
  if(e.m==='aim'){if(e.t<=0){e.m='go';e.t=4}return}
  if(e.m==='go'){
    const l=dist(e.x,e.y,CX,CY)||1,v=king?10:9;e.x+=(CX-e.x)/l*v*dt;e.y+=(CY-e.y)/l*v*dt;
    const sh=S.H[1];if(!sh.dn&&sh.on&&dist(sh.x,sh.y,e.x,e.y)<f.r+.9){stopBoss(S,e,1);return}
    for(const i of[0,2]){const h=S.H[i];if(!h.dn&&h.on&&dist(h.x,h.y,e.x,e.y)<f.r+.6)hurtHero(S,i,45,e.ty)}
    if(S.wall[e.s]>0&&dist(e.x,e.y,GP[e.s][0],GP[e.s][1])<1.4){const w=S.wall[e.s];S.wall[e.s]=0;fx(S,'break',GP[e.s][0],GP[e.s][1],e.s);e.soft=clamp(w/270,.15,.6)}
    if(dist(e.x,e.y,CX,CY)<KEEP+f.r){hurtKeep(S,f.d*(1-(e.soft||0)),e.ty);fx(S,'slam',e.x,e.y);e.soft=0;e.m='back';e.t=1.2}
    return}
  if(e.m==='dizzy'){if(e.t<=0){e.m='back';e.t=.8}return}
  if(e.m==='back'){ // retreat, pick a new side
    if(e.t<=0){e.s=(e.s+1+Math.floor(Math.random()*3))%4;e.m='';e.t=king?3.2:4.2;
      if(king)for(let i=0;i<3;i++){const a=Math.random()*6.28;spawn(S,'egg',0,clamp(CX+Math.cos(a)*7,1.2,W-1.2),clamp(CY+Math.sin(a)*9,1.5,H-1.5))}}
    else{const l=dist(e.x,e.y,CX,CY)||1;e.x+=(e.x-CX)/l*5*dt;e.y+=(e.y-CY)/l*5*dt}
  }
}
function toward2(e,x,y,k){ // bosses circle the fort rather than walk through it
  const d=dist(e.x,e.y,x,y);if(d<.05)return;
  const a=Math.atan2((e.y-CY)/11,(e.x-CX)/8),b=Math.atan2((y-CY)/11,(x-CX)/8);let q=b-a;while(q>Math.PI)q-=6.283;while(q<-Math.PI)q+=6.283;
  if(Math.abs(q)<.25){e.x+=(x-e.x)/d*Math.min(d,k);e.y+=(y-e.y)/d*Math.min(d,k);return}
  const n=a+Math.sign(q)*k/9,tx=CX+Math.cos(n)*8,ty=CY+Math.sin(n)*11,l=dist(e.x,e.y,tx,ty)||1,m=Math.min(l,k*1.2);e.x+=(tx-e.x)/l*m;e.y+=(ty-e.y)/l*m;
}
function shots(S,dt){
  for(const p of S.P){
    p.t+=dt;
    if(p.k==='goo'){p.x+=p.vx*dt;p.y+=p.vy*dt;
      for(const z of S.Z)if(z.k==='dome'&&Math.abs(dist(p.x,p.y,z.x,z.y)-z.r)<.35)p.dead=1;
      if(!p.dead)for(let i=0;i<3;i++){const h=S.H[i];if(!h.dn&&h.on&&dist(h.x,h.y,p.x,p.y)<(i===1?.95:.55)){hurtHero(S,i,p.d,p.s);p.dead=1;break}}
      if(!p.dead&&dist(p.x,p.y,CX,CY)<KEEP){hurtKeep(S,p.d,p.s);p.dead=1}
      if(p.t>p.T)p.dead=1;
    }else{const k=Math.min(1,p.t/p.T);p.x=p.sx+(p.tx-p.sx)*k;p.y=p.sy+(p.ty-p.sy)*k;
      if(k>=1){p.dead=1;const L=S.up[0],m=p.k==='mega';const n=boom(S,p.x,p.y,m?3.1:UP[0].rad[L],m?UP[0].dmg[L]*2.6:UP[0].dmg[L],0);fx(S,m?'mega':'blast',p.x,p.y,Math.round((m?3.1:UP[0].rad[L])*10),n)}}
  }
  S.P=S.P.filter(p=>!p.dead);
}

/* ---- where a quick tap of the button should go ---- */
const nextPos=(S,e,t)=>{ // rough guess of where a monster will be
  if(e.sn>0||e.ty==='egg'||e.m==='dizzy'||e.m==='aim')return[e.x,e.y];
  const v=FOE[e.ty].v*(e.ty==='thief'&&e.m==='run'?-1:1),s=e.s,out=!inYard(e.x,e.y);let x=out?GP[s][0]:CX,y=out?GP[s][1]:CY;
  if(out&&S.wall[s]>0&&dist(e.x,e.y,x,y)<1.6)return[e.x,e.y];
  if(!out&&dist(e.x,e.y,CX,CY)<KEEP+1)return[e.x,e.y];
  if(e.ty==='spit'&&dist(e.x,e.y,CX,CY)<6.7)return[e.x,e.y];
  const d=dist(e.x,e.y,x,y)||1;return[e.x+(x-e.x)/d*v*t,e.y+(y-e.y)/d*v*t]};
function aim(S,i,b,x,y,fx0,fy0){
  if(i===0){let best=null,bs=.01;const r=b?3.1:UP[0].rad[S.up[0]];const L=S.E.filter(e=>!e.dead&&dist(e.x,e.y,x,y)<11);
    const pos=L.map(e=>{const t=.2+dist(e.x,e.y,x,y)/16;return nextPos(S,e,t)});
    L.forEach((e,k)=>{const[px,py]=pos[k];if(dist(px,py,x,y)>10.5)return;let s=0;L.forEach((o,j)=>{const d=dist(px,py,pos[j][0],pos[j][1]);if(d<r+.2){let v=o.ty==='shell'&&!(o.ck>.3)?.12:(o.ty==='ram'||o.ty==='king')?(o.ck>.3?6:.15):o.ty==='brute'?1.6:o.ty==='egg'?.2:1;if(o.ck>.3)v*=1.4;s+=v*(1-.35*d/r)}});
      s*=1+.35/(1+dist(px,py,CX,CY)*.2);if(s>bs){bs=s;best=[px-x,py-y]}});
    return best||[fx0*6,fy0*6]}
  let best=null,bd=i===1?4.5:6;
  for(const e of S.E){if(e.dead)continue;if(i===1&&e.ty==='egg')continue;let d=dist(e.x,e.y,x,y);if(i===1&&e.ty==='shell'&&!(e.ck>0))d-=1.2;if(i===2&&(e.ty==='bomber'||e.ty==='thief'))d-=2;if(d<bd){bd=d;best=[e.x-x,e.y-y]}}
  return best&&(i===1||Math.hypot(best[0],best[1])<5)?best:[fx0,fy0];
}

/* ---- small, full copy of the state for sending ---- */
const q2=v=>Math.round(v*50)/50,ZK=['dome','decoy'],MK=['','aim','go','dizzy','back','run'],PK=['ball','mega','goo'],PHS=['build','fight','over','win'];
function pack(S){
  return [S.gid,S.lv,PHS.indexOf(S.ph),S.w,q2(S.t),S.gold,Math.round(S.keep),S.wall.map(Math.round),S.trap.map(Math.round),S.up,
    S.H.map(h=>[q2(h.x),q2(h.y),q2(h.fx),q2(h.fy),Math.round(h.hp),h.dn,q2(h.rv),q2(h.c0),q2(h.c1),q2(h.inv),h.n0,h.n1,h.nb,h.rdy,h.on]),
    S.E.map(e=>[e.id,TYPES.indexOf(e.ty),e.s,q2(e.x),q2(e.y),Math.ceil(e.hp),Math.round(e.mx),q2(e.o),q2(Math.max(0,e.c)),q2(Math.max(0,e.sn)),q2(e.ck),MK.indexOf(e.m),q2(e.t),e.loot||0]),
    S.P.map(p=>p.k==='goo'?[p.id,2,q2(p.x),q2(p.y),q2(p.vx),q2(p.vy),q2(p.t),p.d,TYPES.indexOf(p.s)]:[p.id,PK.indexOf(p.k),q2(p.sx),q2(p.sy),q2(p.tx),q2(p.ty),q2(p.t),q2(p.T)]),
    S.G.map(g=>[g.id,q2(g.x),q2(g.y),g.v,q2(g.t)]),S.Z.map(z=>[z.id,ZK.indexOf(z.k),q2(z.x),q2(z.y),z.r,q2(z.t)]),
    S.fx.slice(-14),S.fn,S.id,S.hurt,S.st,S.why,S.ws,S.Q.length];
}
function unpack(a){
  const S={gid:a[0],lv:a[1],ph:PHS[a[2]],w:a[3],t:a[4],gold:a[5],keep:a[6],km:KM,wall:a[7],trap:a[8],up:a[9],
    H:a[10].map(h=>({x:h[0],y:h[1],fx:h[2],fy:h[3],hp:h[4],dn:h[5],rv:h[6],c0:h[7],c1:h[8],inv:h[9],n0:h[10],n1:h[11],nb:h[12],rdy:h[13],on:h[14],hot:0})),
    E:a[11].map(e=>({id:e[0],ty:TYPES[e[1]],s:e[2],x:e[3],y:e[4],hp:e[5],mx:e[6],o:e[7],c:e[8],sn:e[9],ck:e[10],m:MK[e[11]],t:e[12],loot:e[13]})),
    P:a[12].map(p=>p[1]===2?{id:p[0],k:'goo',x:p[2],y:p[3],vx:p[4],vy:p[5],t:p[6],T:3.2,d:p[7],s:TYPES[p[8]]}:{id:p[0],k:PK[p[1]],sx:p[2],sy:p[3],x:p[2]+(p[4]-p[2])*Math.min(1,p[6]/p[7]),y:p[3]+(p[5]-p[3])*Math.min(1,p[6]/p[7]),tx:p[4],ty:p[5],t:p[6],T:p[7],by:0}),
    G:a[13].map(g=>({id:g[0],x:g[1],y:g[2],v:g[3],t:g[4]})),Z:a[14].map(z=>({id:z[0],k:ZK[z[1]],x:z[2],y:z[3],r:z[4],t:z[5]})),
    fx:a[15],fn:a[16],id:a[17],hurt:a[18]||{},st:a[19],why:a[20],ws:a[21],qn:a[22],Q:[]};
  return S;
}
function resume(S){ // a phone taking over rebuilds the list of monsters still to come
  if(S.ph==='fight'){const q=[];for(const g of wave(S.w,S.gid%1e6,S.lv))for(let n=0;n<g.n;n++)q.push([g.at+n*g.gap,g.ty,g.side]);q.sort((a,b)=>a[0]-b[0]);S.Q=S.qn?q.slice(-S.qn):[]}
  return S;
}
/* moving my own fighter; the same code on every phone and for computer players */
function walk(S,i,x,y,dx,dy,dt,boost){const v=HERO[i].v*(boost||1);x=clamp(x+dx*v*dt,.6,W-.6);y=clamp(y+dy*v*dt,1.3,H-.7);const d=dist(x,y,CX,CY),m=KEEP+.45;
  if(d<m){const ux=(x-CX)/(d||1),uy=(y-CY)/(d||1),g=(ux*dy-uy*dx)>=0?1:-1,n=(dx*ux+dy*uy)<-.3?g*v*dt*.75:0;x=CX+ux*m-uy*n;y=CY+uy*m+ux*n}return[x,y]}

root.Sim={W,H,CX,CY,HW,HH,GATE,KEEP,LAST,SIDES,DIR,GP,ROLES,HERO,FOE,TYPES,COST,UP,BUILD,KM,hpMul,wave,make,step,price,buy,aim,walk,pack,unpack,resume,maxhp,inYard,trapAt,dist,clamp,rng,nextPos};
if(typeof module!=='undefined')module.exports=root.Sim;
})(typeof window!=='undefined'?window:globalThis);
