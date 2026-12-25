/* Low Tide: one cooperative round for people in the same room.
   Ring the bell > cross the seabed > run home > family photo.
   Each phone runs its own copy. The only thing shared is a small "td" note on
   each player's normal presence record, so the database needs no new rules.
   Shared numbers only ever go up (g, gt, rt), so phones agree even when
   someone joins late or drops out. */
const Tide=(()=>{
const COLS=5, GATHER=9000, WAIT=14000, RUNL=112, WAVEV=3.15, RUNV=3.35, WAVE0=-6;
const LIMIT=n=>150000+n*20000;            // crossing time before the horn blows anyway
const RUNMS=Math.round((RUNL-WAVE0)/WAVEV*1000)+1500, PHOTOMS=16000, STALE=8000;
const POSES=['👋','❤️','😂','🎉','👍','🙌','💪','🤪'];
const DIRS={u:[0,1],d:[0,-1],l:[-1,0],r:[1,0]};
let R=null, me=null, done=new Set(), bot=null, album=null, lastLv=0, lastEnd=0, snd=null, muted=false;
let btns=[], ptr=null, shot=null, shown=0, tilePx=60, midY=400, cam=0, msg=null, dust=[];
const now=()=>Date.now(), el=()=>now()-R.t0;
const clampI=(v,a,b)=>Number.isInteger(v)?Math.max(a,Math.min(b,v)):null;

/* ---------- the course, identical on every phone from the round's number ---------- */
function build(seed,lv,n){
  const rows=5+Math.min(2,lv-1), segs=Math.max(3,Math.min(5,n)), paths=[], idx=[];
  let tot=0;
  for(let k=0;k<segs;k++){
    const p=[];let c=Math.floor(hash2(seed%1e6,k,201)*COLS);
    const base=k*(rows+1)+1;
    for(let r=0;r<rows;r++){
      p.push([c,base+r]);
      if(r<rows-1){
        const to=Math.max(0,Math.min(COLS-1,c+Math.floor(hash2(seed%1e6,k*31+r,202)*5)-2));
        while(c!==to){c+=Math.sign(to-c);p.push([c,base+r])}
      }
    }
    idx.push(tot);tot+=p.length;paths.push(p);
  }
  idx.push(tot);
  const at={};paths.forEach((p,k)=>p.forEach(([c,r],i)=>at[c+','+r]=idx[k]+i));
  const rocks=[];
  for(let y=9;y<RUNL-6;y+=3){
    const a=Math.floor(hash2(seed%1e6,y,211)*COLS);rocks.push([a,y]);
    if(hash2(seed%1e6,y,212)<0.55){const b=(a+1+Math.floor(hash2(seed%1e6,y,213)*(COLS-1)))%COLS;rocks.push([b,y])}
  }
  return {rows,segs,paths,idx,tot,at,rocks,limit:LIMIT(segs)};
}
const barRow=k=>k*(R.w.rows+1);
const segOf=g=>{let k=0;while(k<R.w.segs&&g>=R.w.idx[k+1])k++;return k};       // segments fully lit
const phase=()=>{const e=el();if(e<GATHER)return 'gather';if(!R.rt||e<R.rt)return 'cross';if(e<R.rt+RUNMS)return 'run';if(e<R.rt+RUNMS+PHOTOMS)return 'photo';return 'over'};

/* ---------- who is playing ---------- */
function others(){
  if(!room)return [];let l=[];try{l=room.peers()}catch(_){}
  const out=[];
  for(const p of l){
    if(p.isMe||(p.at&&now()-p.at>STALE))continue;
    const d=p.presence&&p.presence.td;if(!d||!R||d.s!==R.s)continue;
    out.push({id:p.peer,name:pname(p.presence),av:Math.abs(p.presence.a|0)%AVS.length,col:Math.abs(p.presence.c|0)%PCOLS.length,d,at:p.at||now()});
  }
  return out;
}
function crew(){                                              // me first, then friends, then the crab if I'm alone
  const o=others().map(p=>({id:p.id,name:p.name,av:p.av,col:p.col,
    c:clampI(p.d.c,0,COLS-1)??2,r:clampI(p.d.r,0,60)??0,ps:clampI(p.d.ps,-1,POSES.length-1)??-1,
    y:isFinite(p.d.y)?Math.max(-10,Math.min(RUNL,+p.d.y+(p.d.y<RUNL?(p.d.bb?WAVEV:RUNV)*Math.min(1.2,(now()-p.at)/1000):0))):0,bb:!!p.d.bb,ox:clampI(p.d.ox,0,4)??2,oy:clampI(p.d.oy,0,2)??1}));
  const m={id:'me',me:1,name:myName(),av:prof.av,col:prof.col,c:me.c,r:me.r,ps:me.ps,y:me.y,bb:me.bb,ox:me.ox,oy:me.oy};
  const l=[m].concat(o);
  if(!o.length&&bot)l.push(Object.assign({id:'bot',bot:1,name:'Pinch',col:1},bot));
  return l;
}
const hs=(s,id)=>{let h=s%1e6;for(const ch of id)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;return h};
function order(){
  const ids=others().map(p=>p.id).concat(room?[room.myId]:['me']);
  if(ids.length===1)return bot&&bot.on?['bot',ids[0]]:[ids[0]];
  return ids.sort((a,b)=>hs(R.s,a)-hs(R.s,b)||(a<b?-1:1));
}
const isMine=id=>id==='me'||(room&&id===room.myId);
function lookout(k){                                          // sticky: only changes if that person leaves
  const o=order();
  if(R.lk[k]&&o.includes(R.lk[k]))return R.lk[k];
  return R.lk[k]=o[k%o.length];
}

/* ---------- start, join, share ---------- */
function start(s,lv,n,t0,ring){
  R={s,lv,n,t0,g:0,gt:0,rt:0,lk:{},w:build(s,lv,n),bar0:0,cheer:-1,ring,last:'',pearls:0};
  me={c:2,r:0,fc:2,fr:0,ht:0,ps:-1,y:0,v:0,lx:2,bb:0,bt:0,st:0,boost:0,slow:0,out:0,hit:{},ox:2,oy:1,pop:0};
  bot=null;shot=null;shown=0;cam=0;dust=[];

  document.body.classList.add('tide');$('#lt').classList.remove('on');
  for(const q of ['#guide','#map','#crew','#altar'])$(q).classList.remove('on');$('#emo').classList.remove('on');
  joy=null;joyId=null;followId=null;sound('bell');setTimeout(()=>sound('horn'),900);
}
function ring(){
  if(R)return;
  const live=tidePeers();if(live)return adopt(live);
  let n=1;try{n=room?room.peers().filter(p=>p.isMe||(p.presence&&p.presence.lt)).length:1}catch(_){}
  start(now(),(now()-lastEnd<15*60000?lastLv:0)+1,Math.max(1,Math.min(8,n)),now(),1);
}
function good(d){return d&&typeof d==='object'&&Number.isSafeInteger(d.s)&&d.s>0&&!done.has(d.s)&&clampI(d.lv,1,9)===d.lv&&clampI(d.n,1,8)===d.n&&isFinite(d.el)&&d.el>=0&&d.el<20*60000}
function tidePeers(){
  if(!room)return null;let b=null,l=[];try{l=room.peers()}catch(_){}
  for(const p of l){const d=p.presence&&p.presence.td;if(p.isMe||!p.live||!good(d)||(p.at&&now()-p.at>STALE))continue;if(!b||d.s<b.d.s)b={d,at:p.at||now()}}
  return b;
}
function adopt(b){
  start(b.d.s,b.d.lv,b.d.n,b.at-b.d.el);
  merge();
  // latecomers land with the group, not at the start
  if(phase()==='cross'){const k=Math.max(0,R.gt-1);me.r=me.fr=barRow(k);cam=me.r}
  if(phase()==='run'){const ys=others().filter(p=>isFinite(p.d.y)).map(p=>+p.d.y);me.y=Math.max(waveAt(),ys.length?ys.reduce((a,x)=>a+x,0)/ys.length:waveAt()+5)}
}
function merge(){                                             // take the furthest-along numbers anyone has
  for(const p of others()){
    const d=p.d,g=clampI(d.g,0,R.w.tot),gt=clampI(d.gt,0,R.w.segs);
    if(g>R.g){R.g=g;sound('shell',g)}
    if(gt>R.gt)R.gt=gt;
    if(Number.isInteger(d.rt)&&d.rt>GATHER&&d.rt<=R.w.limit+GATHER+5000&&(!R.rt||d.rt<R.rt)&&(!R.rt||el()<R.rt))setRun(d.rt);
    if(d.lk&&typeof d.lk==='object')for(const k in d.lk){
      const id=d.lk[k];if(typeof id!=='string'||id.length>24||!(+k>=0&&+k<R.w.segs))continue;
      const o=order();if(!o.includes(id))continue;
      if(!R.lk[k]||!o.includes(R.lk[k])||id<R.lk[k])R.lk[k]=id;
    }
  }
}
function setRun(t){R.rt=t;R.pearls=segOf(R.g)}
function share(){                                             // goes on my presence record; "el" is stamped when sent
  if(!R||phase()==='over')return null;
  const p=phase(),lk={};const k=Math.min(R.w.segs-1,Math.max(0,R.gt-1));if(R.lk[k])lk['k'+k]=R.lk[k];
  const o={s:R.s,lv:R.lv,n:R.n,g:R.g,gt:R.gt,rt:R.rt,c:me.c,r:me.r,ps:me.ps};
  if(R.gt)o.lk=Object.fromEntries(Object.entries(lk).map(([a,b])=>[a.slice(1),b]));
  if(p==='run'){o.y=Math.round(me.y*2)/2;o.bb=me.bb?1:0;o.c=Math.round(me.lx)}
  if(p==='photo'){o.ox=me.ox;o.oy=me.oy}
  return o;
}
const elapsed=()=>R?el():0;
function leave(){if(!R)return;done.add(R.s);R=null;document.body.classList.remove('tide');$('#lt').classList.remove('on');lastKey=''}

/* ---------- moving ---------- */
function hop(d){
  if(!R)return;const p=phase(),t=now();
  if(p==='photo'){const [x,y]=DIRS[d];me.ox=Math.max(0,Math.min(4,me.ox+x));me.oy=Math.max(0,Math.min(2,me.oy+y));return}
  if(p==='run'){
    if(me.bb||t<me.st)return;
    if(d==='l')me.c=Math.max(0,me.c-1);if(d==='r')me.c=Math.min(COLS-1,me.c+1);if(d==='u')me.slow=t+700;return;
  }
  if(p!=='cross'&&p!=='gather')return;
  if(t<me.ht+150||t<me.out)return;
  step(me,d,true);
}
function step(w,d,mine){                                       // one square; used for me and for Pinch
  const [dx,dy]=DIRS[d],c=w.c+dx,r=w.r+dy,t=now(),W=R.w;
  if(c<0||c>=COLS||r<0||r>W.segs*(W.rows+1))return;
  const k=Math.floor(r/(W.rows+1)),bar=r%(W.rows+1)===0;
  if(!bar&&k>=R.gt){if(mine)say('Wait for the horn',1200);return}
  if(!bar&&k<R.w.segs&&R.g<W.idx[k+1]){                        // open water rule: the lookout stays put until the trail is lit
    const l=lookout(k);if(mine?isMine(l):l==='bot'){if(mine)say('You are the lookout! Tell them the way',1800);return}
  }
  w.fc=w.c;w.fr=w.r;w.ht=t;w.c=c;w.r=r;
  if(mine)lastKey='';
  if(bar){if(mine)sound('step');return}
  const i=W.at[c+','+r];
  if(i===undefined){                                           // soft sand: a geyser tosses you back to the sandbar
    w.out=t+1500;w.geo=[c,r,t];const back=k*(W.rows+1);
    setTimeout(()=>{if(R&&w.out){w.r=w.fr=back;w.ht=0;if(mine)lastKey=''}},1100);
    dust.push([c,r,t]);if(mine)sound('splash');return;
  }
  if(i>=R.g){R.g=i+1;sound('shell',i)}else if(mine)sound('step');
}

/* ---------- Pinch the crab: a pretend partner when only one person is playing ---------- */
function nextShell(w){                                        // which way from here to the next unlit shell
  const W=R.w,k=Math.min(W.segs-1,Math.floor(w.r/(W.rows+1)));
  if(R.g>=W.idx[k+1])return null;
  const p=W.paths[k];let i=Math.max(0,R.g-W.idx[k]);
  if(w.r%(W.rows+1)===0){i=0}else{const a=W.at[w.c+','+w.r];if(a!==undefined)i=a-W.idx[k]+1}
  const q=p[Math.min(i,p.length-1)];
  if(q[0]!==w.c)return q[0]<w.c?'l':'r';return q[1]>w.r?'u':'d';
}
function botTick(t,p){
  if(others().length){bot=null;return}
  if(!bot)bot={on:1,c:me.c===3?1:3,r:me.r%(R.w.rows+1)?barRow(Math.max(0,R.gt-1)):me.r,fc:me.c===3?1:3,fr:me.r,ht:0,ps:-1,y:me.y,bb:0,ox:3,oy:1,out:0,next:t+900,tell:null,order:null,av:0,hitT:0};
  const W=R.w;
  if(p==='cross'&&R.gt){
    const k=Math.min(W.segs-1,R.gt-1);
    if(t>bot.next&&t>bot.out){
      if(R.g>=W.idx[k+1]&&bot.r<barRow(k+1)){                  // trail is lit: follow it over
        let d='u';if(bot.r%(W.rows+1)===0&&bot.r===barRow(k)){const f=W.paths[k][0][0];d=f<bot.c?'l':f>bot.c?'r':'u'}
        else{const a=W.at[bot.c+','+bot.r];const q=a!==undefined&&a+1<W.idx[k+1]?W.paths[k][a+1-W.idx[k]]:null;if(q)d=q[0]<bot.c?'l':q[0]>bot.c?'r':'u'}
        step(bot,d,false);bot.next=t+260;
      }else if(isMine(lookout(k))&&bot.order){step(bot,bot.order,false);bot.order=null;bot.next=t+350}
    }
    bot.tell=lookout(k)==='bot'&&R.g<W.idx[k+1]&&t>me.ht+450&&t>me.out&&me.r>=barRow(k)?nextShell(me):null;
  }else bot.tell=null;
  if(p==='run'){
    if(!bot.run){bot.run=1;bot.y=me.y+1.5}
    const e=(el()-R.rt)/1000;
    if(e>9&&!bot.did&&!bot.bb){bot.stall=1;bot.did=1;bot.st=t+3600}
    const dt=bot.pt?Math.min(.1,(t-bot.pt)/1000):0;bot.pt=t;
    if(bot.bb){bot.y=waveAt()+.4;if(t>bot.bt+9000){bot.bb=0;bot.y+=4}}
    else{bot.y=Math.min(RUNL,bot.y+(t<bot.st?.3:RUNV)*dt);if(bot.y<waveAt()){bot.bb=1;bot.bt=t}}
    bot.c=1;
    if(bot.bb&&Math.abs(me.lx-bot.c)<1.2&&Math.abs(me.y-bot.y)<1.8&&!me.bb){bot.bb=0;bot.y=waveAt()+6;me.boost=t+1600;sound('pop');say('You saved Pinch!',2000)}
  }
  if(p==='photo'&&bot.ps<0){bot.ps=3;bot.ox=me.ox<3?3:1;bot.oy=1}
}

/* ---------- running home ---------- */
const waveAt=()=>WAVE0+WAVEV*(el()-R.rt)/1000;
function runTick(t,dt){
  me.lx+=Math.sign(me.c-me.lx)*Math.min(Math.abs(me.c-me.lx),dt*9);
  if(me.y>=RUNL){me.bb=0;return}
  const w=waveAt();
  if(me.bb){
    me.y=w+.4;
    if(t>me.bt+6000)freeMe(t,'The wave tossed you up!');
    return;
  }
  const v=t<me.st?.6:t<me.slow?1.2:t<me.boost?RUNV*1.7:RUNV;
  const y0=me.y;me.y=Math.min(RUNL,me.y+v*dt);
  if(t>me.st&&t>me.pop)for(const [c,y] of R.w.rocks)if(y0<y&&me.y>=y-.35&&!me.hit[y]&&Math.abs(me.lx-c)<.6){me.hit[y]=1;me.st=t+900;sound('bonk');say('Bonk!',800)}
  if(me.y<w&&t>me.pop){me.bb=1;me.bt=t;sound('bubble');say('Caught! Shout for a friend',2600);lastKey=''}
  if(me.y>=RUNL)sound('home');
  for(const p of crew())if(!p.me&&!p.bot&&p.bb&&Math.abs(p.c-me.lx)<1.3&&Math.abs(p.y-me.y)<2.4&&!(me.saved&&t<me.saved)){
    me.saved=t+2500;me.boost=t+1600;try{room.emit('pull',{to:p.id})}catch(_){}sound('pop');say('You pulled '+p.name+' out!',2000);
  }
}
function freeMe(t,m){me.bb=0;me.y=waveAt()+5;me.pop=t+1500;me.boost=t+1400;sound('pop');say(m,2000);lastKey=''}
function pulled(d,id,pr){if(R&&d&&room&&d.to===room.myId&&me.bb)freeMe(now(),pname(pr)+' pulled you out!')}
function say(t,ms){msg={t,until:now()+(ms||1800)}}

/* ---------- the clock tick ---------- */
let lt=0,heart=0;
function tick(t){
  const dt=lt?Math.min(.1,(t-lt)/1000):0;lt=t;
  if(!R){const b=tidePeers();if(b&&!$('#welcome').classList.contains('on')){adopt(b);say('A low tide is on. Jump in!',2600)}return}
  const b=tidePeers();if(b&&b.d.s<R.s&&phase()!=='over'){start(b.d.s,b.d.lv,b.d.n,b.at-b.d.el)}
  merge();const p=phase(),W=R.w;
  if(p!==R.last){R.last=p;lastKey='';ptr=null;
    if(p==='cross')sound('horn');
    if(p==='run'){me.y=0;me.c=Math.max(0,Math.min(4,me.c));me.lx=me.c;me.st=0;me.bb=0;sound('horn');say('RUN HOME!',2200)}
    if(p==='photo'){const i=crew().map(x=>x.id==='me'&&room?room.myId:x.id).sort().indexOf(room?room.myId:'me');me.ox=[2,1,3,0,4][i%5]??2;me.oy=i<5?1:0;me.bb=0;sound('home')}
    if(p==='over')return finish();
  }
  if(p==='gather'&&!me.set&&el()>2500){me.set=1;if(me.c===2&&me.r===0){const i=order().filter(x=>x!=='bot').findIndex(isMine);me.fc=2;me.ht=t;me.c=[2,1,3,0,4][Math.max(0,i)%5];lastKey=''}}
  botTick(t,p);
  if(p==='cross'){
    const lit=segOf(R.g);
    // a new stretch opens when everyone has reached the sandbar, or after a short wait
    if(R.gt<W.segs&&lit>=R.gt){
      if(!R.bar0||R.barK!==R.gt){R.bar0=t;R.barK=R.gt}
      const need=barRow(R.gt),late=crew().filter(q=>q.r<need);
      if(!late.length&&(R.gt===0||t>R.bar0+900)||t>R.bar0+WAIT){R.gt++;R.pearls=lit;lastKey='';sound(R.gt>1?'pearl':'home');lookout(R.gt-1);const l=lookout(R.gt-1);say(isMine(l)?'You are the lookout!':'New stretch!',2200)}
    }
    // nobody is left behind: a turtle carries stragglers to the group
    if(R.gt&&me.r<barRow(R.gt-1)&&t>me.out){me.r=me.fr=barRow(R.gt-1);me.ht=0;say('A turtle gave you a ride!',2000);lastKey=''}
    if(lit===W.segs&&!R.rt){
      if(!R.bar0||R.barK!==99){R.bar0=t;R.barK=99}
      const need=barRow(W.segs),late=crew().filter(q=>q.r<need);
      if(!late.length||t>R.bar0+WAIT){setRun(Math.round(el())+4500);lastKey='';sound('pearl');say('The big pearl!',4000)}
    }
    if(!R.rt&&el()>GATHER+W.limit-4500){setRun(GATHER+W.limit);say('The tide is turning!',4000);sound('horn')}
  }
  if(p==='run'){runTick(t,dt);if(t>heart){const gap=me.y-waveAt();heart=t+Math.max(260,Math.min(900,gap*110));sound('beat')}}
  if(p==='photo'){const left=R.rt+RUNMS+PHOTOMS-el();if(left<3200&&shot===null){const s=Math.ceil(left/1000);if(R.cd!==s){R.cd=s;sound('tick')}}
    if(left<700&&!shot){shot=takePhoto();sound('snap');shown=t}}
  if(ptr&&ptr.rep&&t>ptr.rep){hop(ptr.dir);ptr.rep=t+(p==='run'?260:330)}
  for(const [k,d] of [['arrowup','u'],['w','u'],['arrowdown','d'],['s','d'],['arrowleft','l'],['a','l'],['arrowright','r'],['d','r']])if(keys.has(k)){if(!(R.kt>t)){hop(d);R.kt=t+230}}
}
function finish(){
  if(!shot)shot=takePhoto();
  lastLv=R.lv;lastEnd=now();const pearls=R.pearls,lv=R.lv,all=R.w.segs;done.add(R.s);
  try{album=loadAlbum();album.unshift({t:now(),p:pearls,lv,src:shot.toDataURL('image/jpeg',.72)});album=album.slice(0,8);localStorage.setItem('tide-isles-photos',JSON.stringify(album))}catch(_){}
  R=null;lastKey='';document.body.classList.remove('tide');
  try{$('#ltp').src=shot.toDataURL('image/jpeg',.8)}catch(_){}
  $('#ltt').textContent=pearls>=all?'You did it together!':'Home safe!';
  $('#lts').textContent=(pearls?'⚪'.repeat(pearls)+' ':'')+(pearls>=all?'Every pearl came home.':pearls?'You brought home '+pearls+' of '+all+' pearls.':'The pearls are still out there.');
  $('#ltr').textContent='🔔 Ring again, deeper';$('#lt').classList.add('on');
}
function loadAlbum(){try{const a=JSON.parse(localStorage.getItem('tide-isles-photos')||'[]');return Array.isArray(a)?a.filter(x=>x&&typeof x.src==='string'&&x.src.startsWith('data:image/')):[]}catch(_){return []}}

/* ---------- sound, made on the spot so there is nothing to download ---------- */
function wake(){try{if(!snd)snd=new (window.AudioContext||window.webkitAudioContext)();if(snd.state==='suspended')snd.resume()}catch(_){}
  try{if(navigator.wakeLock&&!wake.l)navigator.wakeLock.request('screen').then(l=>{wake.l=l;l.addEventListener('release',()=>wake.l=null)}).catch(()=>{})}catch(_){}}
function tone(f,t,d,v,type,f2){const o=snd.createOscillator(),g=snd.createGain(),s=snd.currentTime+t;o.type=type||'sine';o.frequency.setValueAtTime(f,s);if(f2)o.frequency.exponentialRampToValueAtTime(f2,s+d);g.gain.setValueAtTime(0.0001,s);g.gain.exponentialRampToValueAtTime(v,s+.02);g.gain.exponentialRampToValueAtTime(0.0001,s+d);o.connect(g);g.connect(snd.destination);o.start(s);o.stop(s+d+.05)}
function hiss(d,v,f){const n=snd.sampleRate*d|0,b=snd.createBuffer(1,n,snd.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);const s=snd.createBufferSource(),q=snd.createBiquadFilter(),g=snd.createGain();q.type='lowpass';q.frequency.value=f;g.gain.value=v;s.buffer=b;s.connect(q);q.connect(g);g.connect(snd.destination);s.start()}
const SCALE=[0,2,4,7,9,12,14,16,19,21,24];
function sound(k,i){
  if(!snd||muted)return;
  try{
    if(k==='bell'){tone(660,0,1.8,.25);tone(1320,0,1.2,.1);tone(1985,0,.7,.05)}
    else if(k==='horn'){tone(110,0,1.4,.3,'sawtooth',98);tone(165,0,1.4,.14,'sawtooth',147)}
    else if(k==='shell')tone(392*Math.pow(2,SCALE[(i||0)%SCALE.length]/12),0,.5,.2,'triangle');
    else if(k==='step')tone(220,0,.08,.08,'triangle');
    else if(k==='splash')hiss(.6,.35,1400);
    else if(k==='pearl'){[523,659,784,1047].forEach((f,j)=>tone(f,j*.1,.6,.16,'triangle'))}
    else if(k==='home'){[392,523,659].forEach((f,j)=>tone(f,j*.09,.4,.14,'triangle'))}
    else if(k==='bonk')tone(160,0,.2,.3,'square',70);
    else if(k==='bubble')tone(300,0,.5,.2,'sine',900);
    else if(k==='pop')tone(700,0,.15,.25,'sine',1500);
    else if(k==='beat'){tone(62,0,.13,.5);tone(54,.14,.13,.35)}
    else if(k==='tick')tone(880,0,.1,.2,'square');
    else if(k==='snap')hiss(.12,.5,6000);
  }catch(_){}
}

/* ---------- drawing ---------- */
const INK='#12333b';
function font(px,w){ctx.font=(w||800)+' '+Math.round(px)+'px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'}
function face(g,e,x,y,s){g.font=Math.round(s)+'px system-ui,sans-serif';g.fillStyle='#000';g.textAlign='center';g.textBaseline='middle';g.fillText(e,x,y)}
function person(g,p,x,y,s,t,opt){                              // solid body in the player's color, their face on top
  opt=opt||{};const wob=Math.sin(t/160+x)*(opt.run?.09:.02)*s;
  if(!opt.float){g.fillStyle='rgba(40,25,10,.25)';g.beginPath();g.ellipse(x,y+s*.42,s*.36,s*.11,0,0,6.3);g.fill()}
  if(p.bot){face(g,'🦀',x,y+wob,s*1.05)}
  else{
    g.strokeStyle='#4a3527';g.lineWidth=s*.13;g.lineCap='round';g.beginPath();
    g.moveTo(x-s*.12,y+s*.22);g.lineTo(x-s*.12,y+s*.38+(opt.run?wob:0));g.moveTo(x+s*.12,y+s*.22);g.lineTo(x+s*.12,y+s*.38-(opt.run?wob:0));g.stroke();
    g.fillStyle=PCOLS[p.col];g.strokeStyle=INK;g.lineWidth=Math.max(1.5,s*.045);
    g.beginPath();g.moveTo(x-s*.27,y+s*.28);g.quadraticCurveTo(x-s*.3,y-s*.16,x,y-s*.16);g.quadraticCurveTo(x+s*.3,y-s*.16,x+s*.27,y+s*.28);g.quadraticCurveTo(x,y+s*.36,x-s*.27,y+s*.28);g.closePath();g.fill();g.stroke();
    face(g,AVS[p.av],x,y-s*.33+wob*.5,s*.62);
  }
  if(p.name&&!opt.noname){
    g.font='800 '+Math.round(s*.27)+'px system-ui,sans-serif';const w=g.measureText(p.name).width+s*.24,h=s*.36,Y=y+s*.66;
    g.fillStyle=p.me?'#fff':'rgba(8,30,38,.88)';box(g,x-w/2,Y-h/2,w,h,h/2);g.fill();g.fillStyle=p.me?INK:'#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(p.name,x,Y+s*.02);
  }
}
function box(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function shell(g,x,y,s,lit){
  if(lit){g.fillStyle='rgba(255,246,190,.55)';g.beginPath();g.arc(x,y,s*.5,0,6.3);g.fill()}
  g.fillStyle=lit?'#ffe066':'#ff7f66';g.strokeStyle=lit?'#a8741a':'#9c2f1d';g.lineWidth=Math.max(1.5,s*.05);
  g.beginPath();g.moveTo(x,y+s*.32);g.lineTo(x-s*.36,y+s*.02);g.quadraticCurveTo(x-s*.3,y-s*.36,x,y-s*.36);g.quadraticCurveTo(x+s*.3,y-s*.36,x+s*.36,y+s*.02);g.closePath();g.fill();g.stroke();
  g.beginPath();for(const a of [-.2,0,.2]){g.moveTo(x,y+s*.3);g.lineTo(x+a*s,y-s*.26)}g.stroke();
}
function arrow(g,x,y,s,d,col){
  g.save();g.translate(x,y);g.rotate({u:-Math.PI/2,d:Math.PI/2,l:Math.PI,r:0}[d]);g.strokeStyle=col;g.lineWidth=s*.24;g.lineCap='round';g.lineJoin='round';
  g.beginPath();g.moveTo(-s*.42,0);g.lineTo(s*.42,0);g.moveTo(s*.08,-s*.34);g.lineTo(s*.42,0);g.lineTo(s*.08,s*.34);g.stroke();g.restore();
}
function water(x0,x1,h,t,right){                              // a wall of held-back sea on each side
  const w=x1-x0,k=dpr;ctx.save();ctx.beginPath();
  const e=y=>Math.sin(y/(46*k)+t/900)*w*.16+Math.sin(y/(19*k)-t/700)*w*.06;
  if(!right){ctx.moveTo(x0,0);for(let y=0;y<=h;y+=8*k)ctx.lineTo(x1-w*.2+e(y),y);ctx.lineTo(x0,h)}
  else{ctx.moveTo(x1,0);for(let y=0;y<=h;y+=8*k)ctx.lineTo(x0+w*.2+e(y+70*k),y);ctx.lineTo(x1,h)}
  ctx.closePath();ctx.fillStyle='#11788a';ctx.fill();ctx.strokeStyle='#dff6f2';ctx.lineWidth=5*k;ctx.stroke();ctx.restore();
}
function sandBack(w,h,off,t){
  ctx.fillStyle='#edc37a';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='rgba(176,120,52,.28)';ctx.lineWidth=2*dpr;const st=30*dpr,o=((off%st)+st)%st;
  for(let y=-st+o;y<h+st;y+=st){ctx.beginPath();for(let x=0;x<=w;x+=22*dpr)ctx.lineTo(x,y+Math.sin(x/(34*dpr)+Math.round((y-off)/st)*1.7)*4*dpr);ctx.stroke()}
}
function chip(x,y,t,px,bg,fg,al){font(px);const w=ctx.measureText(t).width+px*1.2,h=px*1.9,X=al==='l'?x:al==='r'?x-w:x-w/2;ctx.fillStyle=bg;box(ctx,X,y,w,h,h/2);ctx.fill();ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,X+w/2,y+h/2+px*.05);return {x:X,y,w,h}}
function btn(id,b){btns.push(Object.assign({id},b))}
function banner(big,small,w,y,bg){
  const k=dpr;let px=Math.min(26*k,w/15);font(px);while(ctx.measureText(big).width>w-60*k&&px>12*k){px*=.94;font(px)}
  const bw=ctx.measureText(big).width;let sp=15*k;font(sp,700);while(small&&ctx.measureText(small).width>w-60*k&&sp>10*k){sp*=.95;font(sp,700)}
  const sw=small?ctx.measureText(small).width:0,W=Math.max(bw,sw)+34*k,H=px*1.5+(small?sp*1.5:0)+10*k;
  ctx.fillStyle=bg||'rgba(8,48,58,.93)';box(ctx,w/2-W/2,y,W,H,18*k);ctx.fill();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
  font(px);ctx.fillText(big,w/2,y+5*k+px*.75);if(small){font(sp,700);ctx.fillStyle='#ffe9b0';ctx.fillText(small,w/2,y+5*k+px*1.5+sp*.7)}
  return y+H;
}
function draw(t){
  if(!R)return;const w=cv.width,h=cv.height,k=dpr,p=phase();btns=[];ctx.lineCap='butt';
  if(p==='photo'||p==='over')drawPhotoTime(w,h,t);else if(p==='run')drawRun(w,h,t);else drawCross(w,h,t,p);
  const top=(typeof safeTop==='number'?safeTop:0)+10*k;
  btn('leave',chip(10*k,top,'✕',15*k,'rgba(8,48,58,.85)','#fff','l'));
  btn('mute',chip(w-10*k,top,muted?'🔇':'🔊',15*k,'rgba(8,48,58,.85)','#fff','r'));
  if(p==='cross'||p==='run'){const n=R.w.segs,got=p==='run'?R.pearls:segOf(R.g),W2=(n*24+14)*k;ctx.fillStyle='rgba(8,48,58,.85)';box(ctx,w/2-W2/2,top,W2,28*k,14*k);ctx.fill();for(let i=0;i<n;i++){ctx.fillStyle=i<got?'#fff':'rgba(255,255,255,.18)';ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=1.5*k;ctx.beginPath();ctx.arc(w/2+(i-(n-1)/2)*24*k,top+14*k,8*k,0,6.3);ctx.fill();ctx.stroke()}}
  if(msg&&msg.until>t)banner(msg.t,'',w,bot&&p==='cross'?h*.5:h*.76,'#c8371b');
}
const tween=(q,t)=>{const a=Math.min(1,(t-(q.ht||0))/150);return [q.fc+(q.c-q.fc)*a,q.fr+(q.r-q.fr)*a,Math.sin(a*3.14)]};
const seen={};
function place(q,t){                                          // friends glide between squares instead of jumping
  if(q.me)return tween(me,t);if(q.bot)return tween(bot,t);
  let m=seen[q.id];if(!m||m.s!==R.s)m=seen[q.id]={s:R.s,c:q.c,r:q.r,x:q.c,y:q.r};
  if(m.c!==q.c||m.r!==q.r){m.c=q.c;m.r=q.r}
  m.x+=(m.c-m.x)*.28;m.y+=(m.r-m.y)*.28;return [m.x,m.y,0];
}
function drawCross(w,h,t,p){
  const k=dpr,W=R.w,cur=Math.max(0,Math.min(W.segs-1,R.gt-1)),lk=R.gt?lookout(cur):null,mineLk=lk&&isMine(lk)&&R.g<W.idx[cur+1];
  const roomA=132*k,roomB=(bot?196:26)*k;tilePx=Math.min(w/(COLS+1.5),(h-roomA-roomB)/(W.rows+2.1));midY=roomA+(h-roomA-roomB)/2;const tp=tilePx,x0=w/2-COLS*tp/2;
  const mid=Math.min(barRow(cur)+(W.rows+1)/2,barRow(W.segs));const goal=segOf(R.g)>cur&&R.gt>=1?mid+1.2:mid;cam+=(goal-cam)*.08;if(Math.abs(goal-cam)>12)cam=goal;
  const sx=c=>x0+(c+.5)*tp,sy=r=>midY-(r-cam)*tp;
  sandBack(w,h,cam*tp,t);
  const late=R.rt||el()>GATHER+W.limit-30000;
  // sandbars, squares and shells
  for(let r=Math.floor(cam-9);r<=cam+10;r++){
    if(r<0){ctx.fillStyle='#f8e2b0';ctx.fillRect(0,sy(r)-tp/2,w,tp+1);continue}
    if(r>W.segs*(W.rows+1))continue;
    const Y=sy(r),bar=r%(W.rows+1)===0,sg=Math.floor(r/(W.rows+1));
    if(bar){ctx.fillStyle='#fbeac0';ctx.fillRect(0,Y-tp*.5,w,tp);ctx.fillStyle='rgba(176,120,52,.35)';ctx.fillRect(0,Y+tp*.42,w,tp*.08);
      if(r===W.segs*(W.rows+1)){face(ctx,'🦪',w/2,Y-tp*1.15,tp*1.5);if(R.rt){ctx.fillStyle='rgba(255,250,210,.7)';ctx.beginPath();ctx.arc(w/2,Y-tp*1.2,tp*(.5+.1*Math.sin(t/150)),0,6.3);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(w/2,Y-tp*1.2,tp*.3,0,6.3);ctx.fill()}}
      continue}
    for(let c=0;c<COLS;c++){
      const X=sx(c);ctx.fillStyle=(c+r)%2?'rgba(255,240,200,.42)':'rgba(214,160,82,.26)';box(ctx,X-tp*.47,Y-tp*.47,tp*.94,tp*.94,tp*.2);ctx.fill();
      const i=W.at[c+','+r];if(i===undefined||sg>=R.gt)continue;
      if(i<R.g)shell(ctx,X,Y,tp*.9,true);else if(mineLk)shell(ctx,X,Y,tp*(.86+.05*Math.sin(t/250+i)),false);
    }
  }
  water(0,x0+tp*.1,h,t);water(w-x0-tp*.1,w,h,t,true);
  dust=dust.filter(d=>t-d[2]<1500);
  for(const d of dust){const a=(t-d[2])/1500,X=sx(d[0]),Y=sy(d[1]);ctx.fillStyle='rgba(47,167,176,'+(1-a)+')';ctx.beginPath();ctx.arc(X,Y,tp*(.25+a*.5),0,6.3);ctx.fill();ctx.strokeStyle='rgba(255,255,255,'+(1-a)+')';ctx.lineWidth=3*k;for(let i=0;i<5;i++){const g=-1.57+(i-2)*.4;ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(X+Math.cos(g)*tp*(.4+a),Y+Math.sin(g)*tp*(.4+a*1.4));ctx.stroke()}}
  // people
  const all=crew(),stack={};
  for(const q of all.slice().sort((a,b)=>b.r-a.r||(a.me?1:b.me?-1:0))){
    let [c,r,up]=place(q,t);const key=q.c+','+q.r,n=stack[key]=(stack[key]||0)+1;let X=sx(c)+(n>1?(n>>1)*tp*.36*(n%2?1:-1):0),Y=sy(r)-up*tp*.25;
    const o=q.me?me.out:q.bot?bot.out:0;if(o>t){const a=1-(o-t)/1500;Y-=Math.sin(Math.min(1,a*1.36)*3.14)*tp*1.6}
    const isL=lk&&(q.me?isMine(lk):lk===q.id)&&R.g<W.idx[cur+1];
    if(isL){ctx.fillStyle='#8a7466';ctx.beginPath();ctx.ellipse(X,Y+tp*.42,tp*.55,tp*.24,0,0,6.3);ctx.fill();Y-=tp*.14}
    person(ctx,q,X,Y,tp*.94,t);
    if(isL)face(ctx,'🔭',X+tp*.42,Y-tp*.32,tp*.42);
    if(q.bot&&bot.tell&&p==='cross'){const bx=Math.min(w-tp*1.1,Math.max(tp*1.1,X)),by=Y-tp*1.25;ctx.fillStyle='#fff';box(ctx,bx-tp*.75,by-tp*.5,tp*1.5,tp,tp*.35);ctx.fill();ctx.beginPath();ctx.moveTo(bx-tp*.15,by+tp*.45);ctx.lineTo(bx+tp*.15,by+tp*.45);ctx.lineTo(X,by+tp*.78);ctx.fill();arrow(ctx,bx,by,tp*.85,bot.tell,'#c8371b')}
  }
  const top=(typeof safeTop==='number'?safeTop:0)+54*k;
  if(p==='gather'){const s=Math.max(1,Math.ceil((GATHER-el())/1000));banner('The sea is draining!',all.length>1&&!bot?all.length+' of you are here':'Pinch the crab will help you',w,top);font(90*k);ctx.fillStyle='#fff';ctx.strokeStyle=INK;ctx.lineWidth=10*k;ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeText(s,w/2,h*.36);ctx.fillText(s,w/2,h*.36);return}
  const lkP=lk&&all.find(q=>q.me?isMine(lk):q.id===lk),ln=lkP?lkP.name:'Your friend';
  if(R.rt)banner('🌊 The horn! Get ready to run','Run back down, away from the water',w,top,'#c8371b');
  else if(R.g>=W.idx[cur+1]){const need=barRow(R.gt),n=all.filter(q=>q.r<need).length;banner(me.r<need?'Follow the gold shells!':'Waiting for '+n+(n===1?' friend':' friends'),'Everyone up to the sandbar',w,top)}
  else if(mineLk)banner('🔭 You are the lookout',bot?'Tap an arrow to call the way':'Only you see the shells. Call out the way!',w,top,'#8a3fa0');
  else banner('👂 Listen to '+ln,'Hidden shells hold you. Bare sand splashes!',w,top);
  if(!R.rt){const left=Math.max(0,(GATHER+W.limit-el())/(W.limit)),by=h-14*k;ctx.fillStyle='rgba(8,48,58,.6)';box(ctx,16*k,by-6*k,w-32*k,9*k,4*k);ctx.fill();ctx.fillStyle=late?'#ff6b4a':'#7fe3dc';box(ctx,16*k,by-6*k,Math.max(9*k,(w-32*k)*left),9*k,4*k);ctx.fill()}
  if(mineLk&&bot)pad(w,h,k);
  else if(!mineLk&&t>me.out&&!R.rt&&me.r<=barRow(cur)+W.rows){                       // small arrows to show you can hop
    const [c,r]=tween(me,t);for(const d in DIRS){const [dx,dy]=DIRS[d];if(d==='d'||c+dx<0||c+dx>COLS-1)continue;ctx.globalAlpha=.6+.3*Math.sin(t/260);arrow(ctx,sx(c+dx*.9),sy(r+dy*.98),tp*.32,d,'#127a86');ctx.globalAlpha=1}
  }
}
function pad(w,h,k){
  const s=62*k,cx=w/2,cy=h-128*k;
  for(const [d,x,y] of [['u',0,-.55],['l',-1.1,.55],['r',1.1,.55],['d',0,.62]]){if(d==='d')continue;const X=cx+x*s*1.05,Y=cy+y*s;ctx.fillStyle='#ffd23f';ctx.strokeStyle=INK;ctx.lineWidth=3*k;box(ctx,X-s/2,Y-s/2,s,s,16*k);ctx.fill();ctx.stroke();arrow(ctx,X,Y,s*.62,d,INK);btn('say-'+d,{x:X-s/2,y:Y-s/2,w:s,h:s})}
}
function drawRun(w,h,t){
  const k=dpr,W=R.w,tp=tilePx=Math.min(w/(COLS+1.5),h/12),x0=w/2-COLS*tp/2,wv=waveAt(),camY=me.y,sx=c=>x0+(c+.5)*tp,sy=y=>h*.44+(y-camY)*tp;
  sandBack(w,h,-camY*tp,t);
  if(sy(RUNL)<h){ctx.fillStyle='#fbeac0';ctx.fillRect(0,sy(RUNL)-tp*.5,w,h);face(ctx,'🔔',w/2,sy(RUNL)+tp*1.7,tp*1.1);face(ctx,'🌴',w*.16,sy(RUNL)+tp*1.5,tp*1.7);face(ctx,'🌴',w*.84,sy(RUNL)+tp*1.6,tp*1.7)}
  for(const [c,y] of W.rocks){const Y=sy(y);if(Y<-tp||Y>h+tp)continue;ctx.fillStyle='rgba(60,40,20,.25)';ctx.beginPath();ctx.ellipse(sx(c),Y+tp*.3,tp*.48,tp*.16,0,0,6.3);ctx.fill();ctx.fillStyle='#7d6a60';ctx.beginPath();ctx.moveTo(sx(c)-tp*.46,Y+tp*.3);ctx.quadraticCurveTo(sx(c)-tp*.4,Y-tp*.42,sx(c)+tp*.02,Y-tp*.42);ctx.quadraticCurveTo(sx(c)+tp*.46,Y-tp*.3,sx(c)+tp*.46,Y+tp*.3);ctx.closePath();ctx.fill();ctx.fillStyle='#ff7f66';ctx.beginPath();ctx.arc(sx(c)-tp*.1,Y-tp*.1,tp*.11,0,6.3);ctx.arc(sx(c)+tp*.17,Y+tp*.06,tp*.08,0,6.3);ctx.fill()}
  water(0,x0+tp*.1,h,t);water(w-x0-tp*.1,w,h,t,true);
  // the wave behind, always visible so you know how close it is
  const wy=Math.max(28*k,sy(wv));ctx.fillStyle='#11788a';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(w,0);for(let x=w;x>=-10;x-=12*k)ctx.lineTo(x,wy+Math.sin(x/(26*k)+t/180)*9*k);ctx.closePath();ctx.fill();ctx.strokeStyle='#e8fbf7';ctx.lineWidth=11*k;ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,.85)';for(let i=0;i<9;i++){ctx.beginPath();ctx.arc((i+.5)*w/9+Math.sin(t/300+i)*8*k,wy-(10+6*Math.sin(t/200+i*2))*k,6*k,0,6.3);ctx.fill()}
  for(const q of crew()){
    let y=q.me?me.y:q.y,x=q.me?me.lx:q.c;
    if(!q.me&&!q.bot){const m=seen['r'+q.id]||(seen['r'+q.id]={x,y});m.x+=(x-m.x)*.2;m.y+=(y-m.y)*.2;if(Math.abs(y-m.y)>6)m.y=y;x=m.x;y=m.y}
    const X=sx(x),Y=sy(y);
    if(Y>h-20*k){face(ctx,q.bot?'🦀':AVS[q.av],X,h-34*k,tp*.6);arrow(ctx,X,h-12*k,tp*.25,'d','#fff');continue}
    if(Y<30*k){face(ctx,q.bot?'🦀':AVS[q.av],X,46*k+40*k,tp*.6);continue}
    const st=q.me&&t<me.st;ctx.save();if(st){ctx.translate(X,Y);ctx.rotate(Math.sin(t/60)*.3);ctx.translate(-X,-Y)}
    person(ctx,q,X,Y,tp*.94,t,{run:y<RUNL&&!q.bb,float:q.bb});ctx.restore();
    if(q.bb){ctx.fillStyle='rgba(190,240,255,.35)';ctx.strokeStyle='#fff';ctx.lineWidth=4*k;ctx.beginPath();ctx.arc(X,Y,tp*.82,0,6.3);ctx.fill();ctx.stroke();font(tp*.34);ctx.fillStyle='#fff';ctx.strokeStyle=INK;ctx.lineWidth=4*k;ctx.lineJoin='round';ctx.textAlign='center';ctx.strokeText('Help!',X,Y+tp*1.1);ctx.fillText('Help!',X,Y+tp*1.1)}
  }
  const top=(typeof safeTop==='number'?safeTop:0)+54*k,stuck=crew().find(q=>!q.me&&q.bb),e=el()-R.rt;
  if(me.y>=RUNL)banner('Home! Cheer them on','',w,top);
  else if(me.bb)banner('You are in a bubble!','Shout for a friend to bump you',w,top,'#c8371b');
  else if(stuck)banner(stuck.name+' is stuck!','Pull up to slow down and bump the bubble',w,top,'#c8371b');
  else if(e<6000)banner('Dodge the rocks!','Tap left or right',w,top);
}
function lineup(g,w,h,t,flash){                                // the photo itself, drawn the same way live and saved
  const sky=g.createLinearGradient(0,0,0,h*.62);sky.addColorStop(0,'#3aa3b0');sky.addColorStop(1,'#ffd9a3');g.fillStyle=sky;g.fillRect(0,0,w,h);
  g.fillStyle='#fff1c4';g.beginPath();g.arc(w*.72,h*.36,w*.09,0,6.3);g.fill();
  g.fillStyle='#11788a';g.beginPath();g.moveTo(0,h*.44);for(let x=0;x<=w;x+=w/40)g.lineTo(x,h*.44+Math.sin(x/w*22+t/500)*h*.008);g.lineTo(w,h);g.lineTo(0,h);g.fill();
  g.fillStyle='#f6d999';g.beginPath();g.moveTo(0,h*.6);g.quadraticCurveTo(w*.5,h*.5,w,h*.6);g.lineTo(w,h);g.lineTo(0,h);g.fill();
  face(g,'🌴',w*.09,h*.43,w*.24);face(g,'🌴',w*.93,h*.45,w*.2);
  const s=w*.19;
  for(const q of crew().sort((a,b)=>b.oy-a.oy)){
    const X=w*(.14+q.ox*.18),Y=h*(.84-q.oy*.13+(q.ox%2)*.045);person(g,q,X,Y,s,q.me||flash?0:t);
    if(q.ps>=0)face(g,POSES[q.ps],X+s*.4,Y-s*.62,s*.44);
  }
  if(R.pearls){const n=R.pearls;for(let i=0;i<n;i++){const X=w*.5+(i-(n-1)/2)*w*.06;g.fillStyle='rgba(0,0,0,.15)';g.beginPath();g.ellipse(X,h*.155,w*.022,w*.006,0,0,6.3);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(X,h*.125,w*.026,0,6.3);g.fill();g.strokeStyle='#d8c7a8';g.lineWidth=w*.003;g.stroke()}}
}
function drawPhotoTime(w,h,t){
  const k=dpr,left=R.rt+RUNMS+PHOTOMS-el(),fw=Math.min(w-28*k,h*.52),fy=(h-fw)*.42;
  ctx.fillStyle='#0b5563';ctx.fillRect(0,0,w,h);ctx.fillStyle='#fff';ctx.fillRect(w/2-fw/2-8*k,fy-8*k,fw+16*k,fw+16*k);
  ctx.save();ctx.beginPath();ctx.rect(w/2-fw/2,fy,fw,fw);ctx.clip();ctx.translate(w/2-fw/2,fy);lineup(ctx,fw,fw,t);ctx.restore();
  const s=Math.ceil(left/1000);
  if(left<3700&&!shot){font(120*k);ctx.fillStyle='#fff';ctx.strokeStyle=INK;ctx.lineWidth=12*k;ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeText(s,w/2,fy+fw*.3);ctx.fillText(s,w/2,fy+fw*.3)}
  if(shot&&t-shown<500){ctx.fillStyle='rgba(255,255,255,'+(1-(t-shown)/500)+')';ctx.fillRect(0,0,w,h)}
  banner('📸 Family photo!','Squeeze in and pick a pose',w,(typeof safeTop==='number'?safeTop:0)+54*k);
  const n=4,g=8*k,bw=Math.min(78*k,(w-28*k-g*3)/n),bh=54*k,X0=w/2-(bw*n+g*(n-1))/2,Y0=Math.min(h-2*bh-g-16*k,fy+fw+24*k);
  POSES.forEach((e,i)=>{const X=X0+(i%n)*(bw+g),Y=Y0+(i/n|0)*(bh+g);ctx.fillStyle=me.ps===i?'#ffd23f':'#127a86';box(ctx,X,Y,bw,bh,14*k);ctx.fill();face(ctx,e,X+bw/2,Y+bh/2,30*k);btn('pose-'+i,{x:X,y:Y,w:bw,h:bh})});
}
function takePhoto(){
  const c=document.createElement('canvas');c.width=c.height=720;const g=c.getContext('2d');lineup(g,720,660,0,1);
  g.fillStyle='#fff';g.fillRect(0,660,720,60);g.fillStyle=INK;g.font='800 28px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
  const d=new Date();g.fillText('Low Tide '+R.lv+'  ·  '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()]+' '+d.getDate(),360,691);return c;
}

/* ---------- touch ---------- */
function act(id){
  if(id==='leave')leave();else if(id==='mute'){muted=!muted}
  else if(id.startsWith('pose-')){me.ps=+id.slice(5);lastKey='';sound('step')}
  else if(id.startsWith('say-')&&bot){bot.order=id.slice(4);sound('tick')}
}
function down(e){
  if(ptr)return;const x=e.clientX*dpr,y=e.clientY*dpr;wake();
  const b=btns.find(q=>x>=q.x-6*dpr&&x<=q.x+q.w+6*dpr&&y>=q.y-6*dpr&&y<=q.y+q.h+6*dpr);
  if(b){act(b.id);return}
  ptr={id:e.pointerId,x,y,dir:null,rep:0,moved:0};
}
function move(e){
  if(!ptr||e.pointerId!==ptr.id)return;const dx=e.clientX*dpr-ptr.x,dy=e.clientY*dpr-ptr.y;
  if(Math.hypot(dx,dy)<26*dpr)return;
  const d=Math.abs(dx)>Math.abs(dy)?(dx>0?'r':'l'):(dy>0?'d':'u');
  if(d!==ptr.dir){ptr.dir=d;ptr.moved=1;hop(d);ptr.rep=now()+420}
  ptr.x+=dx*.6;ptr.y+=dy*.6;
}
function up(e){
  if(!ptr||e.pointerId!==ptr.id)return;const p=ptr;ptr=null;if(p.moved||!R)return;
  const f=phase(),w=cv.width,h=cv.height,tp=tilePx,x0=w/2-COLS*tp/2;
  if(f==='run'){const mx=x0+(me.lx+.5)*tp,my=h*.44;if(Math.abs(p.x-mx)<tp*.6&&p.y<my-tp*.5)hop('u');else hop(p.x<mx?'l':'r');return}
  if(f==='photo'){const fw=Math.min(w-28*dpr,h*.52),X=w/2-fw/2+fw*(.14+me.ox*.18),Y=(h-fw)*.42+fw*(.86-me.oy*.13);const dx=p.x-X,dy=p.y-Y;hop(Math.abs(dx)>Math.abs(dy)?(dx>0?'r':'l'):(dy>0?'d':'u'));return}
  const X=x0+(me.c+.5)*tp,Y=midY-(me.r-cam)*tp,dx=p.x-X,dy=p.y-Y;
  if(Math.hypot(dx,dy)<tp*.35)return;hop(Math.abs(dx)>Math.abs(dy)?(dx>0?'r':'l'):(dy>0?'d':'u'));
}
return {tick,draw,ring,leave,share,elapsed,down,move,up,pulled,wake,hop,act,album:loadAlbum,on:()=>!!R,
  _:{state:()=>({R,me,bot,phase:R?phase():null,shot}),crew,lookout,order,nextShell,build,segOf,isMine,waveAt,others,K:{GATHER,WAIT,RUNL,RUNMS,PHOTOMS,COLS}}};
})();
