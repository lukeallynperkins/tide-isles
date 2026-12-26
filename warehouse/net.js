/* Spooky Dark Warehouse: getting two or three devices to talk (from Hold the Fort).
   The database only introduces the devices to each other. After that they talk directly over the wifi.
   If a direct line can't be made, the same messages go through the database, a little slower.
   Every message is "how things are right now", so a lost one never matters. */
(function(root){
'use strict';
const DB=(root.SPOOKY_DB||'https://tide-isles-default-rtdb.firebaseio.com')+'/isles/p';
/* Each seat is one record next to the Tide Isles players. That database asks for x, y and t to be numbers;
   t never changes here, so Tide Isles stops drawing these records within seconds. */
const BASE={x:0,y:0,t:4e12};
const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n))).map(b=>b.toString(16).padStart(2,'0')).join('');
function Net(on){
  const N={table:1,seat:-1,pid:'',rec:[null,null,null],seen:[0,0,0],heard:[-1e9,-1e9,-1e9],link:[0,0,0],online:false,ready:false,stat:{put:0,putB:0,getB:0,rtc:0,rtcB:0}};
  const now=()=>Date.now();
  try{N.pid=localStorage.spookyPid||''}catch(_){}
  if(!N.pid){N.pid=hex(6);try{localStorage.spookyPid=N.pid}catch(_){}}
  let es=null,k=hex(4),pcs=[null,null,null],off=0,putAt=0,busy=0,next=null,beatT=0,sat=0,wrong=0,tries=0,esAt=0,dead=false;
  const key=i=>'sx'+N.table+'-'+i,url=p=>DB+'/'+p+'.json?print=silent';
  function send(method,p,body,keep){const b=body===undefined?undefined:JSON.stringify(body);N.stat.put++;N.stat.putB+=b?b.length:0;
    return fetch(url(p),{method,body:b,keepalive:!!keep}).then(r=>{if(!r.ok)throw Error('http '+r.status);N.online=true;return r})}
  /* ---- listening ---- */
  function listen(){
    if(es)es.close();
    const lo=encodeURIComponent('"sx'+N.table+'-"'),hi=encodeURIComponent('"sx'+N.table+'-~"');
    es=new EventSource(DB+'.json?orderBy='+encodeURIComponent('"$key"')+'&startAt='+lo+'&endAt='+hi);esAt=now();
    const got=(e,patch)=>{N.stat.getB+=e.data.length;esAt=now();N.online=true;let m;try{m=JSON.parse(e.data)}catch(_){return}if(m)apply(m.path,m.data,patch)};
    es.addEventListener('put',e=>got(e,false));es.addEventListener('patch',e=>got(e,true));
    es.addEventListener('keep-alive',()=>{esAt=now();N.online=true});
    es.onerror=()=>{N.online=false;const me=es;setTimeout(()=>{if(es===me&&!dead&&(es.readyState===2||now()-esAt>6000))listen()},1500)};
  }
  const idx=id=>{const m=/^sx(\d+)-([0-2])$/.exec(id);return m&&+m[1]===N.table?+m[2]:-1};
  function apply(path,data,patch){
    const a=path.split('/').filter(Boolean);
    if(!a.length){
      if(patch){for(const id in data||{})setRec(idx(id),data[id])}
      else{for(let i=0;i<3;i++)setRec(i,(data||{})[key(i)]||null);N.ready=true}
    }else{
      const i=idx(a[0]);if(i<0)return;
      if(a.length===1&&!patch)setRec(i,data);
      else{const r=Object.assign({},N.rec[i]||{});
        if(a.length===1)for(const f in data){if(data[f]===null)delete r[f];else r[f]=data[f]}
        else if(a.length===2){if(data===null)delete r[a[1]];else r[a[1]]=data}
        setRec(i,Object.keys(r).length?r:null)}
    }
    on.change&&on.change();
  }
  function setRec(i,r){
    if(i<0)return;if(r&&typeof r!=='object')r=null;const o=N.rec[i];N.rec[i]=r;
    if(!r){N.seen[i]=0;return}
    if(!o||o.b!==r.b||o.m!==r.m||o.k!==r.k)if(o)N.seen[i]=now();
    if(i===N.seat){if(r.p===N.pid&&typeof r.b==='number'&&(!o||o.b!==r.b))off=r.b-now();return}
    if(r.m&&typeof r.m==='string'&&(!o||o.m!==r.m))take(i,r.m,0);
    if(N.seat>=0)signal(i,r);
  }
  /* is someone really sitting there? */
  N.taken=i=>{const r=N.rec[i];if(!r||!r.p)return false;if(i===N.seat)return true;
    if(r.aw&&!(now()-N.heard[i]<2500))return r.p&&now()+off-r.b<60000;       // locked phone: the seat is kept for a while
    return now()-N.heard[i]<4000||now()-N.seen[i]<9000||Math.abs(now()+off-r.b)<9000};
  N.here=i=>i===N.seat||now()-N.heard[i]<2600&&!(N.rec[i]&&N.rec[i].aw);
  N.name=i=>{const r=N.rec[i];return r&&typeof r.nm==='string'?r.nm.replace(/[<>&"]/g,'').slice(0,12):''};
  function take(i,s,rtc){
    if(s.length>20000)return;let m;try{m=JSON.parse(s)}catch(_){return}
    const r=N.rec[i];if(!m||!r||m.p!==r.p)return;
    if(m.aw){N.heard[i]=-1e9;return}
    if(m.k===pcsK[i]&&m.n<=lastN[i])return;pcsK[i]=m.k;lastN[i]=m.n;       // old or repeated
    N.heard[i]=now();on.msg&&on.msg(i,m,rtc);
  }
  const lastN=[0,0,0],pcsK=['','',''];let mn=0;
  /* ---- sitting down and leaving ---- */
  N.sit=async(i,name)=>{
    N.seat=i;sat=0;wrong=0;k=hex(4);drop();
    const r=Object.assign({},BASE,{p:N.pid,nm:name,k,v:root.SPOOKY_V||3,b:{'.sv':'timestamp'}});
    try{await send('PUT',key(i),r);sat=now();beatT=now();for(let j=0;j<3;j++)if(j!==i&&N.rec[j])signal(j,N.rec[j]);return true}catch(e){N.seat=-1;return false}
  };
  N.leave=()=>{const i=N.seat;if(i<0)return;N.seat=-1;drop();next=null;const r=N.rec[i];if(!r||r.p===N.pid)send('DELETE',key(i),undefined,true).catch(()=>{});N.rec[i]=null};
  N.move=t=>{N.leave();N.table=t;N.rec=[null,null,null];N.ready=false;listen()};
  function drop(){pcs.forEach(p=>{if(p)try{p.pc.close()}catch(_){}});pcs=[null,null,null];N.link=[0,0,0]}
  /* ---- direct line between two phones: the lower seat calls, the other answers ---- */
  function signal(j,r){
    if(!root.RTCPeerConnection||root.SPOOKY_NORTC||N.seat<0||!sat||!r.k||r.aw)return;const i=N.seat;let c=pcs[j];
    if(c&&(c.k!==r.k||c.dead&&now()-c.at>4000)){try{c.pc.close()}catch(_){}c=pcs[j]=null;N.link[j]=0}
    if(i<j){
      if(!c)return call(j,r.k);
      const a=parse(r['s'+i]);if(a&&a.f===r.k&&a.t===k&&a.c===c.id&&!c.done){c.done=1;c.pc.setRemoteDescription({type:'answer',sdp:a.d}).catch(()=>{c.dead=1})}
    }else{const o=parse(r['s'+i]);if(o&&o.f===r.k&&o.t===k&&(!c||c.id!==o.c)){if(c)try{c.pc.close()}catch(_){}answer(j,r.k,o)}}
  }
  const parse=s=>{try{return typeof s==='string'?JSON.parse(s):null}catch(_){return null}};
  function peer(j,rk,id){
    const pc=new RTCPeerConnection({iceServers:root.SPOOKY_ICE||[]}),c=pcs[j]={pc,k:rk,id,at:now()};
    pc.onconnectionstatechange=()=>{if(pcs[j]!==c)return;if(['failed','closed'].includes(pc.connectionState)){c.dead=1;c.at=now();N.link[j]=0}};
    c.wire=ch=>{c.ch=ch;ch.onopen=()=>{if(pcs[j]===c){N.link[j]=1;send('PATCH',key(N.seat),{['s'+j]:null}).catch(()=>{})}};ch.onclose=()=>{if(pcs[j]===c){N.link[j]=0;c.dead=1;c.at=now()}};ch.onmessage=e=>{if(pcs[j]===c&&typeof e.data==='string'){N.stat.rtc++;N.stat.rtcB+=e.data.length;take(j,e.data,1)}}};
    return c;
  }
  const gathered=pc=>new Promise(ok=>{if(pc.iceGatheringState==='complete')return ok();const t=setTimeout(ok,1500);pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);ok()}}});
  async function post(j,c){await gathered(c.pc);if(pcs[j]!==c)return;await send('PATCH',key(N.seat),{['s'+j]:JSON.stringify({f:k,t:c.k,c:c.id,d:c.pc.localDescription.sdp})})}
  async function call(j,rk){const c=peer(j,rk,hex(3));try{c.wire(c.pc.createDataChannel('f',{ordered:false,maxRetransmits:0}));await c.pc.setLocalDescription(await c.pc.createOffer());await post(j,c);
      setTimeout(()=>{if(pcs[j]===c&&!N.link[j]){c.dead=1;c.at=now()+Math.min(30000,4000*++tries)}},9000)}catch(e){c.dead=1}}
  async function answer(j,rk,o){const c=peer(j,rk,o.c);try{c.pc.ondatachannel=e=>c.wire(e.channel);await c.pc.setRemoteDescription({type:'offer',sdp:o.d});await c.pc.setLocalDescription(await c.pc.createAnswer());await post(j,c)}catch(e){c.dead=1}}
  /* ---- talking ---- */
  N.say=(m,slow)=>{ // m: this phone's news. slow: a lighter copy for the database route, if different
    if(N.seat<0||!sat)return;m.p=N.pid;m.k=k;m.n=++mn;const s=JSON.stringify(m);let need=false;
    for(let j=0;j<3;j++){if(j===N.seat)continue;const c=pcs[j];
      if(N.link[j]&&c&&c.ch&&c.ch.readyState==='open'){if(c.ch.bufferedAmount<60000)try{c.ch.send(s)}catch(_){}}
      else if(N.rec[j]&&N.taken(j)&&!N.rec[j].aw)need=true}
    next=need?s:null;if(need)pump();
  };
  function pump(){const gap=root.SPOOKY_GAP||110;if(busy&&now()-busy<4000||!next||now()-putAt<gap||N.seat<0)return;const s=next;next=null;busy=putAt=now();
    send('PUT',key(N.seat)+'/m',s).catch(()=>{}).then(()=>{busy=0;pump()})}
  function beat(){
    if(dead||N.seat<0||!sat||document.hidden)return;const r=N.rec[N.seat];
    if(r&&r.p!==N.pid){if(!wrong)wrong=now();else if(now()-wrong>900){const i=N.seat;N.seat=-1;drop();on.bumped&&on.bumped(i)}return}wrong=0;
    if(now()-beatT>3000){beatT=now();
      if(!r&&now()-sat>4000){N.sit(N.seat,on.name());return}
      send('PATCH',key(N.seat),{b:{'.sv':'timestamp'}}).catch(()=>{N.online=false})}
    for(let j=0;j<3;j++)if(j!==N.seat&&N.rec[j]&&N.taken(j))signal(j,N.rec[j]);
  }
  setInterval(()=>{beat();pump();on.change&&on.change()},300);
  document.addEventListener('visibilitychange',()=>{
    if(N.seat<0){if(!document.hidden)listen();return}
    if(document.hidden){const s=JSON.stringify({p:N.pid,aw:1});pcs.forEach((c,j)=>{if(c&&N.link[j])try{c.ch.send(s)}catch(_){}});next=null;send('PATCH',key(N.seat),{aw:1,m:null},true).catch(()=>{})}
    else{ // back again: same seat, fresh lines
      busy=0;listen();N.back=now();if(!sat)return;k=hex(4);drop();
      const r=N.rec[N.seat];if(r&&r.p!==N.pid)return;
      send('PATCH',key(N.seat),Object.assign({},BASE,{aw:null,k,p:N.pid,nm:on.name(),s0:null,s1:null,s2:null,b:{'.sv':'timestamp'}})).catch(()=>{})}
  });
  root.addEventListener('pagehide',()=>{if(N.seat>=0){pcs.forEach((c,j)=>{if(c&&N.link[j])try{c.ch.send(JSON.stringify({p:N.pid,aw:1}))}catch(_){}});send('PATCH',key(N.seat),{aw:1,m:null},true).catch(()=>{})}});
  N.start=t=>{N.table=t;listen()};N.stop=()=>{dead=true;if(es)es.close();drop()};
  return N;
}
root.Net=Net;
})(window);
