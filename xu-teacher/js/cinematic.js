import { interaction as state, resetInteraction } from './interaction.js';
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
let W=0,H=0,dpr=1,scale=1,ox=0,oy=0,elapsed=0,paused=false,last=0;
const sky=document.createElement('canvas'),skyCtx=sky.getContext('2d');
const aurora=document.createElement('canvas');
let seed=91823;function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const tau=Math.PI*2, clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x)}, step=(a,b,t)=>smooth((t-a)/(b-a));
const stars=Array.from({length:360},()=>[random()*1000,random()*560,.35+random()*1.1,random()*tau]);
const dust=Array.from({length:36000},(_,i)=>{
 const y=random(), angle=random()*tau, radius=(1-y)*150*(.74+random()*.29);
 return {y,angle,radius,phase:random()*tau,delay:random()*.75,shade:Math.floor(random()*5),size:.48+random()*1.15,seed:random()};
});
const ribbon=Array.from({length:7200},()=>{
 const y=random(),angle=y*tau*5.1+(random()-.5)*.13, radius=(1-y)*157+(random()-.5)*4;
 return {y,angle,radius,phase:random()*tau,size:.65+random()*1.45,delay:random()*.25,shade:random()<.5?3:4};
});
const heart=Array.from({length:1900},()=>{
 const a=random()*tau, k=.9+random()*.13;
 return [16*Math.pow(Math.sin(a),3)*k,(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*k,random()*tau];
});
function hash(v){let q=Math.sin(v)*43758.5453;return q-Math.floor(q)}
const heartOutline=Array.from({length:192},(_,i)=>heartPoint(i*tau/192));
function insideHeart(x,y){
 let inside=false;
 for(let i=0,j=heartOutline.length-1;i<heartOutline.length;j=i++){
  const [xi,yi]=heartOutline[i],[xj,yj]=heartOutline[j];
  if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
 }
 return inside;
}
function sampleHeart(p){
 const seed=p.phase*127.1+p.y*311.7;
 if(hash(seed*2.3)<.2)return heartPoint(hash(seed*3.1)*tau,.98+.02*hash(seed*8.7));
 for(let k=0;k<60;k++){
  const x=(hash(seed+k*19.37)*2-1)*16, y=hash(seed*1.71+k*33.91)*29-17;
  if(insideHeart(x,y))return [x,y];
 }
 return [0,-2];
}
function heartPoint(a, radius=1){
 return [16*Math.pow(Math.sin(a),3)*radius,
  (13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*radius];
}
const snowfall=Array.from({length:220},()=>({x:random(),y:random(),size:.6+random()*2.1,speed:.012+random()*.038,phase:random()*tau}));
function drawSnow(t){
 ctx.save();
 for(const flake of snowfall){
  const x=((flake.x+Math.sin(t*.55+flake.phase)*.018+t*.002)%1)*W;
  const y=((flake.y+t*flake.speed)%1)*H;
  ctx.globalAlpha=.22+flake.size*.17;
  ctx.fillStyle='#e6f4ff';ctx.beginPath();ctx.arc(x,y,flake.size,0,tau);ctx.fill();
  if(flake.size>2.48){ctx.strokeStyle='#e1f5ff';ctx.lineWidth=.65;ctx.beginPath();
   for(let k=0;k<3;k++){let a=k*Math.PI/3+t*.08,dx=Math.cos(a)*flake.size*1.8,dy=Math.sin(a)*flake.size*1.8;ctx.moveTo(x-dx,y-dy);ctx.lineTo(x+dx,y+dy)}ctx.stroke()}
 }
 ctx.restore();
}
const colors=['#416da8','#69b9e8','#a4e7ff','#c4b7ff','#f1eeff'];
const glow=document.createElement('canvas');glow.width=64;glow.height=64;let gg=glow.getContext('2d'),grad=gg.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'rgba(241,252,255,1)');grad.addColorStop(.12,'rgba(165,226,255,.85)');grad.addColorStop(.4,'rgba(102,173,255,.23)');grad.addColorStop(1,'rgba(128,138,255,0)');gg.fillStyle=grad;gg.fillRect(0,0,64,64);
function halo(x,y,r,alpha){ctx.globalAlpha=alpha;ctx.drawImage(glow,x-r,y-r,r*2,r*2);ctx.globalAlpha=1}
// Fireworks are drawn behind the tree and heart in screen coordinates.
const firePalette=[
 [139,216,255],[159,177,255],[255,154,215],[176,150,255],[205,245,255]
];
const fireSprites=firePalette.map(([r,g,b])=>{
 const c=document.createElement('canvas');c.width=c.height=48;const g2=c.getContext('2d');
 const q=g2.createRadialGradient(24,24,0,24,24,24);
 q.addColorStop(0,'rgba(242,250,255,1)');q.addColorStop(.12,`rgba(${r},${g},${b},.95)`);
 q.addColorStop(.4,`rgba(${r},${g},${b},.28)`);q.addColorStop(1,`rgba(${r},${g},${b},0)`);
 g2.fillStyle=q;g2.fillRect(0,0,48,48);return c;
});
const fireCues=[
 [10.8,.19,.24,0],[12.5,.81,.22,1],[14.4,.13,.43,2],
 [16.4,.86,.43,0],[18.5,.31,.15,3],[20.5,.72,.16,4]
];
const fireSeeds=fireCues.map((cue,j)=>{
 let rs=9421+j*813;const r=()=>{rs=(Math.imul(rs,1664525)+1013904223)>>>0;return rs/4294967296};
 return Array.from({length:230},(_,i)=>{
  const a=i*2.399963+r()*.1,z=r()*2-1,flat=Math.sqrt(1-z*z);
  const ring=j%3===1, speed=.64+r()*.36;
  return {vx:Math.cos(a)*(ring?1:flat)*speed,vy:Math.sin(a)*(ring?.65:flat)*speed,
   drag:.65+r()*.55,gravity:.11+r()*.13,life:2.5+r()*1.45,
   phase:r()*tau,size:.7+r()*1.4,ink:(cue[3]+(r()<.18?1:0))%firePalette.length};
 });
});
function drawFireworks(t){
 if(t<9.4)return;
 const cycle=12;
 for(let j=0;j<fireCues.length;j++){
  const [cue,fx,fy,ink]=fireCues[j];
  let age=t-cue;
  if(age<0)continue;
  age%=cycle;
  if(age>4.2)continue;
  const x=fx*W,y=fy*H,rad=Math.min(W,H)*(.17+(j%3)*.025);
  if(age<.48){
   const u=age/.48,py=y+(1-u)*(H*.67-y),px=x+Math.sin(u*Math.PI)*W*.012;
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(let k=0;k<14;k++){let v=Math.max(0,u-k*.012),yy=y+(1-v)*(H*.67-y);
    ctx.globalAlpha=(1-k/14)*.7;ctx.drawImage(fireSprites[ink],px-4,yy-4,8,8)}
   ctx.restore();continue;
  }
  const a=age-.48;
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(const p of fireSeeds[j]){
   const u=a/p.life;if(u>=1)continue;
   const fade=(1-smooth((u-.36)/.64))*(.73+.27*Math.sin(p.phase+a*8));
   const pos=(time)=>{const d=-Math.expm1(-p.drag*time)/p.drag;
    return [x+rad*p.vx*d*1.6,y+rad*(p.vy*d*1.6+p.gravity*time*time)]};
   const [px,py]=pos(a),[tx,ty]=pos(Math.max(0,a-.17));
   const col=firePalette[p.ink];
   ctx.globalAlpha=fade*.72;ctx.strokeStyle=`rgb(${col.join(',')})`;ctx.lineWidth=Math.max(.5,p.size*.62);
   ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(px,py);ctx.stroke();
   ctx.globalAlpha=fade*.85;let sz=p.size*5;
   ctx.drawImage(fireSprites[p.ink],px-sz/2,py-sz/2,sz,sz);
  }
  if(a<.22){ctx.globalAlpha=(1-a/.22)*.8;ctx.drawImage(fireSprites[ink],x-rad*.22,y-rad*.22,rad*.44,rad*.44)}
  ctx.restore();
 }
}


// Draw a moving collage of edge-to-edge photos.
const wallLayer=document.createElement('canvas');
const wallMask=document.createElement('canvas');
let maskW=0,maskH=0;
function prepareWall(){
 if(maskW!==W||maskH!==H){
  maskW=W;maskH=H;wallLayer.width=wallMask.width=W;wallLayer.height=wallMask.height=H;
  const g=wallMask.getContext('2d');
  const mask=g.createRadialGradient(W*.5,H*.47,Math.min(W,H)*.08,W*.5,H*.47,Math.max(W,H)*.72);
  mask.addColorStop(0,'rgba(255,255,255,.03)');mask.addColorStop(.27,'rgba(255,255,255,.22)');
  mask.addColorStop(.6,'rgba(255,255,255,.8)');mask.addColorStop(1,'white');
  g.fillStyle=mask;g.fillRect(0,0,W,H);
 }
}
function drawWall(t){
 if(!state.wallPhotos.length)return;
 prepareWall();
 const g=wallLayer.getContext('2d'),mobile=W/H<1.05;
 const base=mobile?Math.max(112,W*.34):Math.max(150,Math.min(230,W*.17));
 g.clearRect(0,0,W,H);
 for(let row=0,y=-base*.38;y<H;row++){
  const w=base*[1,.78,1.14,.9][row%4],h=base*[.65,.72,.61,.7][row%4],pitch=w-3;
  const travel=t*(5+row%3*1.5)*(row%2?1:-1)+row*pitch*1.73;
  const first=Math.floor((-w-travel)/pitch);
  for(let k=first;;k++){
   const x=travel+k*pitch;if(x>W)break;
   const n=state.wallPhotos.length,idx=((k+row*7)%n+n)%n,img=state.wallPhotos[idx];
   const box=(w+4)/(h+5),ar=img.width/img.height;
   let sw=img.width,sh=img.height,sx=0,sy=0;
   if(ar>box){sw=sh*box;sx=(img.width-sw)/2}else{sh=sw/box;sy=(img.height-sh)/2}
   const offset=Math.sin(k*2.31+row)*2;
   g.drawImage(img,sx,sy,sw,sh,x,y+offset,w+4,h+5);
  }
  y+=h-2;
 }
 g.globalCompositeOperation='source-atop';g.fillStyle='rgba(56,91,151,.2)';g.fillRect(0,0,W,H);
 g.globalCompositeOperation='destination-in';g.drawImage(wallMask,0,0);g.globalCompositeOperation='source-over';
 ctx.save();ctx.globalAlpha=.25;ctx.drawImage(wallLayer,0,0);ctx.restore();
}
function paintAurora(){
 const w=aurora.width=360,h=aurora.height=220,g=aurora.getContext('2d'),im=g.createImageData(w,h);
 const bands=[[.36,.15,[65,213,221]],[.49,.12,[123,108,241]],[.57,.16,[79,147,248]]];
 for(let x=0;x<w;x++)for(let y=0;y<h;y++){
  const u=x/w,v=y/h;let R=0,G=0,B=0,A=0;
  for(let j=0;j<bands.length;j++){
   const [base,amp,col]=bands[j],curve=base+amp*Math.sin(u*6.1+j*.8)+.035*Math.sin(u*15+j);
   const d=(v-curve)/(.025+.06*(1-u)),rays=.64+.18*Math.sin(u*140+j*5)+.18*Math.sin(u*71+j);
   const a=Math.exp(-d*d)*rays*(.15+.85*Math.sin(Math.PI*u)**2)*.48;
   R+=col[0]*a;G+=col[1]*a;B+=col[2]*a;A+=a;
  }
  const i=(y*w+x)*4;im.data[i]=A?R/A:0;im.data[i+1]=A?G/A:0;im.data[i+2]=A?B/A:0;im.data[i+3]=Math.min(105,A*150);
 }
 g.putImageData(im,0,0);
}
paintAurora();
function paintSky(){
 sky.width=W;sky.height=H;const g=skyCtx;
 let bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#071224');bg.addColorStop(.47,'#172246');bg.addColorStop(1,'#080c24');g.fillStyle=bg;g.fillRect(0,0,W,H);
 const nebula=(x,y,r,stops)=>{let q=g.createRadialGradient(x,y,0,x,y,r);stops.forEach(([n,c])=>q.addColorStop(n,c));g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)};
 nebula(W*.72,H*.34,Math.max(W,H)*.52,[[0,'#65458c55'],[.48,'#42397535'],[1,'#22245a00']]);
 nebula(W*.26,H*.67,Math.max(W,H)*.43,[[0,'#246b814d'],[.55,'#1d466333'],[1,'#14264100']]);
 let ss=81473;const r=()=>{ss=(ss*1664525+1013904223)>>>0;return ss/4294967296};
 for(let i=0;i<Math.min(3600,Math.floor(W*H/220));i++){
  let x=r()*W,y=r()*H,sz=.35+r()*1.15;
  g.globalAlpha=.22+r()*.65;g.fillStyle=r()<.3?'#b8d9ff':r()<.5?'#dfc8ff':'#f5e6c7';g.fillRect(x,y,sz,sz);
 }
 g.globalAlpha=1;
 for(let i=0;i<32;i++){let x=r()*W,y=r()*H,rad=1+r()*2;let q=g.createRadialGradient(x,y,0,x,y,rad*4);q.addColorStop(0,'#e9eeffcc');q.addColorStop(1,'#a3c5ff00');g.fillStyle=q;g.fillRect(x-rad*4,y-rad*4,rad*8,rad*8)}
}
function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=W*dpr;canvas.height=H*dpr;paintSky();
 const mobile=W/H<1.05;scale=mobile?Math.min(W/380,H/670):Math.min(W/1000,H/560);
 ox=(W-1000*scale)/2;oy=mobile?H*.04:(H-560*scale)/2;
}
addEventListener('resize',resize);resize();
const frost=Array.from({length:1250},()=>{const a=random()*tau,r=Math.sqrt(random());return [Math.cos(a)*r*182,Math.sin(a)*r*15,.35+random()*.9,random()]});
function snowGround(t){
 const a=step(.4,2.5,t);if(!a)return;
 ctx.save();ctx.globalAlpha=a;ctx.translate(500,511);ctx.scale(1,.13);
 const g=ctx.createRadialGradient(0,0,0,0,0,195);
 g.addColorStop(0,'rgba(178,220,255,.55)');g.addColorStop(.44,'rgba(125,174,239,.26)');g.addColorStop(1,'rgba(103,150,255,0)');
 ctx.fillStyle=g;ctx.fillRect(-195,-195,390,390);ctx.restore();
 for(const [x,y,z,k] of frost){ctx.globalAlpha=a*(.2+.5*k);ctx.fillStyle=k>.7?'#dcefff':'#86b9e9';ctx.fillRect(500+x,511+y,z,z)}ctx.globalAlpha=1;
}
function gift(x,y,alpha){ctx.save();ctx.globalAlpha=alpha;halo(x,y+12,34,.7*alpha);ctx.fillStyle='#a7c9ed';ctx.fillRect(x-12,y-9,24,20);ctx.fillStyle='#e7f5ff';ctx.fillRect(x-14,y-12,28,5);ctx.fillStyle='#8578c7';ctx.fillRect(x-2,y-12,4,23);ctx.strokeStyle='#b9dbff';ctx.lineWidth=1.8;ctx.beginPath();ctx.ellipse(x-5,y-15,6,3,-.45,0,tau);ctx.ellipse(x+5,y-15,6,3,.45,0,tau);ctx.stroke();ctx.restore()}
function drawTree(t){
 const turn=Math.sin(t*.16)*.15+state.rotation;
 // Each grain starts near the gift, spirals upward, then settles into the cone.
 function plot(p,isRibbon){
  let start=isRibbon?5.4+p.y*3.8:1.2+p.y*4.6+p.delay;
  let f=step(start,start+(isRibbon?2.3:3.2),t);if(f<=0)return;
  const y=p.y, a=p.angle+turn+(1-f)*tau*1.5;
  let r=p.radius*(.18+.82*f)+(1-f)*22;
  let x=500+Math.cos(a)*r, depth=Math.sin(a)*r;
  let yy=477-y*380*f + (1-f)*Math.sin(p.phase)*12 + depth*.14 + (isRibbon ? Math.sin(p.phase)*2.8*f : 0);
  const spread=state.scatter;
  if(spread>0){
   if(!p.heart) p.heart=sampleHeart(p);
   const [hx,hy]=p.heart;
   const pulse=1+.025*Math.sin(t*2.4);
   const hx2=500+hx*9.4*pulse+Math.sin(state.rotation)*Math.cos(p.phase*5)*9;
   const hy2=270-hy*9.4*pulse;
   x+=(hx2-x)*spread;yy+=(hy2-yy)*spread;
  }
  const tw=.68+.32*Math.sin(t*2.1+p.phase);
  let size=p.size*(.8+.2*tw)*(1+depth/700);
  ctx.globalAlpha=clamp(f*(.62+.38*tw));
  const shade=isRibbon?p.shade:(p.shade===3&&y>.35?3:p.shade);
  ctx.fillStyle=colors[shade];ctx.fillRect(x,yy,size,size);
  if(p.seed>.91&&!isRibbon&&Math.sin(t*2.8+p.phase)>.88){ctx.fillStyle='#f2fbff';ctx.fillRect(x-.8,yy-.8,size+1.6,size+1.6)}
 }
 for(let p of dust)plot(p,false);
 for(let p of ribbon)plot(p,true);
 ctx.globalAlpha=1;
 const glowOn=step(8,12,t)*(1-state.scatter);
 if(glowOn)for(let i=0;i<150;i++){let p=ribbon[i*47],a=p.angle+turn,r=p.radius,visible=step(5.4+p.y*3.8,7.7+p.y*3.8,t);if(visible)halo(500+Math.cos(a)*r,477-p.y*380+Math.sin(a)*r*.14,9+3*Math.sin(t*2+p.phase),glowOn*visible*.36)}
 const h=step(10.3,13.1,t)*(1-state.scatter);
 if(h){ctx.fillStyle='#d8f3ff';for(let i=0;i<heart.length*h;i++){let [x,y,p]=heart[i];ctx.globalAlpha=h*(.55+.4*Math.sin(t*2+p));ctx.fillRect(500+x*.85,77-y*.85,.9,.9)}ctx.globalAlpha=1;halo(500,76,17,h*.4)}
}
const lines=['// Christmas Eve','const tree = new Pine();','','const light = gift.open();','await light.spiral();','const dust = light.scatter();','await dust.gather();','','tree.formFrom(dust);','','await dust.trace(ribbon);','tree.tip = heart(dust);','write("Merry Christmas");'];
function typeCode(t){
 const full=lines.join('\n'),n=Math.floor(clamp((t-.2)/13.2)*full.length),part=full.slice(0,n).split('\n');
 ctx.font='10px Consolas, monospace';ctx.textAlign='left';ctx.fillStyle='#8eaacb';ctx.fillText('noel.js',26,56);ctx.fillStyle='#394c69';ctx.fillRect(26,64,150,1);
 part.forEach((l,i)=>{ctx.fillStyle='#526b87';ctx.fillText(String(i+1).padStart(2,' '),26,85+i*15);ctx.fillStyle='#b1cae7';ctx.fillText(l,49,85+i*15)});
 if(Math.floor(t*2)%2===0){let l=part[part.length-1];ctx.fillStyle='#b8e7ff';ctx.fillRect(49+ctx.measureText(l).width,76+(part.length-1)*15,1,11)}
}

const glyphCache=new Map();
const wish='徐老师，圣诞快乐';
function wishSpec(mobile){return mobile?
 {x:500,y:550,font:'32px Georgia, "Microsoft YaHei", serif',align:'center'}:
 {x:715,y:226,font:'25px Georgia, "Microsoft YaHei", serif',align:'left'}}
function glyphParticles(mobile){
 const key=mobile?'mobile':'desktop';if(glyphCache.has(key))return glyphCache.get(key);
 const spec=wishSpec(mobile),c=document.createElement('canvas');c.width=440;c.height=84;
 const g=c.getContext('2d');g.font=spec.font;g.textAlign='left';g.fillStyle='#fff';g.fillText(wish,4,55);
 const data=g.getImageData(0,0,c.width,c.height).data,width=g.measureText(wish).width;
 const left=spec.x-(mobile?width/2:0),particles=[];
 let seed=8191;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let y=2;y<c.height;y+=2)for(let x=2;x<c.width;x+=2){
  if(data[(y*c.width+x)*4+3]<95)continue;
  const sy=110+rnd()*350,rad=(1-(477-sy)/380)*145;
  particles.push({x:left+x-4,y:spec.y+y-55,sx:500+(rnd()*2-1)*Math.max(10,rad),sy,
   bend:(rnd()-.5)*110,delay:rnd()*.95,size:.65+rnd()*1.05,tint:Math.floor(rnd()*3)});
 }
 glyphCache.set(key,particles);return particles;
}
function drawWish(t,mobile){
 const start=12,finish=16.7;if(t<start)return;
 const spec=wishSpec(mobile),arr=glyphParticles(mobile),solid=step(15.1,16.7,t);
 if(solid<1){
  ctx.save();ctx.globalCompositeOperation='lighter';
  const inks=['#b2e6ff','#c6c2ff','#effaff'];
  for(const p of arr){
   const u=clamp((t-start-p.delay)/2.65);if(u<=0)continue;
   const f=smooth(u),arc=Math.sin(Math.PI*f);
   const x=p.sx+(p.x-p.sx)*f,y=p.sy+(p.y-p.sy)*f+p.bend*arc;
   const prev=Math.max(0,f-.035),tx=p.sx+(p.x-p.sx)*prev,ty=p.sy+(p.y-p.sy)*prev+p.bend*Math.sin(Math.PI*prev);
   ctx.globalAlpha=clamp(u*5)*(1-solid)*(.72+.28*Math.sin(p.x*2+t*5));
   ctx.strokeStyle=ctx.fillStyle=inks[p.tint];ctx.lineWidth=p.size;
   ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(x,y);ctx.stroke();
   ctx.fillRect(x-p.size/2,y-p.size/2,p.size,p.size);
  }
  ctx.restore();
 }
 if(solid>0){
  ctx.save();ctx.globalAlpha=solid;ctx.font=spec.font;ctx.textAlign=spec.align;
  ctx.shadowColor='#8fcfff';ctx.shadowBlur=12*(1-step(16.7,18.5,t))+3;
  ctx.fillStyle='#e1f3ff';ctx.fillText(wish,spec.x,spec.y);ctx.restore();
 }
}

function greeting(t,mobile){let a=step(15.5,17.6,t);if(!a)return;ctx.save();ctx.globalAlpha=a;ctx.textAlign='left';
 if(mobile){ctx.textAlign='center';ctx.fillStyle='#d5edff';ctx.font='32px Georgia, serif';ctx.font='italic 16px Georgia, serif';ctx.fillStyle='#b9baff';ctx.fillText('Merry Christmas',500,579)}
 else{ctx.fillStyle='#dfecff';ctx.font='italic 31px Georgia, serif';ctx.fillText('Merry Christmas',715,182);ctx.font='25px Georgia, "Microsoft YaHei", serif';ctx.font='16px "Microsoft YaHei", serif';ctx.fillStyle='#bcd2ef';['愿冬日温暖，','愿喜悦与美好常伴。','祝您平安顺遂，岁岁欢喜。'].forEach((s,i)=>ctx.fillText(s,715,270+i*30))}
 ctx.restore()}

let hitBoxes=[];
window.photoHit=(x,y)=>{for(let i=hitBoxes.length-1;i>=0;i--){const b=hitBoxes[i];if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return b.i}return -1};
function card(img,x,y,w,h,alpha,i){
 ctx.save();ctx.globalAlpha=alpha;
 ctx.beginPath();ctx.roundRect(x,y,w,h,3);ctx.clip();
 const ar=img.width/img.height,box=w/h;let sw=img.width,sh=img.height,sx=0,sy=0;
 if(ar>box){sw=sh*box;sx=(img.width-sw)/2}else{sh=sw/box;sy=(img.height-sh)/2}
 ctx.drawImage(img,sx,sy,sw,sh,x,y,w,h);
 const m=ctx.getTransform(),corners=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([a,b])=>new DOMPoint(a,b).matrixTransform(m));
 const xs=corners.map(p=>p.x/dpr),ys=corners.map(p=>p.y/dpr),left=Math.min(...xs),top=Math.min(...ys);
 hitBoxes.push({i,x:left,y:top,w:Math.max(...xs)-left,h:Math.max(...ys)-top});ctx.restore();
}
// Fixed positions on the cone, scattered in height and around its circumference.
const photoAnchors=[[.74,2.15],[.31,.48],[.57,1.10],[.17,2.62],[.43,4.45],[.66,5.63]];
function photoAnchor(i){
 if(i<photoAnchors.length)return photoAnchors[i];
 const rnd=hash(i*13.71+4.2);
 return [.14+.65*rnd,i*2.399963+hash(i*8.3)*.45];
}
function drawPhotos(t,pass){
 const reveal=step(9,12,t),n=Math.min(24,state.photos.length);
 if(!reveal||!n||state.scatter>.98)return;
 // Use the same rotation as the tree particles, including full drag rotations.
 const turn=Math.sin(t*.16)*.15+state.rotation;
 const list=state.photos.slice(0,n).map((img,i)=>{
  const [level,angle]=photoAnchor(i),a=angle+turn;
  const r=(1-level)*150+9,z=Math.sin(a)*r;
  const perspective=620/(620-z),x=500+Math.cos(a)*r;
  const py=477-level*380+z*.14;
  const width=49+(1-level)*14;
  const height=width*Math.min(1.22,Math.max(.67,img.height/img.width));
  // A tangent to the cone turns the photo edge-on at the sides.
  const facing=Math.sin(a)>=0?1:-1;
  const dx=(.52+.48*Math.abs(Math.sin(a)))*perspective,dy=-Math.cos(a)*facing*.10*perspective;
  return {img,i,x,y:py,z,w:width,h:height,dx,dy,sy:perspective};
 }).sort((a,b)=>a.z-b.z);
 for(const p of list){
  if((p.z<0?'back':'front')!==pass)continue;
  if(Math.abs(p.dx)<.035)continue;
  ctx.save();ctx.translate(p.x,p.y);ctx.transform(p.dx,p.dy,0,p.sy,0,0);
  card(p.img,-p.w/2,-p.h/2,p.w,p.h,reveal*(1-state.scatter)*(p.z<0?.78:1),p.i);
  ctx.restore();
 }
}
function drawPhotoFocus(){
 if(state.mode!=='focus'||!state.photos[state.focus])return;
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 const shade=ctx.createRadialGradient(W/2,H*.46,0,W/2,H*.46,Math.max(W,H)*.75);
 shade.addColorStop(0,'rgba(4,12,28,.15)');shade.addColorStop(1,'rgba(4,12,28,.4)');
 ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);ctx.restore();ctx.save();
 const img=state.photos[state.focus];let w=210,h=w*img.height/img.width;if(h>230){h=230;w=h*img.width/img.height}
 card(img,500-w/2,280-h/2,w,h,1,state.focus);ctx.restore();
}

function frame(now){let dt=last?Math.min(.05,(now-last)/1000):0;last=now;if(!paused)elapsed+=dt;const t=elapsed;state.scatter+=((state.mode==='scatter'?1:0)-state.scatter)*(1-Math.exp(-2.5*dt));
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.drawImage(sky,0,0,W,H);drawWall(t);
 ctx.save();ctx.globalAlpha=.8+.16*Math.sin(t*.36);ctx.drawImage(aurora,-W*.08+Math.sin(t*.19)*W*.025,-H*.1,W*1.16,H*.87);ctx.restore();
 drawSnow(t);drawFireworks(t);
 const mobile=W/H<1.05;ctx.save();ctx.translate(mobile?W/2:ox+500*scale,mobile?oy:oy);ctx.scale(scale,scale);ctx.translate(-500,0);
 for(let [x,y,s,p] of stars){ctx.globalAlpha=.2+.2*(1+Math.sin(t*.6+p));ctx.fillStyle='#a6caff';ctx.fillRect(x,y,s,s)}ctx.globalAlpha=1;
 snowGround(t);
 const base=step(.4,2.5,t);if(base){halo(500,490,60,base*.65);ctx.save();ctx.translate(500,492);ctx.scale(1,.16);halo(0,0,94,base*.75);ctx.restore()}
 ctx.save();ctx.translate(500,280);ctx.scale(state.zoom,state.zoom);ctx.translate(-500,-280);hitBoxes=[];drawPhotos(t,'back');drawTree(t);drawPhotos(t,'front');drawPhotoFocus();gift(500,505,1-step(11,15,t)*.45);ctx.restore();
 if(!mobile)typeCode(t);drawWish(t,mobile);greeting(t,mobile);
 ctx.restore();requestAnimationFrame(frame)
}
document.querySelector('#replay').onclick=()=>{elapsed=0;paused=false;resetInteraction();document.querySelector('#pause').textContent='暂停'};
document.querySelector('#pause').onclick=e=>{paused=!paused;e.currentTarget.textContent=paused?'继续':'暂停'};
requestAnimationFrame(frame);




