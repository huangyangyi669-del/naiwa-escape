// 模块 06 · 游戏音效。开场用已确认的 MP4 原声，大笑使用原片剪辑，其他物品声由浏览器合成。
import { SETTINGS as C } from './config.mjs';
import { distance,angleTo,hasSight } from './world.mjs';
let audio,bus,laughClip,laughSequence=0;
const activeLaughs=new Set();
export function stopLaughs(){
  laughSequence++;
  for(const source of activeLaughs)source.stop();
  activeLaughs.clear();
}
const laughURL=new URL('../assets/naiwa-laugh.m4a',import.meta.url);
function loadLaughClip(){
  return fetch(laughURL).then(response=>{
    if(!response.ok)throw new Error('Laugh sample could not be loaded.');
    return response.arrayBuffer();
  }).then(data=>audio.decodeAudioData(data));
}
export function unlockSound(){
  try {
    if(!audio){const Audio=window.AudioContext||window.webkitAudioContext;audio=new Audio();bus=audio.createGain();bus.gain.value=.68;bus.connect(audio.destination);laughClip=loadLaughClip().catch(error=>{console.warn(error);return null;});}
    audio.resume().catch(()=>{});
  } catch {}
}
export function suspendSound(paused){
  if(audio)(paused?audio.suspend():audio.resume()).catch(()=>{});
}
function note(bus,frequency,duration,loudness,start,end=frequency,type='triangle'){
  const oscillator=audio.createOscillator(), envelope=audio.createGain();
  oscillator.type=type;
  oscillator.frequency.setValueAtTime(frequency,start);
  oscillator.frequency.exponentialRampToValueAtTime(end,start+duration);
  envelope.gain.setValueAtTime(.001,start);
  envelope.gain.linearRampToValueAtTime(loudness,start+Math.min(.028,duration*.25));
  envelope.gain.exponentialRampToValueAtTime(.001,start+duration);
  oscillator.connect(envelope);envelope.connect(bus);oscillator.start(start);oscillator.stop(start+duration);
}
export function gameSound(kind,source,player,map){
  if(!audio||audio.state!=='running')return;
  const d=distance(source,player), relative=angleTo(player,source)-player.a;
  if((kind==='laugh'||kind==='broadcast')&&d>C.laughRange)return;
  const gain=audio.createGain();
  const barrier=hasSight(map,player,source,1.25,1.25)?1:.55;
  gain.gain.value=barrier*Math.max(.025,1-d/C.laughRange)**1.6;
  const stereo=audio.createStereoPanner?.();
  if(stereo){stereo.pan.value=Math.sin(relative)*.85;gain.connect(stereo);stereo.connect(bus);}
  else gain.connect(bus);
  const start=audio.currentTime;
  if(kind==='laugh'||kind==='broadcast'||kind==='capture'){
    const playback=laughClip,sequence=laughSequence;
    playback.then(buffer=>{
      if(!buffer||audio.state!=='running'||sequence!==laughSequence){gain.disconnect();stereo?.disconnect();return;}
      const sample=audio.createBufferSource();sample.buffer=buffer;
      activeLaughs.add(sample);
      // 广播的录音带频段限制，便于和奶蛙当前位置发出的笑声区分。
      if(kind==='broadcast'){
        const radio=audio.createBiquadFilter();radio.type='bandpass';radio.frequency.value=1380;radio.Q.value=.78;
        sample.connect(radio);radio.connect(gain);
      } else {
        const occlusion=audio.createBiquadFilter();occlusion.type='lowpass';
        occlusion.frequency.value=barrier===1?16000:1150;
        sample.connect(occlusion);occlusion.connect(gain);
      }
      if(kind==='broadcast')gain.gain.value*=.58;
      if(kind==='capture'){gain.gain.value=1.05;if(stereo)stereo.pan.value=0;}
      sample.onended=()=>{activeLaughs.delete(sample);gain.disconnect();stereo?.disconnect();};
      sample.start(0,0,kind==='broadcast'?Math.min(2.45,buffer.duration):buffer.duration);
    });
    return;
  } else if(kind==='fan') {
    note(gain,72,.65,.16,start,63,'sawtooth');note(gain,95,.55,.05,start,85);
  } else {
    const f=kind==='metal'?384:kind==='step'?95:169;
    note(gain,f,.11,kind==='step'?.09:.22,start,f*.43,'triangle');
    if(kind==='metal')note(gain,587,.21,.15,start+.04,274,'square');
  }
  window.setTimeout(()=>{gain.disconnect();stereo?.disconnect();},2000);
}
