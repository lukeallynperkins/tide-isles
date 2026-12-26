/* The computer friend. k is how good it is, 0 to 1. */
(function(root){
'use strict';
const Sim=root.Sim,{dist,BOX,FLOOR,K}=Sim;
function Bot(i,k){
  const B={k};let a=0,h=0,think=0,mv=[0,0],calm=0,wait=0,goal=null;
  B.tick=(S,dt)=>{
    const me=S.H[i],r=Math.random,far=q=>dist(q.x,q.y,me.x,me.y);
    const fr=S.H.filter((q,n)=>n!==i&&q.on).sort((p,q)=>(q.dn-p.dn)||far(p)-far(q))[0]||me;a=Math.max(a,me.n0);h=Math.max(h,me.n1);
    const q={x:me.x,y:me.y,fx:me.fx,fy:me.fy,a:null,h:null};if(me.dn)return q;think-=dt;wait-=dt;
    let e=null,d=99;for(const o of S.E){if(o.m==='in')continue;const v=dist(o.x,o.y,me.x,me.y)+(o.m==='dizzy'||o.m==='gloat'?1.5:0)+(Sim.sees(o.x,o.y,me.x,me.y)?0:2.5);if(v<d){d=v;e=o}}
    if(me.hid>=0){calm=d>5.5?calm+dt:0;if(calm>1.1||me.ht<.3||e&&e.m==='pull'&&e.bx===me.hid||fr.dn&&fr.on&&S.mode==='team'&&d>3.5){q.h=[++h,-1];calm=0;wait=3}return q}
    if(think<=0){think=.1+.3*(1-k)*r();
      const scare=2.2+1.6*k;goal=null;
      if(e&&d<scare&&!(fr.dn&&fr.on&&S.mode==='team'&&dist(fr.x,fr.y,me.x,me.y)<1.45&&d>1.5)){
        const b=wait<=0&&d>2.35?Sim.boxNear(S,me.x,me.y,5):-1;
        if(b>=0&&r()<.35+.5*k){goal=BOX[b];goal.bx=b}
        else{ // run for the spot that ends up farthest from every monster
          let s=-99;for(let n=0;n<9+14*k;n++){const f=FLOOR[Math.floor(r()*FLOOR.length)],w=dist(f[0],f[1],me.x,me.y);if(w>6||w<1)continue;const[x,y]=Sim.toward(me.x,me.y,f[0],f[1]);let v=0;for(const o of S.E){const z=dist(o.x,o.y,f[0],f[1]),n1=dist(o.x,o.y,me.x+x,me.y+y),n0=dist(o.x,o.y,me.x,me.y);if(n0<6)v+=Math.min(z,6)*.5+(n1-n0)*4/Math.max(1,n0-.5)}if(v>s){s=v;goal={x:f[0],y:f[1]}}}
        }
      }else if(fr.dn&&fr.on&&S.mode==='team'){goal=dist(fr.x,fr.y,me.x,me.y)>1.1?{x:fr.x,y:fr.y}:null}
      else{let b=99;for(const c of S.C){let v=dist(c.x,c.y,me.x,me.y)*1.1+dist(c.x,c.y,fr.x,fr.y)*.12;for(const o of S.E)if(dist(o.x,o.y,c.x,c.y)<3)v+=5;if(v<b){b=v;goal={x:c.x,y:c.y}}}}
    }
    if(e&&me.c0<=0&&dist(e.x,e.y,me.x,me.y)<K.reach-.05&&r()<dt*(2+14*k)){const[x,y]=Sim.aim(S,me.x,me.y,me.fx,me.fy);q.a=[++a,x,y];q.fx=x;q.fy=y;return q}
    if(goal){
      if(goal.bx!==undefined&&dist(goal.x,goal.y,me.x,me.y)<1.3){if(S.B[goal.bx]<=0&&!S.H.some(o=>o.hid===goal.bx))q.h=[++h,goal.bx];goal=null;wait=6;return q}
      let gx=goal.x,gy=goal.y;if(goal.bx!==undefined){let w=99;for(const[x,y]of[[1,0],[-1,0],[0,1],[0,-1]])if(!Sim.solid(Math.floor(goal.x+x),Math.floor(goal.y+y))){const z=dist(goal.x+x,goal.y+y,me.x,me.y);if(z<w){w=z;gx=goal.x+x;gy=goal.y+y}}}
      const t=Sim.toward(me.x,me.y,gx,gy);mv=[mv[0]*.6+t[0]*.4,mv[1]*.6+t[1]*.4];const l=Math.hypot(mv[0],mv[1]);if(l>.2&&dist(gx,gy,me.x,me.y)>.12){const v=K.kid*(.8+.2*k)*dt;[q.x,q.y]=Sim.walk(me.x,me.y,mv[0]/l*v,mv[1]/l*v,.34);q.fx=mv[0]/l;q.fy=mv[1]/l}
    }
    return q};
  return B;
}
root.Bot=Bot;
})(typeof window!=='undefined'?window:globalThis);
