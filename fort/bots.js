/* Computer teammates. They play through the same buttons as people do. Used for the solo try-out,
   to stand in for a friend who had to leave, and to measure how hard the game is. */
(function(root){
'use strict';
const Sim=root.Sim||require('./sim.js');const {CX,CY,GP,DIR,FOE,dist,clamp,walk,aim,HERO}=Sim;
/* k = skill 0..1: reaction time, aim error, and how well they cover for each other */
function Bot(i,k){
  const B={i,k,x:0,y:0,n0:0,n1:0,nb:0,think:0,mx:0,my:0,fx:0,fy:-1,q:{},gid:0,wait:0,lag:.55-.42*k};
  const err=()=>(Math.random()-.5)*(1-k)*3.4;
  function danger(S,e){if(e.dead)return 0;const f=FOE[e.ty],d=dist(e.x,e.y,CX,CY);return (e.ty==='bomber'?3:e.ty==='brute'?2.2:e.ty==='shell'?1.6:e.ty==='thief'?1.4:1)*(14/(d+3))}
  function pick(S,fn){let b=null,s=0;for(const e of S.E){if(e.dead)continue;const v=fn(e);if(v>s){s=v;b=e}}return b}
  B.tick=function(S,dt){
    const h=S.H[i];
    if(B.gid!==S.gid||B.dn&&!h.dn){B.gid=S.gid;B.x=h.x;B.y=h.y;B.n0=Math.max(B.n0,h.n0);B.n1=Math.max(B.n1,h.n1);B.nb=Math.max(B.nb,h.nb);B.shop=-1}
    B.dn=h.dn;if(h.dn){B.x=h.x;B.y=h.y}
    B.think-=dt;B.wait-=dt;
    if(B.think<=0){B.think=B.lag*(.7+Math.random()*.6);plan(S,h)}
    if(!h.dn){const l=Math.hypot(B.tx-B.x,B.ty-B.y);if(l>.25){let ux=(B.tx-B.x)/l,uy=(B.ty-B.y)/l;
        const c=dist(B.x,B.y,CX,CY);if(c<3&&((CX-B.x)*ux+(CY-B.y)*uy)>0){const s=((CX-B.x)*uy-(CY-B.y)*ux)>0?1:-1;const rx=(B.x-CX)/c,ry=(B.y-CY)/c;ux=ux*.4+ry*s*.9;uy=uy*.4-rx*s*.9;const m=Math.hypot(ux,uy);ux/=m;uy/=m}
        [B.x,B.y]=walk(S,i,B.x,B.y,ux,uy,dt);B.fx=ux;B.fy=uy}}
    B.q.x=B.x;B.q.y=B.y;B.q.fx=B.fx;B.q.fy=B.fy;
    if(S.ph==='build')shop(S);else B.shop=-1;
    return B.q;
  };
  function press(b,ax,ay){const n=b?++B.n1:++B.n0;B.q[b?'b':'a']=[n,ax,ay,B.x,B.y];const l=Math.hypot(ax,ay)||1;B.fx=ax/l;B.fy=ay/l}
  function go(x,y){B.tx=clamp(x,.7,Sim.W-.7);B.ty=clamp(y,.7,Sim.H-.7)}
  if(B.tx===undefined){B.tx=CX;B.ty=CY-3}
  function plan(S,h){
    if(h.dn)return;
    if(S.ph!=='fight'){const g=S.G[0];if(i===2&&S.G.length){const n=S.G.slice().sort((a,b)=>dist(a.x,a.y,B.x,B.y)-dist(b.x,b.y,B.x,B.y))[0];go(n.x,n.y)}else go(CX+(i-1)*2.6,CY+(i===0?-2.4:2.4));return}
    const low=h.hp<Sim.maxhp(S,i)*(.18+.17*k);
    const down=S.H.findIndex((o,j)=>j!==i&&o.dn&&o.on);
    const bossE=S.E.find(e=>e.ty==='ram'||e.ty==='king');
    if(i===0){
      // stand behind the fort's stone near the busiest gate; back off when something gets close
      const t=pick(S,e=>danger(S,e)),nr=S.E.filter(e=>!e.dead&&e.ty!=='egg').sort((a,b)=>dist(a.x,a.y,B.x,B.y)-dist(b.x,b.y,B.x,B.y))[0];
      if(t){const s=t.s,a=GP[s];go(CX-DIR[s][0]*2.2+DIR[s][1]*1.2,CY-DIR[s][1]*2.6+DIR[s][0]*1.2)}else go(CX,CY+2.8);
      if(nr&&dist(nr.x,nr.y,B.x,B.y)<2.4+(k*1.4)&&Math.random()<.5+k*.5){const l=dist(nr.x,nr.y,B.x,B.y)||1;go(B.x+(B.x-nr.x)/l*3,B.y+(B.y-nr.y)/l*3)}
      if(bossE&&(bossE.m==='go'||bossE.m==='aim')&&k>.4){const d=DIR[bossE.s];go(CX+d[1]*3.2,CY+d[0]*3.2)}
      if(h.c0<=.05&&S.E.length){const a=aim(S,0,0,B.x,B.y,B.fx,B.fy);press(0,a[0]+err(),a[1]+err())}
      else if(h.c1<=0&&(S.E.length>5+3*k||bossE&&bossE.ck>1)){const a=aim(S,0,1,B.x,B.y,B.fx,B.fy);press(1,a[0]+err(),a[1]+err())}
      if(down>=0&&S.H[2].dn&&k>.3)go(S.H[down].x,S.H[down].y);
    }else if(i===1){
      let t=pick(S,e=>e.ty==='egg'||e===bossE?0:danger(S,e)*(e.ty==='shell'&&!(e.ck>0)?1+k*1.6:1)*(e.ty==='spit'||e.ty==='thief'?.4:1)*(e.ty==='bomber'?.7:1)/(1+dist(e.x,e.y,B.x,B.y)*.12));
      if(bossE&&(bossE.m==='aim'||bossE.m==='go')&&Math.random()<.35+k*.65){const d=DIR[bossE.s];go(CX+d[0]*3.6,CY+d[1]*3.8);t=null;if(dist(bossE.x,bossE.y,B.x,B.y)<3)press(0,bossE.x-B.x,bossE.y-B.y)}
      else if(t){const l=dist(t.x,t.y,CX,CY)||1;go(t.x-(t.x-CX)/l*.8,t.y-(t.y-CY)/l*.8)}else go(CX,CY-3);
      if(low&&!bossE)go(CX,CY+3);
      if(h.c0<=.05&&S.E.some(e=>!e.dead&&e.ty!=='egg'&&dist(e.x,e.y,B.x,B.y)<2.6+FOE[e.ty].r)){let a=aim(S,1,0,B.x,B.y,B.fx,B.fy);press(0,a[0]+err()*.5,a[1]+err()*.5)}
      if(h.c1<=0&&(S.E.filter(e=>dist(e.x,e.y,B.x,B.y)<3.5).length>3||low))press(1,1,0);
      if(down>=0&&(S.H[2].dn||down===2)&&k>.2&&!(bossE&&bossE.m))go(S.H[down].x,S.H[down].y);
    }else{
      let t=pick(S,e=>(e.ty==='bomber'?4:e.ty==='spit'?2.4:e.ty==='thief'?(e.m==='run'?5:2.5):e.ty==='egg'?2.6:e.ty==='grunt'?1:e.ck>1&&e!==bossE?1:.1)*(e.ty==='bomber'&&k<.35?.4:1)/(2+dist(e.x,e.y,B.x,B.y))*(1+4/(dist(e.x,e.y,CX,CY)+2)));
      let g=null,gs=0;for(const o of S.G){const v=o.v/(1.5+dist(o.x,o.y,B.x,B.y))*(o.t<4?1.5:1);if(v>gs){gs=v;g=o}}
      const urgent=t&&(t.ty==='bomber'||t.ty==='thief')&&dist(t.x,t.y,CX,CY)<8.5;
      if(down>=0&&Math.random()<.4+k*.6){go(S.H[down].x,S.H[down].y)}
      else if(low&&S.E.some(e=>dist(e.x,e.y,B.x,B.y)<3))go(CX+(CX-(t?t.x:CX))*.4,CY+(CY-(t?t.y:0))*.4);
      else if(g&&!urgent&&gs>.35-.1*k)go(g.x,g.y);
      else if(t){const p=Sim.nextPos(S,t,.3*k);go(p[0],p[1])}
      else if(g)go(g.x,g.y);else go(CX,CY+2.6);
      if(h.c0<=0&&t&&dist(t.x,t.y,B.x,B.y)<4&&(t.ty!=='brute'))press(0,t.x-B.x+err()*.6,t.y-B.y+err()*.6);
      if(h.c1<=0&&S.E.filter(e=>dist(e.x,e.y,B.x,B.y)<5.5&&e.ty!=='egg').length>4)press(1,1,0);
    }
  }
  function shop(S){ // spending: the better they are, the more it fits what is coming
    if(B.shop!==S.w){B.shop=S.w;B.wait=1.5+Math.random()*3+i*1.2;B.did=0}
    B.q.rdy=0;
    if(B.lead===false){const p=S.H.filter(h=>h.on===1);if(p.length&&p.every(h=>h.rdy))B.q.rdy=S.w+1;return}
    if(B.wait>0)return;B.wait=.5+Math.random()*.7;
    if(B.did>7||S.t<1.5){B.q.rdy=S.w+1;return}
    B.did++;
    const f=Sim.wave(S.w+1,S.gid%1e6,S.lv),load=[0,0,0,0];for(const g of f)load[g.side]+=g.n*(FOE[g.ty].hp+20);
    let it=null;
    if(Math.random()>k*.9+.1){const c=[['wall',Math.random()*4|0],['trap',Math.random()*4|0],['up',Math.random()*3|0],['fix',0]];it=c[Math.random()*4|0]}
    else{
      const o=[0,1,2,3].sort((a,b)=>load[b]-load[a]);
      if(S.keep<150&&Sim.price(S,'fix',0))it=['fix',0];
      else if(S.up[0]<1)it=['up',0];else if(S.up[1]+S.up[2]<1&&S.w>=2)it=['up',1];
      else if(!S.trap[o[0]])it=['trap',o[0]];else if(!S.wall[o[1]])it=['wall',o[1]];
      else if(S.up[0]<2)it=['up',0];else if(S.up[2]<S.up[1])it=['up',2];else if(S.up[1]<3)it=['up',1];else if(S.up[0]<3)it=['up',0];else if(S.up[2]<3)it=['up',2];
      else if(!S.trap[o[1]])it=['trap',o[1]];else if(S.wall[o[0]]<180)it=['wall',o[0]];else it=['fix',0];
      if(it&&Sim.price(S,it[0],it[1])>S.gold){const c=[['trap',o[0]],['wall',o[1]],['wall',o[0]],['fix',0]];const w=c.find(q=>{const p=Sim.price(S,q[0],q[1]);return p&&p<=S.gold});it=it[0]==='up'&&S.gold>20&&S.w>3&&Math.random()<.4?null:w}
    }
    if(it&&Sim.price(S,it[0],it[1])&&Sim.price(S,it[0],it[1])<=S.gold)B.q.buy=[[++B.nb,it[0],it[1]]];
  }
  return B;
}
root.Bot=Bot;if(typeof module!=='undefined')module.exports=Bot;
})(typeof window!=='undefined'?window:globalThis);
