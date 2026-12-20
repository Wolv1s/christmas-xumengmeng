// An original, gently looping winter music-box arrangement.
const button=document.querySelector('#music');
const chords=[
 [50,57,61,64,66],[45,52,57,61,64],[47,54,57,61,62],[43,50,54,59,62],
 [40,47,52,55,59],[45,52,57,61,64],[50,57,61,64,66],[43,50,57,61,64]
];
const melody=[
 [78,0,76,74,69,0,73,76],[76,0,73,71,69,0,71,73],
 [74,0,78,76,74,0,71,73],[71,0,74,76,74,0,69,71],
 [71,0,76,74,71,0,67,71],[73,0,76,78,76,0,73,71],
 [74,0,78,81,78,76,74,0],[71,0,73,76,74,0,69,0]
];
const beat=60/78,half=beat/2;
let audio=null,master=null,wet=null,clock=null,next=0,slot=0,playing=false;
const hz=n=>440*Math.pow(2,(n-69)/12);
function setup(){
 audio=new (window.AudioContext||window.webkitAudioContext)();
 master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
 const convolver=audio.createConvolver(),length=Math.floor(audio.sampleRate*1.8);
 const impulse=audio.createBuffer(2,length,audio.sampleRate);
 for(let ch=0;ch<2;ch++){
  const data=impulse.getChannelData(ch);
  for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/length,3)*.32;
 }
 convolver.buffer=impulse;wet=audio.createGain();wet.gain.value=.23;
 convolver.connect(wet);wet.connect(master);master.reverb=convolver;
}
function voice(note,time,duration,volume,kind,pan=0){
 const bus=audio.createGain(),stereo=audio.createStereoPanner();
 stereo.pan.value=pan;bus.connect(stereo);stereo.connect(master);stereo.connect(master.reverb);
 const bell=kind==='bell',pad=kind==='pad';
 const attack=pad?.28:bell?.008:.025,release=pad?.55:bell?.9:.28;
 const end=time+duration+release;
 bus.gain.setValueAtTime(.0001,time);
 bus.gain.exponentialRampToValueAtTime(volume,time+attack);
 bus.gain.exponentialRampToValueAtTime(volume*(pad?.7:bell?.28:.55),time+Math.max(attack+.01,duration));
 bus.gain.exponentialRampToValueAtTime(.0001,end);
 const partials=bell?[[1,1],[2,.30],[3,.13],[4.12,.055]]:pad?[[1,.7],[1.002,.3],[2,.07]]:[[1,1],[2,.17]];
 for(const [ratio,level] of partials){
  const osc=audio.createOscillator(),gain=audio.createGain();
  osc.type='sine';osc.frequency.value=hz(note)*ratio;gain.gain.value=level;
  osc.connect(gain);gain.connect(bus);osc.start(time);osc.stop(end+.02);
  if(ratio===1)osc.onended=()=>{bus.disconnect();stereo.disconnect()};
 }
}
function schedule(){
 if(!playing||!audio||audio.state!=='running')return;
 if(next<audio.currentTime)next=audio.currentTime+.06;
 while(next<audio.currentTime+.22){
  const bar=Math.floor(slot/8)%8,sub=slot%8,ch=chords[bar];
  if(sub===0){
   voice(ch[0],next,beat*2.8,.065,'bass',-.15);
   for(let k=1;k<ch.length;k++)voice(ch[k],next,beat*3.4,.019,'pad',(k-2.5)*.22);
  }
  voice(ch[1+[0,2,1,3,0,2,1,2][sub]],next,half*.65,.033,'pluck',sub%2?.32:-.32);
  const m=melody[bar][sub];if(m)voice(m,next,half*1.35,.075,'bell',.12);
  next+=half;slot=(slot+1)%64;
 }
}
function label(){
 button.textContent=playing?'♫ 音乐开':'♫ 播放音乐';
 button.setAttribute('aria-pressed',String(playing));
}
async function start(){
 try{
  if(!audio)setup();
  await audio.resume();playing=true;
  next=audio.currentTime+.06;
  master.gain.cancelScheduledValues(audio.currentTime);
  master.gain.setTargetAtTime(.7,audio.currentTime,.12);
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
// Mobile browsers unlock audio after the first tap.
function firstGesture(e){
 if(e.target===button||button.contains(e.target))return;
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
