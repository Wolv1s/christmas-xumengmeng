export const interaction={rotation:0,zoom:1,mode:'tree',scatter:0,focus:-1,photos:[],wallPhotos:[],gesture:false};
const video=document.querySelector('video'),panel=document.querySelector('#camera-panel'),status=document.querySelector('#status'),camera=document.querySelector('#camera');
let stream=null,landmarker=null,raf=0,lastVideo=-1,drag=null,canvas=document.querySelector('canvas'),lastPinch=false;
export function resetInteraction(){interaction.mode='tree';interaction.scatter=0;interaction.rotation=0;interaction.zoom=1;interaction.focus=-1}
document.querySelector('#tree').onclick=()=>{interaction.mode='tree';interaction.focus=-1};
document.querySelector('#scatter').onclick=()=>{interaction.mode='scatter';interaction.focus=-1};
async function loadSelection(e,field,limit){
 const files=Array.from(e.target.files||[]).filter(f=>f.type.startsWith('image/')).slice(0,Math.max(0,limit-interaction[field].length));e.target.value='';
 if(!files.length)return;
 const images=[];
 for(const file of files){try{images.push(await createImageBitmap(file,{resizeWidth:field==='wallPhotos'?320:640,resizeQuality:'medium'}))}catch{}}
 if(images.length){
  const room=Math.max(0,limit-interaction[field].length);
  interaction[field].push(...images.slice(0,room));images.slice(room).forEach(img=>img.close());
  interaction.wallRevision=(interaction.wallRevision||0)+1;updateCounts();
 }
}
function updateCounts(){
 document.querySelector('#tree-count').textContent=interaction.photos.length;
 document.querySelector('#wall-count').textContent=interaction.wallPhotos.length;
}
document.querySelector('#photos')?.addEventListener('change',e=>loadSelection(e,'photos',24));
document.querySelector('#wall-photos')?.addEventListener('change',e=>loadSelection(e,'wallPhotos',200));
document.querySelector('#clear-photos')?.addEventListener('click',()=>{
 for(const field of ['photos','wallPhotos']){interaction[field].forEach(img=>img.close?.());interaction[field]=[]}
 interaction.wallRevision=(interaction.wallRevision||0)+1;updateCounts();
});
const pointers=new Map();let pinchDistance=0,wasPinch=false;
function distance(){const [a,b]=[...pointers.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0}
canvas.addEventListener('pointerdown',e=>{
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 canvas.setPointerCapture(e.pointerId);
 if(pointers.size===1){drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};wasPinch=false}
 else {wasPinch=true;pinchDistance=distance();drag=null}
});
canvas.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId))return;
 const prev=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size>=2){let d=distance();if(pinchDistance>0&&d>0)interaction.zoom=Math.max(.65,Math.min(1.6,interaction.zoom*d/pinchDistance));pinchDistance=d;return}
 if(!drag||wasPinch)return;
 interaction.rotation+=(e.clientX-prev.x)*.012;drag.x=e.clientX;drag.y=e.clientY;
 if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>5)drag.moved=true;
});
function release(e,cancelled){
 if(!cancelled&&pointers.has(e.pointerId)&&drag&&!drag.moved&&!wasPinch&&interaction.photos.length&&window.photoHit){
  interaction.focus=window.photoHit(e.clientX,e.clientY);
  interaction.mode=interaction.focus>=0?'focus':'tree';
 }
 pointers.delete(e.pointerId);drag=null;pinchDistance=0;
 if(pointers.size===0)wasPinch=false;
}
canvas.addEventListener('pointerup',e=>release(e,false));
canvas.addEventListener('pointercancel',e=>release(e,true));
canvas.addEventListener('wheel',e=>{e.preventDefault();interaction.zoom=Math.max(.65,Math.min(1.6,interaction.zoom*Math.exp(-e.deltaY*.001)))},{passive:false});
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.target instanceof HTMLInputElement)return;if(e.key.toLowerCase()==='t'){interaction.mode='tree';interaction.focus=-1}if(e.key.toLowerCase()==='s'){interaction.mode='scatter';interaction.focus=-1}if(e.key==='Escape'){interaction.focus=-1;interaction.mode='tree'}});
function stop(){interaction.gesture=false;cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;landmarker?.close();landmarker=null;panel.hidden=true;camera.textContent='开启手势';lastVideo=-1;lastPinch=false}
camera.onclick=async()=>{if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){camera.textContent='手势需 HTTPS';setTimeout(()=>camera.textContent='开启手势',3000);return}if(interaction.gesture){stop();return}camera.disabled=true;camera.textContent='加载中…';
 try{
  stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480}},audio:false});
  const {FilesetResolver,HandLandmarker}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/+esm');
  const vision=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm');
  landmarker=await HandLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'},runningMode:'VIDEO',numHands:1});
  video.srcObject=stream;await video.play();interaction.gesture=true;panel.hidden=false;camera.textContent='关闭手势';predict();
 }catch(err){stop();camera.textContent='手势不可用';setTimeout(()=>{if(!interaction.gesture)camera.textContent='开启手势'},2500)}finally{camera.disabled=false}
};
function predict(){if(!interaction.gesture)return;raf=requestAnimationFrame(predict);if(video.readyState<2||video.currentTime===lastVideo)return;lastVideo=video.currentTime;
 try{const lm=landmarker.detectForVideo(video,performance.now()).landmarks?.[0];if(!lm){status.textContent='等待手势';return}
  const d=(a,b)=>Math.hypot(lm[a].x-lm[b].x,lm[a].y-lm[b].y),size=d(0,9);if(size<.02)return;
  const ext=([8,12,16,20].reduce((n,i)=>n+d(0,i),0)/4)/size,pinch=d(4,8)/size<.35;
  if(ext<1.5){interaction.mode='tree';interaction.focus=-1;status.textContent='握拳 · 聚成树'}
  else if(pinch){if(!lastPinch&&interaction.photos.length){interaction.focus=Math.floor(Math.random()*interaction.photos.length);interaction.mode='focus'}status.textContent='捏合 · 看照片'}
  else if(ext>1.7){interaction.mode='scatter';interaction.focus=-1;interaction.rotation+=(-((lm[9].x-.5)*2)-Math.sin(interaction.rotation))*.08;status.textContent='张掌 · 散开'}
  lastPinch=pinch;
 }catch{status.textContent='识别暂时不可用'}
}
addEventListener('pagehide',stop);

// Load the published photo collection.
async function loadPublishedPhotos(){
 try{
  const manifest=await (await fetch('./photos/manifest.json')).json();
  for(const [group,field] of [['tree','photos'],['wall','wallPhotos']]){
   const images=await Promise.all(manifest[group].map(async path=>{
    try{const res=await fetch(path);if(!res.ok)return null;return await createImageBitmap(await res.blob(),{resizeWidth:group==='tree'?640:320,resizeQuality:'medium'})}catch{return null}
   }));
   interaction[field].push(...images.filter(Boolean));
  }
  interaction.wallRevision=(interaction.wallRevision||0)+1;
 }catch{}
}
loadPublishedPhotos();