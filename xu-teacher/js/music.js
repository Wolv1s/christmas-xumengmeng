// Original waltz for piano, strings and distant winter bells.
const button=document.querySelector('#music');
const harmony=[
 [50,57,61,66],[45,52,57,61],[47,54,59,62],[42,54,57,61],
 [43,50,54,59],[50,57,62,66],[40,52,55,59],[45,52,56,61],
 [50,57,61,66],[45,52,57,61],[47,54,57,62],[43,50,55,59],
 [40,52,55,59],[43,50,54,59],[45,52,57,61],[50,57,62,66]
];
const tune=[
 [78,0,76,74,0,69],[73,0,76,73,0,71],[74,0,78,76,0,74],[73,0,69,71,0,73],
 [74,0,71,69,0,71],[74,0,78,76,0,74],[71,0,67,69,0,71],[73,0,76,73,0,69],
 [78,0,81,78,0,76],[73,0,76,78,0,76],[74,0,71,74,0,78],[76,0,74,71,0,69],
 [71,0,76,74,0,71],[74,0,71,69,0,71],[73,0,76,73,0,71],[74,0,0,0,0,0]
];
const eighth=60/76/2,frequency=n=>440*Math.pow(2,(n-69)/12);
let audio,master,reverb,clock=null,next=0,slot=0,playing=false;
function setup(){
 audio=new (window.AudioContext||window.webkitAudioContext)();
 master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
 reverb=audio.createConvolver();
 const len=Math.floor(audio.sampleRate*2.1),impulse=audio.createBuffer(2,len,audio.sampleRate);
 for(let ch=0;ch<2;ch++){
  const data=impulse.getChannelData(ch);
  for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)*.3;
 }
 reverb.buffer=impulse;
 const wet=audio.createGain();wet.gain.value=.28;reverb.connect(wet);wet.connect(master);
}
function instrument(note,time,duration,volume,kind,pan=0){
 const bus=audio.createGain(),stereo=audio.createStereoPanner();
 stereo.pan.value=pan;bus.connect(stereo);stereo.connect(master);stereo.connect(reverb);
 const strings=kind==='strings',bell=kind==='bell';
 const release=strings?.55:bell?1.1:.65,end=time+duration+release;
 bus.gain.setValueAtTime(.0001,time);
 bus.gain.exponentialRampToValueAtTime(volume,time+(strings?.3:.008));
 if(strings)bus.gain.setValueAtTime(volume*.85,time+duration);
 else bus.gain.exponentialRampToValueAtTime(volume*.30,time+duration);
 bus.gain.exponentialRampToValueAtTime(.0001,end);
 const partials=strings?[[1,.65],[1.003,.35],[2,.08]]:
  bell?[[1,1],[2.01,.35],[3.98,.12],[5.43,.045]]:
  [[1,1],[1.001,.25],[2,.36],[3,.15],[4.01,.065],[5.02,.025]];
 for(const [ratio,level] of partials){
  const osc=audio.createOscillator(),g=audio.createGain();
  osc.type='sine';osc.frequency.value=frequency(note)*ratio;
  g.gain.setValueAtTime(level,time);
  if(!strings&&ratio>1)g.gain.exponentialRampToValueAtTime(Math.max(.0001,level*.13),end);
  osc.connect(g);g.connect(bus);osc.start(time);osc.stop(end+.02);
  if(ratio===1)osc.onended=()=>{bus.disconnect();stereo.disconnect()};
 }
}
function schedule(){
 if(!playing||audio.state!=='running')return;
 if(next<audio.currentTime)next=audio.currentTime+.06;
 while(next<audio.currentTime+.22){
  const bar=Math.floor(slot/6)%16,s=slot%6,ch=harmony[bar];
  if(s===0){
   instrument(ch[0],next,eighth*3.8,.075,'piano',-.24);
   for(let k=1;k<4;k++)instrument(ch[k],next,eighth*5.8,.012,'strings',(k-2)*.46);
  }
  const arp=[1,2,3,1,2,3][s];
  instrument(ch[arp],next,eighth*1.5,s===0||s===3?.038:.026,'piano',s%2?.3:-.3);
  if(tune[bar][s]){
   const n=tune[bar][s];
   instrument(n,next,eighth*2.3,.068,'piano',.1);
   if(s===0&&bar%4===0)instrument(n+12,next,eighth*1.6,.012,'bell',.35);
  }
  next+=eighth;slot=(slot+1)%96;
 }
}
function label(){
 button.textContent=playing?'♫ 音乐开':'♫ 播放音乐';
 button.setAttribute('aria-pressed',String(playing));
}
async function start(){
 try{
  if(!audio)setup();
  await audio.resume();playing=true;next=audio.currentTime+.06;
  master.gain.cancelScheduledValues(audio.currentTime);
  master.gain.setTargetAtTime(.7,audio.currentTime,.15);
  if(!clock)clock=setInterval(schedule,80);
  schedule();label();
 }catch{playing=false;label()}
}
function stop(){
 playing=false;clearInterval(clock);clock=null;
 if(audio){master.gain.cancelScheduledValues(audio.currentTime);master.gain.setTargetAtTime(0,audio.currentTime,.08)}
 label();
}
button.addEventListener('click',()=>playing?stop():start());
// A first tap unlocks playback on phones.
function firstGesture(e){
 if(button.contains(e.target))return;
 if(!playing)start();
 removeEventListener('pointerdown',firstGesture);removeEventListener('keydown',firstGesture);
}
addEventListener('pointerdown',firstGesture);addEventListener('keydown',firstGesture);
button.addEventListener('click',()=>{
 removeEventListener('pointerdown',firstGesture);removeEventListener('keydown',firstGesture);
});
document.addEventListener('visibilitychange',()=>{
 if(!audio||!playing)return;
 if(document.hidden)audio.suspend();else audio.resume();
});
