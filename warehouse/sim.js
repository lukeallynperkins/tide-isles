/* Spooky Dark Warehouse: the rules. No drawing, no network.
   One device runs step() for all the kids; the other devices only see the result.
   A game has three places. A place with nobody in it has on=0 and dn=1, so nothing chases it or waits for it.
   Everything that matters lives in plain data (S), so another device can take over at any moment. */
(function(root){
'use strict';
/* The warehouse. # wall, D monster door, S shelf, C crate, B box to hide in */
const MAP=[
'####DD########DD####',
'#..................#',
'#B................B#',
'#..SSSS......SSSS..#',
'#..SSSS......SSSS..#',
'#........CC........#',
'#........CC........#',
'#..C............C..#',
'#.....SS....SS.....#',
'#.....SS....SS.....#',
'#B....SS....SS....B#',
'#.....SS.BB.SS.....#',
'#.....SS....SS.....#',
'#..................#',
'D..CC..........CC..D',
'D..CC...SSSS...CC..D',
'#.......SSSS.......#',
'#..................#',
'#..SS..........SS..#',
'#..SS....CC....SS..#',
'#..SS..........SS..#',
'#........B.........#',
'#B................B#',
'##########DD########'];
const W=MAP[0].length,H=MAP.length;
const at=(x,y)=>x<0||y<0||x>=W||y>=H?'#':MAP[y][x];
const solid=(x,y)=>at(x,y)!=='.';
const BOX=[],FLOOR=[];
for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(at(x,y)==='B')BOX.push({x:x+.5,y:y+.5});if(at(x,y)==='.')FLOOR.push([x+.5,y+.5])}
const DOOR=[[5,1.5],[15,1.5],[1.5,15],[18.5,15],[11,22.5]];
const START=[[8.6,13.5],[11.4,13.5],[10,13.2]];

/* ---- knobs. Change these to make it easier or harder ---- */
const K={hearts:3,maxHearts:5,coinsPerHeart:10,kid:4.1,level:25,levelLast:15,levels:6,hide:7,boxRest:9,
  reach:1.75,hitGap:.5,rescue:1.6,back:4,coins:9,coinGap:2.6,dizzy:.9,mad:3.4};
/* the monster from the drawing, big and little: hits it takes, speed, arm reach, coins it drops */
const MON=[{hp:8,v:2.7,r:1.3,au:3},{hp:4,v:3.2,r:1.05,au:1}];
const kids=S=>S.H.filter(h=>h.on).length;
const count=S=>Math.min(S.mode==='last'?11:9,S.l+(S.nt-1)+(kids(S)>2&&S.l>1?1:0)); // a third kid brings one more monster from the second wave on
const coins=S=>K.coins+(kids(S)>2?3:0);
const speed=S=>Math.min(S.mode==='last'?1.65:1.42,1+.05*(S.l-1)+.06*(S.nt-1));

const clamp=(v,a,b)=>v<a?a:v>b?b:v,dist=(a,b,c,d)=>Math.hypot(a-c,b-d);
function rnd(S){S.sd=(S.sd+0x6D2B79F5)|0;let s=S.sd,t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}

function make(seed,mode,night,on){ // on: who is playing, [1,1,0] for two kids; 2 is a computer friend
  on=on||[1,1,0];
  const S={gid:seed,sd:seed,mode:mode||'team',nt:night||1,t:-3.2,l:0,ph:'play',win:-1,et:0,id:1,H:[],E:[],C:[],B:BOX.map(()=>0),R:[],fx:[],fn:0,st:[0,0,0,0]};
  for(let i=0;i<3;i++)S.H.push({x:START[i][0],y:START[i][1],fx:i===1?-1:1,fy:0,hp:on[i]?K.hearts:0,on:on[i],dn:on[i]?0:1,rv:0,hid:-1,ht:0,inv:0,co:0,tc:0,n0:0,n1:0,c0:0});
  for(let i=coins(S);i>0;i--)coin(S);
  return S;
}
function fx(S,k,x,y,a,b){S.fx.push([++S.fn,k,r2(x),r2(y),a||0,b||0]);if(S.fx.length>18)S.fx.shift()}
const r2=v=>Math.round(v*100)/100;
function coin(S,x,y){
  if(x===undefined){for(let n=0;n<20;n++){const f=FLOOR[Math.floor(rnd(S)*FLOOR.length)];if(S.H.every(h=>dist(h.x,h.y,f[0],f[1])>2.5)&&S.C.every(c=>dist(c.x,c.y,f[0],f[1])>1.8)){x=f[0];y=f[1];break}}if(x===undefined)return}
  S.C.push({id:S.id++,x:r2(x),y:r2(y)});
}

/* ---- walking around things ---- */
function walk(x,y,dx,dy,r){ // slide along walls, one axis at a time; round corners so nobody snags
  const hit=(X,Y)=>{for(let j=Math.floor(Y-r);j<=Math.floor(Y+r);j++)for(let i=Math.floor(X-r);i<=Math.floor(X+r);i++)if(solid(i,j)){const px=clamp(X,i,i+1),py=clamp(Y,j,j+1);if(dist(X,Y,px,py)<r-1e-6)return true}return false};
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.12));dx/=n;dy/=n;
  for(let k=0;k<n;k++){
    if(!hit(x+dx,y+dy)){x+=dx;y+=dy;continue}
    const m=Math.hypot(dx,dy);let ok=false;
    for(const a of[.35,-.35,.7,-.7,1.05,-1.05]){const c=Math.cos(a),q=Math.sin(a),u=(dx*c-dy*q)*c,v=(dx*q+dy*c)*c;if(!hit(x+u,y+v)){x+=u;y+=v;ok=true;break}}
    if(ok||!m)continue;
    if(!hit(x+dx,y))x+=dx;else if(!hit(x,y+dy))y+=dy;else break;
  }
  return[x,y];
}
const blocks=(x,y)=>{const c=at(x,y);return c==='#'||c==='S'||c==='C'||c==='D'};
function sees(x,y,a,b){const d=dist(x,y,a,b),n=Math.ceil(d/.25);for(let i=1;i<n;i++)if(blocks(Math.floor(x+(a-x)*i/n),Math.floor(y+(b-y)*i/n)))return false;return true}
function open(x,y,a,b,r){const d=dist(x,y,a,b)||1,n=Math.ceil(d/.25),ox=-(b-y)/d*r,oy=(a-x)/d*r;for(const s of[-1,0,1])for(let i=0;i<=n;i++)if(solid(Math.floor(x+(a-x)*i/n+ox*s),Math.floor(y+(b-y)*i/n+oy*s)))return false;return true}
const FIELD={};
function field(tx,ty){
  const k=tx+ty*W;if(FIELD[k])return FIELD[k];const f=new Int16Array(W*H).fill(999),q=[k];f[k]=0;
  for(let i=0;i<q.length;i++){const c=q[i],x=c%W,y=(c-x)/W;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=x+a+(y+b)*W;if(!solid(x+a,y+b)&&f[n]===999){f[n]=f[c]+1;q.push(n)}}}
  return FIELD[k]=f;
}
const steps=(x,y,a,b)=>field(Math.floor(a),Math.floor(b))[Math.floor(x)+Math.floor(y)*W];
function toward(x,y,a,b,r){ // which way to walk to get from here to there
  let d=dist(x,y,a,b);if(d<.05)return[0,0];if(open(x,y,a,b,r||.36))return[(a-x)/d,(b-y)/d];
  const f=field(Math.floor(a),Math.floor(b)),X=Math.floor(x),Y=Math.floor(y);let best=f[X+Y*W],bx=X,by=Y;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){if(!i&&!j||solid(X+i,Y+j))continue;if(i&&j&&(solid(X+i,Y)||solid(X,Y+j)))continue;const v=f[X+i+(Y+j)*W]+(i&&j?.4:0);if(v<best){best=v;bx=X+i;by=Y+j}}
  const u=bx+.5-x,v=by+.5-y,l=Math.hypot(u,v)||1;return[u/l,v/l];
}
function boxNear(S,x,y,far){let b=-1,d=far||1.35;BOX.forEach((q,i)=>{const e=dist(x,y,q.x,q.y);if(S.B[i]<=0&&e<d&&!S.H.some(h=>h.hid===i)){d=e;b=i}});return b}
function aim(S,x,y,fx,fy){let g=null,d=2.7;for(const e of S.E){if(e.m==='in')continue;const q=dist(x,y,e.x,e.y);if(q<d){d=q;g=e}}if(g&&d>.01)return[(g.x-x)/d,(g.y-y)/d];const l=Math.hypot(fx,fy)||1;return[fx/l,fy/l]}

/* ---- one moment of the game ---- */
function step(S,dt,I){
  if(S.ph!=='play'){S.et+=dt;return}
  S.t+=dt;
  const last=S.mode==='last';
  const l=S.t<0?0:1+Math.floor(S.t/(last?K.levelLast:K.level));
  if(!last&&S.t>=K.level*K.levels){S.ph='win';S.win=9;S.et=0;fx(S,'dawn',W/2,H/2);S.H.forEach(h=>{h.hid=-1});return}
  if(l>S.l){S.l=l;fx(S,'level',W/2,H/2,l)}
  for(let i=0;i<S.B.length;i++)if(S.B[i]>0)S.B[i]=Math.max(0,S.B[i]-dt);
  S.H.forEach((h,i)=>kid(S,h,i,I[i],dt));
  if(S.ph!=='play')return;
  // more bad guys come
  const live=S.E.length+S.R.length;if(S.l>0)for(let n=live;n<count(S);n++)S.R.push(S.E.length||S.R.length?1+rnd(S)*1.5:.1);
  for(let i=S.R.length-1;i>=0;i--)if((S.R[i]-=dt)<=0){S.R.splice(i,1);spawn(S)}
  for(const e of S.E.slice()){mon(S,e,dt);if(S.ph!=='play')return}
  S.ct=(S.ct||0)-dt;if(S.C.length<coins(S)&&S.ct<=0){S.ct=K.coinGap;coin(S)}
}
function spawn(S){
  let b=null,q=-1;for(const d of DOOR){let m=99;for(const h of S.H)if(!h.dn)m=Math.min(m,dist(h.x,h.y,d[0],d[1]));m=Math.min(m,11)+rnd(S)*3;if(m>q){q=m;b=d}}
  const bigs=S.E.filter(e=>e.k===0).length,k=S.E.length&&bigs*1.6>S.E.length-bigs?1:0;
  S.E.push({id:S.id++,k,x:b[0],y:b[1],fx:b[0]<W/2?1:-1,hp:MON[k].hp,m:'in',t:1.1,tg:-1,lx:b[0],ly:b[1],bx:-1,ns:0,kx:0,ky:0,lost:0});
  fx(S,'door',b[0],b[1],k);
}
function out(S,h,rest){if(h.hid<0)return;S.B[h.hid]=rest;h.hid=-1;h.ht=0}
function kid(S,h,i,q,dt){
  if(!h.on){h.dn=1;h.hid=-1;return}
  h.inv=Math.max(0,h.inv-dt);h.c0=Math.max(0,h.c0-dt);
  if(h.dn){
    if(S.mode==='last'||!h.on)return;
    if(S.H.some(f=>!f.dn&&f.hid<0&&dist(f.x,f.y,h.x,h.y)<1.45)){h.rv+=dt/K.rescue;if(h.rv>=1){h.dn=0;h.rv=0;h.hp=2;h.inv=2.5;S.st[2]++;fx(S,'free',h.x,h.y,i)}}else h.rv=Math.max(0,h.rv-dt*.4);
    return;
  }
  if(q&&q.x!==undefined){
    if(h.hid<0){h.x=clamp(q.x,.3,W-.3);h.y=clamp(q.y,.3,H-.3)}
    if(q.fx||q.fy){h.fx=q.fx;h.fy=q.fy}
    if(q.h&&q.h[0]>h.n1){h.n1=q.h[0];const b=q.h[1];
      if(b>=0&&h.hid<0&&S.B[b]<=0&&BOX[b]&&dist(h.x,h.y,BOX[b].x,BOX[b].y)<1.9&&!S.H.some(o=>o.hid===b)){
        h.hid=b;h.ht=K.hide;fx(S,'hide',BOX[b].x,BOX[b].y,i);
        for(const e of S.E)if(e.tg===i&&(e.m==='chase'||e.m==='wind')){if(dist(e.x,e.y,h.x,h.y)<2.3){e.m='pull';e.t=0;e.bx=b;fx(S,'saw',e.x,e.y,e.id)}else{e.m='look';e.t=2.2;e.lx=h.x;e.ly=h.y;e.tg=-1}}
      }else if(b<0&&h.hid>=0){fx(S,'peek',BOX[h.hid].x,BOX[h.hid].y,i);out(S,h,2.5)}}
    if(q.a&&q.a[0]>h.n0){h.n0=q.a[0];if(h.hid<0&&h.c0<=.12){h.c0=K.hitGap;swing(S,h,i,q.a[1],q.a[2])}}
  }
  if(h.hid>=0){h.ht-=dt;if(h.ht<=0){const b=BOX[h.hid];fx(S,'achoo',b.x,b.y,i);out(S,h,K.boxRest);for(const e of S.E)if(e.m==='roam'&&dist(e.x,e.y,b.x,b.y)<6){e.m='look';e.t=2.5;e.lx=h.x;e.ly=h.y}}return}
  for(let n=S.C.length-1;n>=0;n--){const c=S.C[n];if(dist(c.x,c.y,h.x,h.y)<.85){S.C.splice(n,1);h.co++;h.tc++;S.st[1]++;fx(S,'coin',c.x,c.y,i);if(h.co>=K.coinsPerHeart&&h.hp<K.maxHearts){h.co-=K.coinsPerHeart;h.hp++;fx(S,'heart',h.x,h.y,i)}else if(h.co>K.coinsPerHeart)h.co=K.coinsPerHeart}}
  if(h.co>=K.coinsPerHeart&&h.hp<K.maxHearts){h.co-=K.coinsPerHeart;h.hp++;fx(S,'heart',h.x,h.y,i)}
}
function swing(S,h,i,ax,ay){
  fx(S,'swing',h.x,h.y,Math.round(ax*50),Math.round(ay*50));S.fx[S.fx.length-1].push(i);
  for(const e of S.E.slice()){if(e.m==='in')continue;const dx=e.x-h.x,dy=e.y-h.y,d=Math.hypot(dx,dy);if(d>K.reach||d>.6&&(dx*ax+dy*ay)/d<.2)continue;
    e.hp--;const l=d||1;const p=(e.k?7:5.2)*(e.ns>0?.35:1);e.kx=dx/l*p;e.ky=dy/l*p;
    if(e.hp<=0){S.E.splice(S.E.indexOf(e),1);S.st[0]++;fx(S,'poof',e.x,e.y,e.k,i);for(let n=0;n<MON[e.k].au;n++){const[x,y]=walk(e.x,e.y,(rnd(S)-.5)*2.4,(rnd(S)-.5)*2.4,.3);coin(S,x,y)}S.R.push(K.back-Math.min(3,S.nt-1))}
    else{fx(S,'hit',e.x,e.y,e.id,i);if(e.ns<=0){e.m='dizzy';e.t=K.dizzy;e.ns=K.mad;e.tg=i}}
  }
}
function caught(S,h,i,e){
  h.hp--;h.inv=2.5;S.st[3]++;
  if(h.hid>=0)out(S,h,K.boxRest);
  if(h.hp>0){fx(S,'ow',h.x,h.y,i);return}
  h.hp=0;h.dn=1;h.rv=0;fx(S,'got',h.x,h.y,i);
  const up=S.H.filter(q=>!q.dn);
  if(S.mode==='last'){if(up.length<2){S.ph='over';S.win=up.length?S.H.indexOf(up[0]):i;S.et=0}}
  else if(S.H.every(q=>q.dn)){S.ph='over';S.win=-1;S.et=0}
}
function mon(S,e,dt){
  const M=MON[e.k],v=M.v*speed(S);e.t-=dt;e.ns=Math.max(0,e.ns-dt);
  if(e.kx||e.ky){const k=Math.exp(-dt*7);[e.x,e.y]=walk(e.x,e.y,e.kx*dt,e.ky*dt,.36);e.kx*=k;e.ky*=k;if(Math.hypot(e.kx,e.ky)<.2)e.kx=e.ky=0}
  for(const o of S.E)if(o!==e){const d=dist(e.x,e.y,o.x,o.y);if(d<.95){const a=d>.01?(e.x-o.x)/d:.7,b=d>.01?(e.y-o.y)/d:.7;[e.x,e.y]=walk(e.x,e.y,a*dt*1.6,b*dt*1.6,.36)}}
  const go=(x,y,sp)=>{const[a,b]=toward(e.x,e.y,x,y);[e.x,e.y]=walk(e.x,e.y,a*sp*dt,b*sp*dt,.36);if(Math.abs(a)>.2)e.fx=a>0?1:-1};
  // whom can it see? the closest one wins
  const look=()=>{let g=-1,d=6.8;S.H.forEach((h,i)=>{if(h.dn||h.hid>=0||h.inv>1)return;let q=dist(e.x,e.y,h.x,h.y);if(i===e.tg)q-=1;if(q<d&&(q<1.8||sees(e.x,e.y,h.x,h.y))){d=q;g=i}});return g};
  switch(e.m){
  case'in':if(e.t<=0)e.m='roam';break;
  case'dizzy':if(e.t<=0)e.m='chase';break;
  case'gloat':if(e.t<=0){e.m='roam';e.t=0}break;
  case'roam':case'look':{
    const g=look();if(g>=0){e.m='chase';e.tg=g;e.lost=0;fx(S,'spot',e.x,e.y,e.id,g);break}
    if(e.m==='look'){if(dist(e.x,e.y,e.lx,e.ly)>.7&&e.t>0)go(e.lx,e.ly,v*.8);else if(e.t<=0){e.m='roam';e.t=0}break}
    if(e.t<=0||dist(e.x,e.y,e.lx,e.ly)<.6){const L=S.H.filter(h=>!h.dn);let f=FLOOR[Math.floor(rnd(S)*FLOOR.length)];if(L.length&&rnd(S)<.72){const h=L[Math.floor(rnd(S)*L.length)];for(let n=0;n<12;n++){const q=FLOOR[Math.floor(rnd(S)*FLOOR.length)];if(dist(q[0],q[1],h.x,h.y)<5.5){f=q;break}}}e.lx=f[0];e.ly=f[1];e.t=7}
    go(e.lx,e.ly,v*.62);break}
  case'chase':{
    const g=look();if(g>=0){e.tg=g;e.lost=0;e.lx=S.H[g].x;e.ly=S.H[g].y}else{e.lost+=dt;if(e.lost>1.3||e.tg<0||S.H[e.tg].hid>=0||S.H[e.tg].dn){e.m='look';e.t=2;e.tg=-1;break}e.lx=S.H[e.tg].x;e.ly=S.H[e.tg].y}
    if(g>=0&&dist(e.x,e.y,e.lx,e.ly)<M.r){e.m='wind';e.t=Math.max(.42,.62-.03*S.l);e.fx=e.lx>e.x?1:-1;break}
    go(e.lx,e.ly,v);break}
  case'wind':if(e.t<=0){const h=S.H[e.tg];e.m='chase';
      if(h&&!h.dn&&h.hid<0&&h.inv<=0&&dist(e.x,e.y,h.x,h.y)<M.r+.35){e.m='gloat';e.t=2;fx(S,'grab',h.x,h.y,e.id);caught(S,h,e.tg,e)}else{e.m='gloat';e.t=.45;fx(S,'miss',e.x,e.y,e.id)}}break;
  case'pull':{ // it saw you climb in
    const i=S.H.findIndex(h=>h.hid===e.bx);if(i<0){e.m='look';e.t=1;e.lx=e.x;e.ly=e.y;break}const h=S.H[i];
    if(dist(e.x,e.y,h.x,h.y)>.8&&e.t>-4){go(h.x,h.y,v);e.sh=0}else{e.sh=(e.sh||0)+dt;if(e.sh>.9){e.m='gloat';e.t=2;e.sh=0;fx(S,'grab',h.x,h.y,e.id);caught(S,h,i,e)}}break}
  }
}
/* someone new walks in while a together game is running */
function join(S,i){const h=S.H[i];Object.assign(h,{on:1,dn:0,hp:K.hearts,hid:-1,ht:0,rv:0,inv:3,co:0});fx(S,'free',h.x,h.y,i,1)}
/* ---- sending the whole picture to the other devices in few letters ---- */
const HK=['x','y','fx','fy','hp','on','dn','rv','hid','ht','inv','co','tc','n0','n1','c0'],EK=['id','k','x','y','fx','hp','t','tg','lx','ly','bx','ns','kx','ky','lost','sh'];
const MODES=['in','roam','look','chase','wind','gloat','dizzy','pull'];
function pack(S){return{g:S.gid,d:S.sd,o:S.mode,n:S.nt,t:r2(S.t),l:S.l,p:S.ph,w:S.win,e:r2(S.et),i:S.id,H:S.H.map(h=>HK.map(k=>r2(h[k]))),E:S.E.map(e=>[MODES.indexOf(e.m)].concat(EK.map(k=>r2(e[k]||0)))),C:S.C.map(c=>[c.id,Math.round(c.x*10),Math.round(c.y*10)]),B:S.B.map(b=>Math.round(b*10)),R:S.R.map(r2),f:S.fx.slice(-12),z:S.fn,s:S.st}}
function unpack(m){const S={gid:m.g,sd:m.d,mode:m.o==='last'?'last':'team',nt:+m.n||1,t:+m.t,l:+m.l,ph:m.p,win:m.w,et:+m.e,id:m.i,R:m.R||[],fx:m.f||[],fn:m.z,st:m.s||[0,0,0,0],B:(m.B||BOX.map(()=>0)).map(b=>b/10)};
  S.H=m.H.map(a=>{const h={};HK.forEach((k,i)=>h[k]=+a[i]||0);return h});S.E=(m.E||[]).map(a=>{const e={m:MODES[a[0]]||'roam'};EK.forEach((k,i)=>e[k]=+a[i+1]||0);return e});S.C=(m.C||[]).map(a=>({id:a[0],x:a[1]/10,y:a[2]/10}));return S}
root.Sim={join,kids,MAP,W,H,at,solid,BOX,FLOOR,DOOR,START,K,MON,make,step,walk,sees,open,toward,steps,boxNear,aim,pack,unpack,clamp,dist,r2,count,speed};
})(typeof window!=='undefined'?window:globalThis);
