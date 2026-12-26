/* Spooky Dark Warehouse: every picture. The monster and the kids are traced from the pencil drawing:
   the numbers below are points on that drawing (1240 wide, 848 tall). s = pixels per map unit. */
(function(root){
'use strict';
const Sim=root.Sim,{W,H,at}=Sim,TAU=Math.PI*2;
const INK='#0a0c16',PEN='#7dffb0',COL=['#ff9d3c','#58c4ff','#bd8cff'],DEEP=['#b85c0c','#1f78b8','#6f3fb8'],PAPER='#fff4dc';
/* ---- drawing with a wobbly pen ---- */
const hash=n=>{n=Math.sin(n*127.1)*43758.5453;return n-Math.floor(n)-.5};
function pen(c,P,k,o){ // P: [x,y,...] in drawing pixels, k: scale, o: {f fill, s stroke, w width, c closed, j jitter, b beat}
  const n=P.length/2,j=(o.j===undefined?5:o.j),b=o.b||0;const X=i=>(P[2*i]+hash(i*3.7+b*17.3+P[0])*j)*k,Y=i=>(P[2*i+1]+hash(i*5.1+b*11.9+P[1])*j)*k;
  c.beginPath();
  if(o.c){let x=(X(n-1)+X(0))/2,y=(Y(n-1)+Y(0))/2;c.moveTo(x,y);for(let i=0;i<n;i++){const m=(i+1)%n;c.quadraticCurveTo(X(i),Y(i),(X(i)+X(m))/2,(Y(i)+Y(m))/2)}c.closePath()}
  else{c.moveTo(X(0),Y(0));if(o.l||n<3)for(let i=1;i<n;i++)c.lineTo(X(i),Y(i));else{for(let i=1;i<n-1;i++)c.quadraticCurveTo(X(i),Y(i),(X(i)+X(i+1))/2,(Y(i)+Y(i+1))/2);c.lineTo(X(n-1),Y(n-1))}}
  if(o.f){c.fillStyle=o.f;c.fill()}
  if(o.s){c.strokeStyle=o.s;c.lineWidth=o.w*k;c.lineCap='round';c.lineJoin='round';c.stroke()}
}
const off=(P,x,y)=>P.map((v,i)=>v-(i%2?y:x));
const oval=(x,y,a,b)=>{const o=[];for(let i=0;i<9;i++){const t=i/9*TAU;o.push(x+Math.cos(t)*a*1.06,y+Math.sin(t)*b*1.06)}return o};
function el(c,x,y,rx,ry,f,st,lw){c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry??rx),0,0,TAU);if(f){c.fillStyle=f;c.fill()}if(st){c.strokeStyle=st;c.lineWidth=lw;c.stroke()}}
function rr(c,x,y,w,h,r,f,st,lw){c.beginPath();r=Math.max(0,Math.min(r,w/2,h/2));c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();if(f){c.fillStyle=f;c.fill()}if(st){c.strokeStyle=st;c.lineWidth=lw;c.stroke()}}

/* ---- the monster: feet at 640,835 in the drawing ---- */
const M=P=>off(P,640,835),N=P=>off(P,620,385); // N: head parts, turning around the neck
const HEAD=N([582,240,600,216,622,210,650,216,668,245,674,300,664,350,645,380,620,392,602,376,582,345,570,300,572,262]);
const EARS=[N([580,232,540,168,560,170,574,184,586,225]),N([638,212,655,186,672,182,672,202,658,228])];
const HORN=[N([590,218,600,145,568,102,586,62]),N([628,208,660,128,630,100,690,74,699,26])];
const EYES=[[597,262,11,27],[622,248,11,26],[647,252,10,23],[604,302,9,17],[629,292,10,18]].map(e=>[e[0]-620,e[1]-385,e[2],e[3]]);
const MOUTH=N([600,346,616,332,634,336,652,352]),TONGUE=N([604,350,618,338,630,350,624,374,610,376]);
const BODY=M([606,392,576,440,556,510,548,600,547,690,556,715,590,735,640,746,680,745,700,718,706,620,708,500,704,430,690,392,662,376,630,382]);
const BELLY=M([580,738,579,620,584,540,600,496,618,481,636,490,650,530,656,590,654,740]);
const SPOTS=[[620,538,11,19],[598,588,9,24],[620,612,12,24],[611,694,9,17]].map(e=>[e[0]-640,e[1]-835,e[2],e[3]]);
const TAIL=M([548,684,532,690,536,712,570,730]);
const FEET=[M([570,735,562,800,584,838,602,810,612,740]),M([668,745,674,800,694,828,712,800,716,770,732,744,712,752,706,726])];
/* arms: a fat scribbled sausage with two long fingers; measured from the shoulder outward */
const ARML=[0,-66,-60,-92,-130,-88,-196,-60,-214,0,-196,52,-140,72,-60,70,0,58],ARMR=[0,-44,60,-44,110,-16,140,30,128,58,80,48,0,36];
const FL=[[-190,-52,-240,-78,-292,-96],[-206,-10,-232,-44,-304,-42]],FR=[[108,54,118,100,126,136],[126,48,150,74,178,94]];
const SCR=[-100,-46,-140,-30,-146,10,-120,40,-96,20,-92,-24,-122,-42,-60,-40,-34,0,-60,30,-40,-20];
/* o: reach 0..1 (arms fly out), step, dizzy, face, hf white flash, b beat, in 0..1 rising out of the dark */
function monster(c,x,y,h,t,o){
  const k=h/810,b=o.b||0,line=o.hf>0?'#fff':PEN,body=o.hf>0?'#cfeedd':o.k?'#2b6b52':'#1b5238',bell=o.hf>0?'#fff':o.k?'#4c9873':'#34805a',w=11;
  c.save();c.translate(x,y);if(o.face>0)c.scale(-1,1);
  const wk=o.move?Math.sin(t/(o.k?75:105)):0,re=o.reach||0,lean=(o.move?.05:0)+re*.1;
  c.rotate(-lean+(o.dizzy?Math.sin(t/130)*.09:0));
  const J={b,s:line,w,j:6};
  FEET.forEach((p,i)=>{c.save();c.translate(0,Math.min(0,(i?wk:-wk)*34)*k);pen(c,p,k,Object.assign({},J,{f:body,c:1}));c.restore()});
  c.translate(0,-Math.abs(wk)*16*k);
  pen(c,TAIL,k,J);
  // far arm
  c.save();c.translate(66*k,-268*k);c.rotate((.25+Math.sin(t/300+b)*.06)*(1-re)-re*.55+wk*.14);c.scale(1+re*.35,1);FR.forEach(p=>pen(c,p,k,J));pen(c,ARMR,k,Object.assign({},J,{f:body,c:1}));c.restore();
  pen(c,BODY,k,Object.assign({},J,{f:body,c:1}));pen(c,BELLY,k,Object.assign({},J,{f:bell}));
  SPOTS.forEach(e=>pen(c,oval(...e),k,{b,f:line,c:1,j:3}));
  // the big scribbly arm, on the side it is facing
  c.save();c.translate(-84*k,-262*k);c.rotate((-.5+Math.sin(t/260)*.07)*(1-re)*.8+re*.28-wk*.14);c.scale(1+re*.5,1+re*.1);FL.forEach(p=>pen(c,p,k,J));pen(c,ARML,k,Object.assign({},J,{f:body,c:1}));pen(c,SCR,k,{b,s:line,w:8,j:9});c.restore();
  // head
  c.save();c.translate(-20*k,-450*k);c.rotate((o.dizzy?Math.sin(t/90)*.28:Math.sin(t/420+b)*.05)-re*.12);
  HORN.forEach(p=>pen(c,p,k,Object.assign({},J,{l:1,w:12})));EARS.forEach(p=>pen(c,p,k,Object.assign({},J,{f:body,c:1})));
  pen(c,HEAD,k,Object.assign({},J,{f:body,c:1}));
  if(o.dizzy)EYES.forEach(e=>{pen(c,[e[0]-10,e[1]-12,e[0]+10,e[1]+12],k,{b,s:line,w:7,j:2});pen(c,[e[0]+10,e[1]-12,e[0]-10,e[1]+12],k,{b,s:line,w:7,j:2})});
  else eyes(c,k,b,t,o);
  pen(c,TONGUE,k,{b,f:line,c:1,j:4});pen(c,MOUTH,k,{b,s:line,w:9,j:4});
  c.restore();c.restore();
}
function eyes(c,k,b,t,o){const bl=hash(Math.floor(t/140)+(o.id||0)*9)>.47?.15:1;EYES.forEach(e=>{pen(c,oval(e[0],e[1],e[2]+3,(e[3]+3)*bl),k,{b,f:'#f4ffe0',s:PEN,w:4,c:1,j:3});if(bl===1)pen(c,oval(e[0]-3,e[1]+2+(o.reach||0)*4,e[2]*.5,e[3]*.5),k,{b,f:'#10231a',c:1,j:1})})}
/* only the eyes, for when it stands in the dark */
function eyeglow(c,x,y,h,t,o,a){const k=h/810;c.save();c.globalAlpha*=a;c.translate(x-(o.face>0?-20:20)*k,y-450*k);if(o.face>0)c.scale(-1,1);const bl=hash(Math.floor(t/140)+(o.id||0)*9)>.47?.12:1;EYES.forEach(e=>{el(c,e[0]*k,e[1]*k,(e[2]+4)*k,(e[3]+3)*bl*k,'#d8ff9a')});c.restore()}

/* ---- the first two kids are in the drawing, with their feet at 150,840 and 990,808. The third is new, made to match ---- */
const K0=P=>off(P,152,840),K1=P=>off(P,990,808);
const KID=[
 {head:K0([98,468,118,460,150,456,172,462,184,500,180,550,162,578,144,578,120,566,102,530,92,495]),cap:K0([62,462,100,440,160,430,190,436,186,452,130,464,70,474]),
  eye:[[103-152,490-840,10,22]],smile:K0([108,528,122,534,142,518]),spine:[152-152,578-840,158-152,680-840,170-152,760-840],hip:[170-152,760-840],sh:[150-152,668-840],h:410},
 {head:K1([950,470,975,458,1005,466,1016,500,1008,538,984,558,962,552,946,528,942,498]),cap:K1([914,466,940,448,985,444,1026,446,1026,456,980,460,936,466,918,472]),
  eye:[[968-990,482-808,11,12],[984-990,478-808,7,9]],smile:K1([960,522,976,530,994,516,998,496]),spine:[966-990,556-808,970-990,640-808,992-990,738-808],hip:[992-990,738-808],sh:[976-990,694-808],h:374},
 {head:[-52,-318,-34,-350,2,-360,40,-348,56,-314,50,-276,22,-250,-14,-248,-44,-272],cap:[-60,-336,-52,-362,-20,-388,22,-390,50,-366,54,-346,92,-344,94,-334,40,-332,-10,-338,-56,-326],
  eye:[[-24,-310,9,14],[14,-312,9,14]],smile:[-28,-280,-6,-264,18,-268,34,-290],spine:[2,-250,-4,-170,4,-76],hip:[4,-76],sh:[-1,-152],h:392}];
const LEAF=[[0,0,-4,-40,-8,-90,-4,-140],[-6,-88,-40,-120,-70,-170,-46,-178,-18,-140,0,-100],[-4,-90,-20,-170,-20,-236,0,-248,16,-232,14,-150,6,-96],[0,-90,20,-130,52,-182,66,-172,48,-130,14,-92]];
function leaf(c,k,b,glow){pen(c,LEAF[0],k,{b,s:'#0f3a25',w:26,j:2});pen(c,LEAF[0],k,{b,s:'#4ee08a',w:14,j:2});for(let i=1;i<4;i++)pen(c,LEAF[i],k,{b,f:glow?'#d6ffe4':i===2?'#4ee08a':'#2fb868',s:'#0f3a25',w:9,c:1,j:3})}
/* o: face, move, swing 0..1, scared, dn, b */
function kid(c,i,x,y,h,t,o){
  const Q=KID[i],k=h/Q.h,b=o.b||0,L=(P,col,w)=>{pen(c,P,k,{b,s:INK,w:w+11,j:3});pen(c,P,k,{b,s:col,w,j:3})};
  c.save();c.translate(x,y);if(i===1?o.face>0:o.face<0)c.scale(-1,1); // the first kid is drawn looking left like the second; both turn to face
  if(i===0)c.scale(-1,1);if(i===2)c.scale(-1,1);
  const m=o.move?Math.sin(t/62):0,m2=o.move?Math.cos(t/62):0,hx=Q.hip[0],hy=Q.hip[1],bob=o.move?-Math.abs(m2)*14:Math.sin(t/420)*3;
  // legs
  L([hx,hy+bob,hx-30+m*34,(hy+bob)*.5,hx-52+m*70,-Math.max(0,m2)*26],COL[i],17);L([hx,hy+bob,hx+22-m*34,(hy+bob)*.5,hx+40-m*70,-Math.max(0,-m2)*26],COL[i],17);
  c.translate(0,bob*k);
  L(Q.spine,COL[i],17);
  const sx=Q.sh[0],sy=Q.sh[1],up=o.scared?-70:0;
  // back arm
  L([sx,sy,sx+50,sy-36+up*.7,sx+92,sy-62+up+m*22],COL[i],15);
  // front arm holds the spiky thing
  const a=o.swing>0?-1.9+3.1*(1-o.swing):-.25+(o.move?m*.12:0),ax=sx-84+(o.swing>0?-18*Math.sin(o.swing*3.1):0),ay=sy-58+up*.4;
  L([sx,sy,sx-34,sy-44+up*.3,ax,ay],COL[i],15);
  // head, cap, face
  c.save();if(o.scared)c.translate(hash(Math.floor(t/50))*5*k,0);
  pen(c,Q.head,k,{b,f:PAPER,s:INK,w:11,c:1,j:3});
  Q.eye.forEach((e,n)=>{pen(c,oval(e[0],e[1],e[2]+(o.scared?4:1),e[3]+(o.scared?5:1)),k,{b,f:'#fff',s:INK,w:6,c:1,j:2});el(c,(e[0]-2)*k,(e[1]+2)*k,e[2]*.55*k,e[3]*.6*k,INK)});
  if(o.scared)pen(c,oval(Q.smile[2],Q.smile[3],13,18),k,{b,f:'#7a1f33',s:INK,w:6,c:1,j:2});else pen(c,Q.smile,k,{b,s:INK,w:8,j:2});
  pen(c,Q.cap,k,{b,f:COL[i],s:INK,w:9,c:1,j:3});c.restore();
  if(!o.empty){c.save();c.translate(ax*k,ay*k);c.rotate(a);c.scale(1.05,1.05);leaf(c,k,b,o.swing>.4);c.restore()}
  c.restore();
}
/* just the face, for the corner of the screen and for arrows */
function face(c,i,x,y,r,t,o){o=o||{};const Q=KID[i],k=r/74,b=o.b||0,cx=[-13,-10,2][i],cy=[-330,-300,-318][i];c.save();c.translate(x,y);if(i===0)c.scale(-1,1);c.translate(-cx*k,-cy*k);
  pen(c,Q.head,k,{b,f:o.dn?'#b9c4b4':PAPER,s:INK,w:11,c:1,j:2});
  if(o.dn)Q.eye.forEach(e=>{pen(c,[e[0]-10,e[1]-12,e[0]+10,e[1]+12],k,{b,s:INK,w:7,j:1});pen(c,[e[0]+10,e[1]-12,e[0]-10,e[1]+12],k,{b,s:INK,w:7,j:1})});
  else Q.eye.forEach(e=>{pen(c,oval(e[0],e[1],e[2]+1,e[3]+1),k,{b,f:'#fff',s:INK,w:6,c:1,j:1});el(c,(e[0]-2)*k,(e[1]+2)*k,e[2]*.55*k,e[3]*.6*k,INK)});
  pen(c,o.dn?Q.smile.map((v,n)=>n%2?2*Q.smile[1]-v:v):Q.smile,k,{b,s:INK,w:8,j:1});pen(c,Q.cap,k,{b,f:COL[i],s:INK,w:9,c:1,j:2});c.restore()}
/* a caught kid is tangled up in the monster's scribble */
const KNOT=[];for(let i=0;i<46;i++){const a=i*2.4,r=60+50*Math.abs(hash(i*7.3))*2;KNOT.push(Math.cos(a)*r,Math.sin(a)*r*.8)}
function knot(c,x,y,h,b){const k=h/300;c.save();c.translate(x,y-h*.32);pen(c,KNOT,k,{b,s:'#0b2c1c',w:20,j:14});pen(c,KNOT,k,{b,s:PEN,w:9,j:14});c.restore()}

/* ---- the warehouse ---- */
function floor(c,s){
  c.fillStyle='#4a4f63';c.fillRect(0,0,W*s,H*s);let q=0;const r=()=>hash(++q)+.5;
  for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){c.fillStyle=(x+y)%4?'rgba(255,255,255,.035)':'rgba(0,0,0,.06)';c.fillRect(x*s,y*s,2*s,2*s)}
  c.strokeStyle='rgba(10,12,22,.35)';c.lineWidth=Math.max(1,.035*s);for(let i=0;i<=W;i+=2){c.beginPath();c.moveTo(i*s,0);c.lineTo(i*s,H*s);c.stroke()}for(let i=0;i<=H;i+=2){c.beginPath();c.moveTo(0,i*s);c.lineTo(W*s,i*s);c.stroke()}
  // yellow walking lines, worn away in places
  c.strokeStyle='rgba(232,190,60,.55)';c.lineWidth=.13*s;c.setLineDash([1.1*s,.32*s]);for(const[a,b,d,e]of[[2.35,2,2.35,22],[17.65,2,17.65,22],[2.5,13.5,17.5,13.5],[2.5,17.5,17.5,17.5],[8.2,1.6,8.2,8],[11.8,1.6,11.8,8]]){c.beginPath();c.moveTo(a*s,b*s);c.lineTo(d*s,e*s);c.stroke()}c.setLineDash([]);
  // puddles, cracks, scraps
  for(let i=0;i<9;i++){const x=(1.5+r()*17)*s,y=(1.5+r()*21)*s;el(c,x,y,(.4+r()*.8)*s,(.2+r()*.3)*s,'rgba(16,20,38,.4)');el(c,x-.1*s,y-.05*s,(.2+r()*.3)*s,.08*s,'rgba(150,170,220,.16)')}
  c.strokeStyle='rgba(8,10,20,.5)';c.lineWidth=Math.max(1,.04*s);for(let i=0;i<14;i++){let x=(1+r()*18)*s,y=(1+r()*22)*s;c.beginPath();c.moveTo(x,y);for(let n=0;n<4;n++){x+=(r()-.5)*1.1*s;y+=(r()-.5)*.9*s;c.lineTo(x,y)}c.stroke()}
  for(let i=0;i<26;i++){c.save();c.translate((1+r()*18)*s,(1+r()*22)*s);c.rotate(r()*6);c.fillStyle=['#8b7a5a','#777d95','#5d6278'][i%3];c.globalAlpha=.5;c.fillRect(0,0,(.12+r()*.2)*s,(.08+r()*.1)*s);c.restore()}
  // soft shadow at the foot of every solid thing
  c.fillStyle='rgba(6,8,18,.34)';for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=at(x,y);if(a!=='.'&&at(x,y+1)==='.')c.fillRect(x*s,(y+1)*s,s,.34*s)}
}
/* one tall thing, drawn into its own picture once: big rectangles of the same letter */
const THING=[];{const seen={};for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=at(x,y);if(a==='.'||seen[x+','+y])continue;let w=1,h=1;if(a!=='B'){while(x+w<W&&at(x+w,y)===a&&!seen[(x+w)+','+y])w++;if(a!=='#'&&a!=='D'||w===1)while(h<9&&y+h<H&&[...Array(w)].every((_,i)=>at(x+i,y+h)===a&&!seen[(x+i)+','+(y+h)]))h++}for(let j=0;j<h;j++)for(let i=0;i<w;i++)seen[(x+i)+','+(y+j)]=1;THING.push({a,x,y,w,h,up:a==='S'?.8:a==='C'?.62:a==='B'?.5:.55,box:a==='B'?Sim.BOX.findIndex(b=>b.x===x+.5&&b.y===y+.5):-1})}}
const CARD=['#b98a55','#a87a48','#c79a63','#8f6a45','#7d8aa8','#a65f4c'];
function thing(q,s,d){ // returns {img,ox,oy}
  const p=.12,cv=document.createElement('canvas');cv.width=Math.ceil((q.w+2*p)*s*d);cv.height=Math.ceil((q.h+q.up+2*p)*s*d);const c=cv.getContext('2d');c.setTransform(d,0,0,d,p*s*d,(p+q.up)*s*d);
  const w=q.w*s,h=q.h*s,u=q.up*s,lw=Math.max(1.5,.055*s);let n=q.x*31+q.y*17;const r=()=>hash(++n)+.5;
  if(q.a==='#'||q.a==='D'){ // brick wall, or a rolling steel door
    const door=q.a==='D';rr(c,0,-u,w,h,0,door?'#5d6070':'#343850');c.fillStyle=door?'#8a5f28':'#272a3f';c.fillRect(0,h-u,w,u);
    if(!door){c.strokeStyle='rgba(8,10,20,.55)';c.lineWidth=Math.max(1,.03*s);for(let j=0;j<3;j++){const y=h-u+j*u/3;c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();for(let i=j%2?.25:.0;i<q.w;i+=.5){c.beginPath();c.moveTo(i*s,y);c.lineTo(i*s,y+u/3);c.stroke()}}}
    else{for(let i=0;i<q.w*3+q.h*3;i++){c.fillStyle=i%2?'#d9a52c':'#1c1e2c';if(q.w>1)c.fillRect(i*w/6,h-u,w/6,u*.3)}c.strokeStyle='rgba(8,10,20,.6)';c.lineWidth=lw*.7;for(let j=1;j<4;j++){c.beginPath();c.moveTo(0,h-u*.7+j*u*.18);c.lineTo(w,h-u*.7+j*u*.18);c.stroke()}if(q.w===1){c.fillStyle='#d9a52c';c.fillRect(w*.3,-u,w*.4,h)}}
  }else if(q.a==='S'){ // racks full of boxes
    rr(c,0,-u,w,h+u,.06*s,'#1d2032');
    for(let y=0;y<q.h;y++)for(let x=0;x<q.w;x++){const g=.07*s;rr(c,x*s+g,y*s-u+g,s*(.62+r()*.28)-g,s*(.66+r()*.24)-g,.05*s,CARD[Math.floor(r()*6)],INK,lw*.8);if(r()>.4){c.fillStyle='rgba(255,240,200,.35)';c.fillRect(x*s+.36*s,y*s-u+g,.09*s,.5*s)}}
    // front: two shelves
    c.fillStyle='#14172a';c.fillRect(0,h-u,w,u);for(let l=0;l<2;l++)for(let x=0;x<q.w*2;x++){if(r()<.2)continue;const bh=u*(.2+r()*.16),y0=h-u+u*(.5*l+.44);rr(c,x*s/2+.05*s,y0-bh,s*(.3+r()*.13),bh,.03*s,CARD[Math.floor(r()*6)],INK,lw*.6)}
    c.fillStyle='#d9682a';for(let l=0;l<2;l++)c.fillRect(0,h-u+u*(.5*l+.43),w,.09*s);c.fillStyle='#2f5f9e';for(let x=0;x<=q.w;x+=2)c.fillRect(Math.min(w-.12*s,x*s),-u,.12*s,h+u);
    rr(c,0,-u,w,h+u,.06*s,null,INK,lw);
  }else if(q.a==='C'){for(let y=0;y<q.h;y++)for(let x=0;x<q.w;x++){const X=x*s,Y=y*s-u;rr(c,X,Y,s,s,.05*s,'#a8763f',INK,lw);c.strokeStyle='#7c5227';c.lineWidth=lw;for(let i=1;i<4;i++){c.beginPath();c.moveTo(X+i*s/4,Y+.06*s);c.lineTo(X+i*s/4,Y+.94*s);c.stroke()}}
    for(let x=0;x<q.w;x++){const X=x*s,Y=h-u;rr(c,X,Y,s,u,.04*s,'#7f5529',INK,lw);c.strokeStyle='#5c3b19';c.lineWidth=.1*s;c.beginPath();c.moveTo(X+.12*s,Y+.1*s);c.lineTo(X+.88*s,Y+u-.1*s);c.stroke();c.strokeRect(X+.09*s,Y+.07*s,s-.18*s,u-.14*s)}}
  return{img:cv,x:q.x-p,y:q.y-q.up-p,w:cv.width/s/d,h:cv.height/s/d};
}
/* a cardboard box you can climb into; i: whose eyes are inside, or -1; shut: squashed for a while */
function box(c,x,y,s,t,i,shake,shut,near){
  c.save();c.translate(x*s,y*s);if(shake)c.rotate(Math.sin(t/28)*.09*shake);const lw=Math.max(1.5,.055*s),w=.94*s,h=.78*s;
  if(shut>0){const k=.45+.55*(1-Math.min(1,shut/3));c.translate(0,.5*s);c.scale(1+(1-k)*.25,k);c.translate(0,-.5*s);c.globalAlpha*=.75}
  if(near){c.shadowColor='#ffe58a';c.shadowBlur=.5*s}
  c.beginPath();c.moveTo(-w/2,-h*.38);c.lineTo(w/2,-h*.38);c.lineTo(w/2,h*.62);c.lineTo(-w/2,h*.62);c.closePath();c.fillStyle='#c9964f';c.fill();c.shadowBlur=0;c.strokeStyle=INK;c.lineWidth=lw;c.lineJoin='round';c.stroke();
  c.fillStyle='rgba(120,74,28,.4)';c.fillRect(-w/2,h*.4,w,h*.22);
  if(i>=0){ // peeking out through the hand hole
    rr(c,-.33*s,-.14*s,.66*s,.3*s,.14*s,'#1a1210',INK,lw*.8);const bl=hash(Math.floor(t/170)+i*5)>.45?.12:1;for(const e of[-.13,.13]){el(c,e*s,.01*s,.095*s,.11*s*bl,'#fff');if(bl===1)el(c,(e+Math.sin(t/600)*.03)*s,.02*s,.045*s,.055*s,INK)}
    c.fillStyle=COL[i];c.beginPath();c.moveTo(-.5*s,-h*.38);c.lineTo(-.36*s,-.62*s);c.lineTo(.36*s,-.62*s);c.lineTo(.5*s,-h*.38);c.closePath();c.fill();c.stroke();
  }else{ // open flaps
    c.fillStyle='#2a1a10';c.beginPath();c.moveTo(-w/2,-h*.38);c.lineTo(-w*.36,-h*.8);c.lineTo(w*.36,-h*.8);c.lineTo(w/2,-h*.38);c.closePath();c.fill();c.stroke();
    c.fillStyle='#dcab63';for(const f of[-1,1]){c.beginPath();c.moveTo(f*w/2,-h*.38);c.lineTo(f*w*.36,-h*.8);c.lineTo(f*w*.66,-h*.98);c.lineTo(f*w*.8,-h*.52);c.closePath();c.fill();c.stroke()}
    c.strokeStyle='rgba(90,52,18,.8)';c.lineWidth=lw;c.lineCap='round';c.beginPath();c.moveTo(-.13*s,h*.3);c.lineTo(-.13*s,h*.02);c.lineTo(-.22*s,h*.12);c.moveTo(-.13*s,h*.02);c.lineTo(-.04*s,h*.12);c.moveTo(.16*s,h*.3);c.lineTo(.16*s,h*.02);c.lineTo(.07*s,h*.12);c.moveTo(.16*s,h*.02);c.lineTo(.25*s,h*.12);c.stroke();
  }
  c.restore();
}
function coin(c,x,y,s,t,id){const q=Math.abs(Math.cos(t/330+id)),b=Math.sin(t/260+id)*.05*s;el(c,x,y+.22*s,.2*s,.07*s,'rgba(6,8,18,.4)');el(c,x,y+b,Math.max(.05,.23*q)*s,.23*s,'#ffcf3a','#7a4d00',Math.max(1.5,.055*s));if(q>.35)el(c,x,y+b,.11*q*s,.12*s,null,'#fff0a8',Math.max(1,.04*s))}
function heart(c,x,y,r,f,st,lw){c.beginPath();c.moveTo(x,y+r*.9);c.bezierCurveTo(x-r*1.5,y-r*.1,x-r*.8,y-r*1.1,x,y-r*.35);c.bezierCurveTo(x+r*.8,y-r*1.1,x+r*1.5,y-r*.1,x,y+r*.9);c.closePath();if(f){c.fillStyle=f;c.fill()}if(st){c.strokeStyle=st;c.lineWidth=lw;c.lineJoin='round';c.stroke()}}
/* speech bubbles from the drawing */
const LET={A:[[0,1,.45,0,.9,1],[.2,.62,.72,.62]],H:[[0,0,0,1],[.8,0,.8,1],[0,.5,.8,.5]]};
function ahh(c,x,y,z,b){c.save();c.translate(x,y);pen(c,[-1.7*z,-.9*z,0,-1.35*z,1.7*z,-.9*z,1.9*z,.1*z,1.2*z,.95*z,-.2*z,1*z,-.7*z,1.6*z,-.75*z,.95*z,-1.8*z,.3*z],1,{b,f:PAPER,s:INK,w:z*.16,c:1,j:z*.08});['A','H','H'].forEach((l,i)=>LET[l].forEach(p=>pen(c,p.map((v,n)=>n%2?(v-.62)*z*1.02:(v-1.6+i*1.2)*z*.8),1,{b,s:INK,w:z*.2,j:z*.08,l:1})));c.restore()}
function growl(c,x,y,z,b){c.save();c.translate(x,y);pen(c,[-1.5*z,-.6*z,0,-1*z,1.4*z,-.7*z,1.6*z,.1*z,1*z,.7*z,-.3*z,.8*z,-1.5*z,.5*z],1,{b,f:'#123',s:PEN,w:z*.13,c:1,j:z*.1});const P=[-1*z,-.3*z,-1.05*z,.25*z,-.7*z,.2*z];for(let i=0;i<13;i++)P.push((-.55+i*.12)*z,(i%2?.42:-.5)*z);pen(c,P,1,{b,s:PEN,w:z*.16,j:z*.12});c.restore()}
root.Art={INK,PEN,COL,DEEP,PAPER,TAU,hash,pen,el,rr,monster,eyeglow,kid,face,knot,floor,THING,thing,box,coin,heart,ahh,growl,leaf};
})(window);
