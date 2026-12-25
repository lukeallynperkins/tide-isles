/* Hold the Fort: every picture is drawn here with code. s = pixels per map unit. */
(function(root){
'use strict';
const Sim=root.Sim,{W,H,CX,CY,HW,HH,GATE,KEEP,GP,DIR}=Sim;
const INK='#241a3a',HC=['#e8452f','#2f7de1','#f7b718'],HD=['#a92a1b','#1c539f','#c07f05'];
const TAU=Math.PI*2;
function el(c,x,y,rx,ry,f,st,lw){c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry??rx),0,0,TAU);if(f){c.fillStyle=f;c.fill()}if(st){c.strokeStyle=st;c.lineWidth=lw;c.stroke()}}
function rr(c,x,y,w,h,r,f,st,lw){c.beginPath();r=Math.min(r,w/2,h/2);c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();if(f){c.fillStyle=f;c.fill()}if(st){c.strokeStyle=st;c.lineWidth=lw;c.stroke()}}
function poly(c,p,f,st,lw){c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();if(f){c.fillStyle=f;c.fill()}if(st){c.strokeStyle=st;c.lineWidth=lw;c.lineJoin='round';c.stroke()}}
/* sky by wave: day, sunset, night, then dawn at the win */
const SKY=[['#eef4ff','#cfdcf5','#2f5a63'],['#eaf0ff','#c6d3f0','#2b525e'],['#f4e9f2','#dcc6de','#3a4a63'],['#f3dbe3','#d8b0c9','#43405f'],['#dcc7e6','#b69fce','#352f55'],['#bdb4e3','#958ac6','#29274d'],['#a5a5de','#7d7cbb','#222348'],['#9298d4','#6a6eae','#1c1f42'],['#838ccb','#5d64a3','#181b3c'],['#7a84c5','#545b9b','#151837'],['#7480c0','#4e5595','#131632'],['#ffeede','#f7cdbb','#4d5a72']];
const sky=w=>SKY[Math.max(0,Math.min(11,w))];
function ground(c,s,w){
  const[a,b,t]=sky(w),r=Sim.rng(77);
  const g=c.createRadialGradient(CX*s,CY*s,2*s,CX*s,CY*s,15*s);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(-9*s,-9*s,(W+18)*s,(H+18)*s);
  c.globalAlpha=.5;for(let i=0;i<46;i++)el(c,r()*W*s,r()*H*s,(.5+r()*1.4)*s,(.16+r()*.3)*s,i%2?a:b);c.globalAlpha=1;
  // trampled paths to the four gates
  c.globalAlpha=.55;c.strokeStyle=b;c.lineCap='round';c.lineWidth=2.6*s;for(let i=0;i<4;i++){c.beginPath();c.moveTo(CX*s,CY*s);c.lineTo((CX+DIR[i][0]*13)*s,(CY+DIR[i][1]*17)*s);c.stroke()}
  c.globalAlpha=.35;c.fillStyle=t;for(let i=0;i<70;i++){const k=i%4,d=3+r()*12,l=(r()-.5)*2;el(c,(CX+DIR[k][0]*d+DIR[k][1]*l)*s,(CY+DIR[k][1]*d+DIR[k][0]*l)*s,.11*s,.07*s,t)}c.globalAlpha=1;
  // yard floor
  rr(c,(CX-HW)*s,(CY-HH)*s,2*HW*s,2*HH*s,.8*s,a);c.globalAlpha=.4;for(let i=0;i<24;i++)rr(c,(CX-HW+.6+r()*7.6)*s,(CY-HH+.6+r()*9)*s,.7*s,.34*s,.12*s,b);c.globalAlpha=1;
  // woods in the corners
  const T=[];for(let i=0;i<54;i++){const x=r()*W,y=r()*H;const gx=Math.abs(x-CX),gy=Math.abs(y-CY);if((gx>5.8&&gy>6.6)||(gx>7.6&&gy>3.4))T.push([x,y,.75+r()*.6])}
  T.sort((p,q)=>p[1]-q[1]).forEach(q=>tree(c,q[0]*s,q[1]*s,q[2]*s,t,a));
}
function tree(c,x,y,k,t,snow){c.globalAlpha=.22;el(c,x+.25*k,y+.1*k,.9*k,.28*k,INK);c.globalAlpha=1;c.fillStyle='#5b3d3a';c.fillRect(x-.11*k,y-.3*k,.22*k,.42*k);
  for(let i=0;i<3;i++){const w=(.95-.24*i)*k,b=y-(.22+.55*i)*k,h=.95*k;poly(c,[[x-w,b],[x,b-h],[x+w,b]],t);poly(c,[[x-w*.52,b-h*.48],[x,b-h],[x+w*.52,b-h*.48],[x+w*.2,b-h*.38],[x-w*.12,b-h*.52]],snow)}}
function stone(c,s,w){ // the fort's own wall, with four openings
  const[a,b]=sky(w),st='#8f93b8',dk='#62668f';
  const seg=(x0,y0,x1,y1)=>{const v=Math.abs(x0-x1)<.1;if(v){rr(c,(x0-.36)*s,y0*s,.72*s,(y1-y0)*s,.1*s,dk);rr(c,(x0-.36)*s,y0*s,.72*s,(y1-y0-.3)*s,.1*s,st);c.fillStyle=a;c.fillRect((x0-.36)*s,y0*s,.24*s,(y1-y0-.35)*s)}
    else{rr(c,x0*s,(y0-.42)*s,(x1-x0)*s,.98*s,.1*s,dk);rr(c,x0*s,(y0-.42)*s,(x1-x0)*s,.5*s,.1*s,st);c.fillStyle=a;c.fillRect((x0+.05)*s,(y0-.5)*s,(x1-x0-.1)*s,.22*s);c.fillStyle='rgba(36,26,58,.25)';for(let i=x0+.5;i<x1-.1;i+=.75)c.fillRect(i*s,(y0+.12)*s,.05*s,.4*s)}};
  for(const y of[CY-HH,CY+HH]){seg(CX-HW,y,CX-GATE,y);seg(CX+GATE,y,CX+HW,y)}
  for(const x of[CX-HW,CX+HW]){seg(x,CY-HH,x,CY-GATE);seg(x,CY+GATE,x,CY+HH)}
  for(const x of[CX-HW,CX+HW])for(const y of[CY-HH,CY+HH])tower(c,x*s,y*s,s,a,st,dk);
}
function tower(c,x,y,s,a,st,dk){el(c,x+.2*s,y+.42*s,.95*s,.42*s,'rgba(36,26,58,.22)');rr(c,x-.72*s,y-.95*s,1.44*s,1.5*s,.25*s,dk);rr(c,x-.72*s,y-.95*s,1.0*s,1.5*s,.25*s,st);el(c,x,y-.95*s,.8*s,.36*s,a);c.fillStyle=INK;c.fillRect(x-.09*s,y-.35*s,.18*s,.42*s)}
function keep(c,s,w,hp,t,sh){ // the thing you are defending
  const x=CX*s+(sh||0),y=CY*s,[a]=sky(w),lit=w>=3?'#ffd977':'#7a86c4',bad=1-hp;
  el(c,x+.3*s,y+1.15*s,2.1*s,.75*s,'rgba(36,26,58,.25)');
  rr(c,x-1.45*s,y-1.35*s,2.9*s,2.6*s,.2*s,'#6a4a50');rr(c,x-1.45*s,y-1.35*s,2.0*s,2.6*s,.2*s,'#8a5f5e');
  c.strokeStyle='rgba(36,26,58,.28)';c.lineWidth=.07*s;for(let i=1;i<5;i++){c.beginPath();c.moveTo(x-1.4*s,y+(-1.3+i*.52)*s);c.lineTo(x+1.4*s,y+(-1.3+i*.52)*s);c.stroke()}
  rr(c,x-.42*s,y+.35*s,.84*s,.92*s,.36*s,INK);rr(c,x-.3*s,y+.48*s,.6*s,.79*s,.28*s,'#b9763f');
  for(const k of[-1,1]){rr(c,x+(k*.92-.24)*s,y-.35*s,.48*s,.5*s,.08*s,INK);rr(c,x+(k*.92-.17)*s,y-.28*s,.34*s,.36*s,.05*s,bad>.66&&k>0?'#3b2c4d':lit)}
  poly(c,[[x-1.85*s,y-1.0*s],[x,y-2.85*s],[x+1.85*s,y-1.0*s]],'#c9514a');poly(c,[[x,y-2.85*s],[x+1.85*s,y-1.0*s],[x+.45*s,y-1.0*s]],'#9c3440');
  poly(c,[[x-1.85*s,y-1.0*s],[x,y-2.95*s],[x+1.85*s,y-1.0*s],[x+1.15*s,y-1.5*s],[x+.7*s,y-1.3*s],[x+.1*s,y-2.0*s],[x-.45*s,y-1.45*s],[x-1.0*s,y-1.6*s]],a);
  c.strokeStyle=INK;c.lineWidth=.1*s;c.beginPath();c.moveTo(x,y-2.8*s);c.lineTo(x,y-3.7*s);c.stroke();
  const f=Math.sin(t/260)*.12*s;c.beginPath();c.moveTo(x,y-3.75*s);c.quadraticCurveTo(x+.5*s,y-3.85*s+f,x+1.0*s,y-3.5*s-f);c.lineTo(x,y-3.2*s);c.closePath();c.fillStyle='#e8452f';c.fill();
  if(bad>.35){c.strokeStyle=INK;c.lineWidth=.09*s;c.beginPath();c.moveTo(x-1.1*s,y-.9*s);c.lineTo(x-.7*s,y-.5*s);c.lineTo(x-.95*s,y-.1*s);c.lineTo(x-.6*s,y+.4*s);c.stroke()}
  if(bad>.6)for(let i=0;i<3;i++){const q=((t/1400+i/3)%1);c.globalAlpha=.5*(1-q);el(c,x+(.9+Math.sin(i*4+t/700)*.3)*s,y-(2+q*2.4)*s,(.3+q*.6)*s,null,'#4a3f5e');c.globalAlpha=1}
}
function logs(c,i,s,hp){ // a bought wall across a gate
  if(hp<=0)return;const[gx,gy]=GP[i],v=!!DIR[i][0],n=hp>180?3:hp>90?2:1,x=gx*s,y=gy*s,L=GATE*2*s;
  c.save();c.translate(x,y);if(v)c.rotate(Math.PI/2);
  for(let k=0;k<n;k++){const o=(k-(n-1)/2)*.42*s;rr(c,-L/2,o-.22*s,L,.46*s,.2*s,INK);rr(c,-L/2+.06*s,o-.17*s,L-.12*s,.34*s,.16*s,k%2?'#a86a3d':'#c07f49');for(let q=0;q<5;q++){c.fillStyle='rgba(36,26,58,.3)';c.fillRect(-L/2+(.35+q*.6)*s,o-.1*s,.28*s,.05*s)}}
  c.restore();
}
function spikes(c,i,s,hp){if(hp<=0)return;const[x,y]=Sim.trapAt(i),v=!!DIR[i][0],w=v?1.0:1.6,h=v?1.6:1.0;
  rr(c,(x-w)*s,(y-h)*s,w*2*s,h*2*s,.25*s,'rgba(36,26,58,.3)');const nx=v?3:5,ny=v?5:3,al=Math.max(.45,Math.min(1,hp/200));c.globalAlpha=al;
  for(let a=0;a<nx;a++)for(let b=0;b<ny;b++){const px=(x-w+(a+.5)*w*2/nx)*s,py=(y-h+(b+.62)*h*2/ny)*s;poly(c,[[px-.17*s,py+.12*s],[px,py-.42*s],[px+.17*s,py+.12*s]],'#f5f7ff',INK,.06*s)}c.globalAlpha=1}
const eyes=(c,x,y,s,k,look,col)=>{for(const q of[-1,1]){el(c,x+q*k*s,y,.13*s,.16*s,col||'#fff');el(c,x+q*k*s+look*.05*s,y+.03*s,.06*s,.08*s,INK)}};
function foe(c,e,s,t,o){ // o: {hf hit flash, face -1..1}
  const x=e.x*s,b=e.sn>0?0:Math.abs(Math.sin(t/110+e.id)),y=e.y*s-b*.12*s,f=o.face>=0?1:-1,lw=.09*s;
  const col=(q)=>o.hf>0?'#fff':q;
  const sh=(rx,ry,d)=>el(c,x,e.y*s+(d||.38)*s,rx*s,(ry||rx*.35)*s,'rgba(36,26,58,.25)');
  switch(e.ty){
  case'grunt':sh(.48);poly(c,[[x-.36*s,y-.28*s],[x-.5*s,y-.72*s],[x-.1*s,y-.46*s]],'#ffe9c9',INK,lw);poly(c,[[x+.36*s,y-.28*s],[x+.5*s,y-.72*s],[x+.1*s,y-.46*s]],'#ffe9c9',INK,lw);el(c,x,y,.48*s,.46*s,col('#7b3fa8'),INK,lw);eyes(c,x+f*.08*s,y-.08*s,s,.17,f);c.strokeStyle=INK;c.lineWidth=.07*s;c.beginPath();c.arc(x+f*.08*s,y+.2*s,.14*s,Math.PI*1.1,Math.PI*1.9);c.stroke();break;
  case'bomber':sh(.4);el(c,x,y,.4*s,null,col('#3a2a35'),INK,lw);el(c,x-.12*s,y-.15*s,.1*s,.07*s,'#8b7489');eyes(c,x+f*.06*s,y,s,.14,f,'#ffd54a');c.strokeStyle='#c9a27a';c.lineWidth=.1*s;c.beginPath();c.moveTo(x,y-.38*s);c.quadraticCurveTo(x+.1*s,y-.75*s,x+.32*s,y-.68*s);c.stroke();el(c,x+.34*s,y-.7*s,(.13+.09*Math.sin(t/45))*s,null,'#ff8a1f');el(c,x+.34*s,y-.7*s,.08*s,null,'#fff3b0');break;
  case'spit':sh(.46);el(c,x-.34*s,y-.34*s,.18*s,null,col('#1fa79a'),INK,lw);el(c,x+.34*s,y-.34*s,.18*s,null,col('#1fa79a'),INK,lw);{const p=e.c<.5&&e.c>=0?.1:0;el(c,x,y,(.46+p)*s,(.42+p*.4)*s,col('#1fa79a'),INK,lw);el(c,x,y+.14*s,(.3+p)*s,.2*s,'#aef0d6')}eyes(c,x,y-.34*s,s,.34,f);el(c,x+f*.1*s,y+.05*s,.08*s,.06*s,INK);break;
  case'shell':sh(.66);if(e.ck>0){el(c,x,y+.05*s,.5*s,.42*s,col('#ff8fa8'),INK,lw);eyes(c,x,y-.02*s,s,.18,0);poly(c,[[x-.62*s,y-.1*s],[x-.5*s,y-.72*s],[x+.05*s,y-.62*s],[x-.2*s,y-.3*s]],'#50639c',INK,lw);poly(c,[[x+.62*s,y-.1*s],[x+.55*s,y-.75*s],[x+.12*s,y-.6*s],[x+.24*s,y-.3*s]],'#50639c',INK,lw)}
    else{el(c,x-.3*s,y+.34*s,.17*s,.12*s,'#ff8fa8',INK,lw);el(c,x+.3*s,y+.34*s,.17*s,.12*s,'#ff8fa8',INK,lw);c.beginPath();c.arc(x,y+.22*s,.62*s,Math.PI,0);c.closePath();c.fillStyle=col('#50639c');c.fill();c.strokeStyle=INK;c.lineWidth=lw;c.stroke();c.strokeStyle='#8fa3dd';c.lineWidth=.08*s;for(const q of[.42,.24]){c.beginPath();c.arc(x,y+.2*s,q*s,Math.PI*1.08,Math.PI*1.92);c.stroke()}rr(c,x-.3*s,y+.08*s,.6*s,.12*s,.05*s,INK);el(c,x-.12*s,y+.14*s,.05*s,null,'#ffd54a');el(c,x+.12*s,y+.14*s,.05*s,null,'#ffd54a')}break;
  case'thief':sh(.4);if(e.loot>0||e.m==='run'){el(c,x-f*.42*s,y-.18*s,.36*s,.4*s,'#c79a4b',INK,lw);el(c,x-f*.42*s,y-.16*s,.13*s,null,'#ffe07a')}poly(c,[[x-.38*s,y+.36*s],[x-.3*s,y-.2*s],[x+f*.1*s,y-.72*s],[x+.34*s,y-.16*s],[x+.38*s,y+.36*s]],col('#5d6b3c'),INK,lw);rr(c,x-.27*s,y-.2*s,.54*s,.24*s,.1*s,INK);eyes(c,x+f*.05*s,y-.09*s,s*.8,.15,f);break;
  case'brute':sh(1,.34,.72);el(c,x-.8*s,y+.12*s,.3*s,.42*s,col('#5a6f9e'),INK,lw);el(c,x+.8*s,y+.12*s,.3*s,.42*s,col('#5a6f9e'),INK,lw);el(c,x,y,.82*s,.84*s,col('#6f86ba'),INK,lw*1.2);el(c,x,y+.3*s,.5*s,.42*s,'#b8c8ea');eyes(c,x+f*.1*s,y-.32*s,s*1.25,.2,f);poly(c,[[x-.24*s,y-.02*s],[x-.14*s,y+.22*s],[x-.04*s,y-.02*s]],'#fff',INK,lw*.7);poly(c,[[x+.24*s,y-.02*s],[x+.14*s,y+.22*s],[x+.04*s,y-.02*s]],'#fff',INK,lw*.7);break;
  case'ram':case'king':{const k=e.ty==='king'?1.2:1,sk=e.m==='aim'?Math.sin(t/22)*.09*s:0,X=x+sk,open=e.ck>0;sh(1.25*k,.45*k,.85*k);
    if(e.m==='aim'){c.globalAlpha=.4+.3*Math.sin(t/60);el(c,X,y,1.5*k*s,null,null,'#e8452f',.14*s);c.globalAlpha=1}
    el(c,X,y+.05*s,1.1*k*s,1.02*k*s,col(open?'#ff8fa8':e.ty==='king'?'#4d3f8f':'#e9e2ee'),INK,lw*1.4);
    if(!open){c.fillStyle=e.ty==='king'?'#7e6cd0':'#fff';for(let i=0;i<6;i++){const a=i*1.05+.4;el(c,X+Math.cos(a)*.72*k*s,y+Math.sin(a)*.66*k*s,.34*k*s,null,c.fillStyle)}}
    el(c,X,y+.12*s,.6*k*s,.66*k*s,col(open?'#ffd0da':'#5b4a6b'),INK,lw);
    for(const q of[-1,1]){c.strokeStyle=INK;c.lineWidth=.36*k*s;c.lineCap='round';c.beginPath();c.arc(X+q*.82*k*s,y-.12*s,.4*k*s,q>0?-2.6:-.54,q>0?1.4:-4.54,q<0);c.stroke();c.strokeStyle=e.ty==='king'?'#a9ecff':'#f0c878';c.lineWidth=.22*k*s;c.stroke()}
    if(open){c.strokeStyle=INK;c.lineWidth=.08*s;for(const q of[-1,1])for(const r of[-1,1]){c.beginPath();c.moveTo(X+(q*.22-.1)*k*s,y-r*.1*s);c.lineTo(X+(q*.22+.1)*k*s,y+r*.1*s);c.stroke()}for(let i=0;i<3;i++){const a=t/220+i*2.1;el(c,X+Math.cos(a)*1.0*s,y-1.25*k*s+Math.sin(a)*.25*s,.13*s,null,'#ffd54a',INK,.05*s)}}
    else eyes(c,X,y-.02*s,s*1.4*k,.17,0,'#ffd54a');
    if(e.ty==='king')poly(c,[[X-.6*s,y-.75*s],[X-.75*s,y-1.6*s],[X-.3*s,y-1.15*s],[X,y-1.8*s],[X+.3*s,y-1.15*s],[X+.75*s,y-1.6*s],[X+.6*s,y-.75*s]],'#a9ecff',INK,lw*1.2)}break;
  case'egg':sh(.36);{const w=e.t>4?Math.sin(t/40)*.07*s:0;el(c,x+w,e.y*s,.38*s,.5*s,o.hf>0?'#fff':'#a9ecff',INK,lw);el(c,x+w-.1*s,e.y*s-.12*s,.08*s,.14*s,'#e8fbff');el(c,x+w+.12*s,e.y*s+.12*s,.07*s,null,'#4d3f8f')}break;
  }
  if(e.ck>0&&e.ty!=='ram'&&e.ty!=='king')for(let i=0;i<2;i++){const a=t/160+i*3.1;el(c,x+Math.cos(a)*.4*s,y-.72*s+Math.sin(a)*.12*s,.08*s,null,'#ffd54a',INK,.04*s)}
}
function guy(c,i,x,y,s,t,o){ // o: fx fy move dn inv me kick aw
  const f=o.fx>=0?1:-1,b=o.move?Math.abs(Math.sin(t/85)):0,Y=y-b*.13*s,lw=.09*s,C=HC[i],D=HD[i];
  if(o.dn){el(c,x,y+.12*s,.7*s,.26*s,'rgba(36,26,58,.25)');c.save();c.translate(x,y);c.rotate(1.45*f);body(c,i,0,0,s,C,D,lw,1,true);c.restore();return}
  el(c,x,y+.52*s,.52*s,.19*s,'rgba(36,26,58,.28)');
  const an=Math.atan2(o.fy,o.fx),k=o.kick||0;
  const back=o.fy<-.35;
  const gear=()=>{
    if(i===0){c.save();c.translate(x-Math.cos(an)*k*.4*s,Y-.02*s-Math.sin(an)*k*.4*s);c.rotate(an);rr(c,-.35*s,-.27*s,1.25*s,.54*s,.2*s,INK);rr(c,-.28*s,-.19*s,1.08*s,.38*s,.15*s,'#565a7a');c.fillStyle='#8a8fb5';c.fillRect(-.15*s,-.15*s,.8*s,.1*s);rr(c,.68*s,-.29*s,.24*s,.58*s,.08*s,'#33354f',INK,lw*.7);c.restore()}
    if(i===1){const q=.52+k*.55;c.save();c.translate(x+Math.cos(an)*q*s,Y+.05*s+Math.sin(an)*q*s*.8);c.scale(.55+.45*Math.abs(Math.sin(an)),1);el(c,0,0,.52*s,.56*s,'#e7edff',INK,lw);el(c,0,0,.34*s,.38*s,C);poly(c,[[0,-.24*s],[.14*s,0],[0,.24*s],[-.14*s,0]],'#fff');c.restore()}
    if(i===2){c.save();c.translate(x+Math.cos(an)*.4*s,Y+.08*s+Math.sin(an)*.4*s);c.rotate(an+(k?Math.sin(k*9)*1.6:.5));poly(c,[[0,-.08*s],[.62*s,-.02*s],[.72*s,.03*s],[0,.09*s]],'#f5f7ff',INK,lw*.7);c.restore()}
  };
  if(back)gear();
  if(i===2){const w=Math.sin(t/90)*.12*s;c.beginPath();c.moveTo(x-f*.1*s,Y+.02*s);c.quadraticCurveTo(x-f*.6*s,Y+w,x-f*(o.move?1.15:.75)*s,Y+.05*s-w);c.lineWidth=.24*s;c.strokeStyle=INK;c.lineCap='round';c.stroke();c.lineWidth=.13*s;c.strokeStyle='#e8452f';c.stroke()}
  body(c,i,x,Y,s,C,D,lw,f,false,o.move?Math.sin(t/85)*.13:0);
  if(!back)gear();
}
function body(c,i,x,y,s,C,D,lw,f,out,st){
  st=st||0;el(c,x-.18*s,y+(.45+st)*s,.15*s,.12*s,INK);el(c,x+.18*s,y+(.45-st)*s,.15*s,.12*s,INK);
  rr(c,x-.36*s,y-.12*s,.72*s,.6*s,.22*s,C,INK,lw);c.fillStyle=D;c.fillRect(x-.31*s,y+.22*s,.62*s,.09*s);
  el(c,x,y-.32*s,.34*s,.32*s,'#f3c9a5',INK,lw);
  c.beginPath();c.arc(x,y-.36*s,.36*s,Math.PI*1.02,-.02*Math.PI);c.closePath();c.fillStyle=C;c.fill();c.strokeStyle=INK;c.lineWidth=lw;c.stroke();
  rr(c,x-.4*s,y-.46*s,.8*s,.17*s,.08*s,'#fff',INK,lw*.8);el(c,x,y-.75*s,.12*s,null,'#fff',INK,lw*.8);
  if(out){c.strokeStyle=INK;c.lineWidth=.05*s;for(const q of[-1,1])for(const r of[-1,1]){c.beginPath();c.moveTo(x+(q*.13-.05)*s,y-(.22+r*.05)*s);c.lineTo(x+(q*.13+.05)*s,y-(.22-r*.05)*s);c.stroke()}}
  else for(const q of[-1,1])el(c,x+(q*.12+f*.05)*s,y-.2*s,.05*s,.065*s,INK);
}
function coin(c,x,y,s,v,t,fade){const n=Math.min(4,1+Math.floor(v/3));for(let i=0;i<n;i++){const a=i*2.4,X=x+(n>1?Math.cos(a)*.24*s:0),Y=y+(n>1?Math.sin(a)*.15*s:0),q=Math.abs(Math.cos(t/300+i));c.globalAlpha=fade;el(c,X,Y+.2*s,.22*s,.08*s,'rgba(36,26,58,.3)');el(c,X,Y,(.1+.15*q)*s,.25*s,'#ffc927',INK,.07*s);el(c,X,Y,(.03+.07*q)*s,.13*s,'#fff0a8');c.globalAlpha=1}}
root.Art={INK,HC,HD,sky,ground,stone,keep,logs,spikes,foe,guy,coin,el,rr,poly};
})(window);
