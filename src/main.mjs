// 模块 11 · 游戏入口和流程。串联开场、教学、楼层、胜负与暂停。
import { SETTINGS as C } from './config.mjs';
import { LEVELS,choosePlayerSpawn } from './levels.mjs';
import { distance,angleTo,wrapAngle,hasSight } from './world.mjs';
import { createControls, movePlayer } from './player.mjs';
import { createFrog,updateFrog,hear } from './frog.mjs';
import { unlockSound,suspendSound,gameSound,stopLaughs } from './audio.mjs';
import { createRenderer } from './render.mjs';
import { createSceneRenderer } from './scene.mjs';
import { ADVANCED_DRILL, DRILLS,drillSucceeded,setupDoorPractice,closePracticeDoor,updateDoorPractice } from './tutorial.mjs';
import { useItem, objectiveFor, updateDiversion } from './puzzles.mjs';
import { createUI } from './ui.mjs';
import { startCapture, advanceCapture } from './capture.mjs';
import { doorHandle,makeDoor,moveDoor,updateDoor,updateDoorInvestigation } from './doors.mjs';
import { setLanguage,t } from './i18n.mjs';

let view=document.getElementById('view'), renderer;
try {
  renderer=createSceneRenderer(view);
} catch (error) {
  console.warn('WebGL unavailable; using the lightweight renderer.',error);
  const replacement=view.cloneNode();
  view.replaceWith(replacement);
  view=replacement;
  renderer=createRenderer(view);
}
const ui=createUI(toggleMap);
let phase='title', run=null, last=0, retries=0, activeSeconds=0;
const completedDoorChoices=new Set();
const controls=createControls(view,()=>phase==='play',interact,pause);
const one=(label,action)=>[{label,action}];
function leavePointer(){
  controls.clear();
  if(document.pointerLockElement===view)document.exitPointerLock();
}
function overlay(mode,label,title,lines,choices){
  phase=mode;leavePointer();ui.screen(label,title,lines,choices);
}
function welcome(){
  overlay('title','After Hours','Escape from Naiwa',['Headphones recommended. Listen to Naiwa’s laugh to judge how close he is.'],[
    {label:'Play Intro',action:playIntro},{label:'Language',action:chooseLanguage},
  ]);
}
function chooseLanguage(){
  function choose(language){
    setLanguage(language);
    ui.applyLanguage(language);
    welcome();
  }
  overlay('language','逃离奶蛙 / Escape from Naiwa','选择语言 / Choose Language',[],[
    {label:'简体中文',lang:'zh-Hans',action:()=>choose('zh')},
    {label:'English',lang:'en',action:()=>choose('en')},
  ]);
}
function playIntro(){
  phase='intro';
  ui.intro(introduction,()=>overlay('title','Intro Video','Could not play the intro',['Try again. If playback still fails, check that intro.mp4 is in the assets folder.'],one('Retry Intro',playIntro)));
}
function introduction(){
  overlay('intro-end','Your Objective','Escape from the fourth floor.',[
    'Find clues and unlock each floor. Naiwa laughs every 10 seconds. The closer he is, the louder it sounds. He investigates noises.',
    'Use WASD to move and the mouse or arrow keys to look. Press F to interact, hold Shift to sprint, and press Enter to crouch or stand.',
    'The red ring fills in 3 seconds from empty while Naiwa can see you. Break line of sight or crouch behind cover to let it drain.',
  ],one('Start Basic Training',()=>{completedDoorChoices.clear();prepareDrill(0);}));
}
function createRun(index,drill=-1){
  const base=LEVELS[index],practice=drill===ADVANCED_DRILL?setupDoorPractice(base):null;
  const level=practice?.level??{...base,layoutMap:base.map},training=DRILLS[drill];
  const doors=practice?[practice.door]:drill<0?base.rooms.map(makeDoor):[];
  const spawn=practice?.frog??training?.frog??level.frog;
  const frog=createFrog(spawn);
  frog.alert=practice?.frog.alert??training?.alert??0;
  if(practice)frog.visible=true;
  const playerSpawn=practice?.player??training?.player??choosePlayerSpawn(level);
  return {
    index, drill, level, frog, player:{...playerSpawn,crouched:false,sprinting:false,cameraHeight:C.standingEye},
    flags:{}, seen:new Set(),noiseCooldown:new Map(),lure:null,time:0,stepMeter:0,message:'',messageUntil:0,
    drillSprinted:false,practiceDoor:practice?.door,doors,
  };
}
function prepareDrill(number){
  run=createRun(0,number);
  const drill=DRILLS[number];
  const section=number===ADVANCED_DRILL?'Advanced Training':'Basic Training';
  overlay('training',section,drill.title,[drill.text],one('Start Practice',resume));
}
function loadLevel(index){
  run=createRun(index);
  overlay('between',t('Floor {floor} / 4',{floor:4-index}),run.level.title,[run.level.objective],one('Enter Floor',resume));
}
function resume(){
  phase='play';last=performance.now();controls.clear();ui.play();unlockSound();
  if(run.practiceDoor)return;
  try {const result=view.requestPointerLock?.();result?.catch(()=>{});}catch {}
}
// 展开地图时暂停楼层模拟，并释放鼠标，方便点关闭。
function toggleMap(){
  if(phase==='map'){resume();return;}
  if(phase!=='play'||run.drill>=0)return;
  phase='map';
  leavePointer();
  suspendSound(true);
  ui.showMap(run);
}
window.addEventListener('keydown',event=>{
  const mapKey=event.code==='KeyM'&&(phase==='map'||(phase==='play'&&run.drill<0));
  if(!mapKey&&!(phase==='map'&&event.code==='Escape'))return;
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  event.preventDefault();
  event.stopPropagation();
  if(!event.repeat)toggleMap();
},{capture:true});

function pause(){
  if(phase!=='play')return;
  suspendSound(true);
  overlay('pause','Paused','Stay quiet.',['The timer and Naiwa resume when you continue.'],one('Resume',resume));
}
function message(text,seconds=3.7){
  run.message=text;run.messageUntil=run.time+seconds;
}
function noise(source,range,kind){
  gameSound(kind,source,run.player,run.level.map);
  return run.drill<0&&hear(run.frog,source,range,run.level.map);
}
function startLure(source,range,kind,seconds){
  run.lure={source,range,kind,end:run.time+seconds,next:run.time};
}
function checkLure(){
  const lure=run.lure;
  if(!lure)return;
  if(run.time>=lure.end){run.lure=null;return;}
  if(run.time<lure.next)return;
  const interval=lure.kind==='fan'?1.45:2.65;
  lure.next=run.time+interval;
  // Keep the target stable while the frog is already investigating this source.
  const same=run.frog.mode==='investigate'&&run.frog.target&&distance(run.frog.target,lure.source)<.2;
  const atSource=distance(run.frog,lure.source)<.65;
  if(same)gameSound(lure.kind,lure.source,run.player,run.level.map);
  else if(!noise(lure.source,lure.range,lure.kind))return;
  if(atSource)run.frog.search=Math.max(run.frog.search,interval+.2);
}
function targetItem(){
  if(!run||run.drill>=0)return null;
  const doorTargets=run.doors.filter(door=>!door.action).map(door=>doorHandle(door,run.player));
  return [...run.level.items,...doorTargets].filter(item=>{
    const d=distance(item,run.player);
    const da=Math.abs(wrapAngle(angleTo(run.player,item)-run.player.a));
    return d<C.interactRange&&(d<.50||da<.60)&&hasSight(run.level.map,run.player,item,run.player.cameraHeight,1.24);
  }).sort((a,b)=>distance(a,run.player)-distance(b,run.player))[0]??null;
}
function dialog(title,lines,options){
  phase='dialog';leavePointer();ui.puzzle(title,lines,options,resume);
}
function doorSound(source,action){
  gameSound(action==='slam'?'metal':'switch',source,run.player,run.level.map);
}
function chooseDoorAction(door,title){
  const choose=action=>()=>{moveDoor(door,action,run.time);resume();};
  overlay('dialog',title,'How will you close the door?',[
    'Both choices block sight. A slam is heard across the entire floor. Naiwa will come and open that door.',
  ],[
    {label:'Close Gently',action:choose('quiet')},
    {label:'Slam the Door',action:choose('slam')},
    {label:'Leave It Open',action:resume},
  ]);
}
function interact(){
  if(phase!=='play')return;
  if(run.practiceDoor){
    if(run.practiceDoor.style)return;
    function choose(style){closePracticeDoor(run,style);resume();}
    overlay('training','Advanced Training','How will you close the door?',[
      'After you choose, the camera cuts to the corridor so you can see Naiwa react.',
    ],[{label:'Close Gently',action:()=>choose('quiet')},{label:'Slam the Door',action:()=>choose('slam')}]);
    return;
  }
  const obj=targetItem();
  if(!obj)return;
  if(obj.door){
    if(obj.door.closed)moveDoor(obj.door,'open',run.time);
    else chooseDoorAction(obj.door,obj.name);
    return;
  }
  useItem(obj,run,{dialog,message,noise,startLure,goNext});
}
function goNext(){
  if(run.index+1<LEVELS.length){loadLevel(run.index+1);return;}
  const time=Math.round(activeSeconds);
  overlay('won','Escape Successful','You made it out.',[
    'The door closes behind you. Another laugh echoes through the school.',
    t('Time: {min}m {sec}s · Floor retries: {retries}',{min:Math.floor(time/60),sec:time%60,retries}),
  ],one('Play Again',()=>{retries=0;activeSeconds=0;run=null;welcome();}));
}
function beginCapture(){
  phase='capture';
  leavePointer();
  stopLaughs();
  run.cut=startCapture(run);
  ui.capture(0);
}
function playCapture(dt){
  run.time+=dt;
  const finished=advanceCapture(run,run.cut,dt,frog=>gameSound('capture',frog,run.player,run.level.map));
  if(finished){caught();return;}
  ui.capture(run.cinematic.black);
}
function caught(){
  if(run.drill<0)retries++;
  run.cinematic=null;
  const retry=()=>run.drill>=0?prepareDrill(run.drill):loadLevel(run.index);
  overlay('caught',run.level.title,'Naiwa caught you.',['The red ring filled up. Sprint out of sight sooner, or stay crouched behind cover until it drains.'],one(run.drill>=0?'Retry Practice':'Retry Floor',retry));
}
function signalLaugh(frog){
  gameSound('laugh',frog,run.player,run.level.map);
  const d=distance(frog,run.player);
  if(d<C.laughRange)message(d<3?'Laughter is very close.':d<7?'Laughter nearby.':'Laughter in the distance.',1.3);
}
function gameplay(dt){
  run.time+=dt;if(run.drill<0)activeSeconds+=dt;
  if(run.practiceDoor){
    const done=updateDoorPractice(run,dt,doorSound);
    const door=run.practiceDoor;
    if(done){
      completedDoorChoices.add(door.style);
      const choices=one('Enter Floor 4',()=>loadLevel(0));
      if(completedDoorChoices.size<2)choices.unshift({label:'Try the Other Action',action:()=>prepareDrill(ADVANCED_DRILL)});
      const result=door.style==='quiet'?'Naiwa kept walking':'Naiwa pushed the door open';
      const text=door.style==='quiet'?'The closed door broke line of sight. The quiet latch let Naiwa continue along the corridor.'
        :'The bang drew Naiwa to the door. He paused, pushed it open, and came inside. You can use the noise as a distraction if you leave by another route.';
      overlay('training-clear','Advanced Training',result,[text],choices);
      return;
    }
    const observing=door.watchSince!==undefined;
    const result=door.style==='quiet'?'Quiet latch → Naiwa stays on patrol'
      : door.action==='open'||!door.closed?'Naiwa pushes the door open and comes inside.'
      :'Loud bang → Naiwa comes to the door and pauses.';
    ui.update(run,door.style?null:run.level.items[0],observing?result:DRILLS[run.drill].text,
      observing?(door.closed?'Corridor View · Line of sight blocked':'Corridor View · Door open'):'');
    return;
  }
  const moved=movePlayer(run.player,controls,run.level.map,dt);
  for(const door of run.doors){
    const problem=updateDoor(run,door,doorSound);
    if(problem)message(problem);
  }
  updateDoorInvestigation(run);
  run.stepMeter+=moved;
  if(run.stepMeter>(run.player.sprinting?.52:.72)){
    run.stepMeter=0;
    if(!run.player.crouched)noise(run.player,run.player.sprinting?4.5:1.35,'step');
  }
  checkLure();
  updateFrog(run.frog,run.player,run.level,dt,{training:run.drill>=0,listen:signalLaugh});
  if(updateDiversion(run))message('Naiwa has moved northwest. Switch power to the exit now.');
  if(run.frog.alert>=1){beginCapture();return;}
  if(drillSucceeded(run,moved)){
    if(run.drill===0)prepareDrill(1);
    else overlay('training-clear','Basic Training Complete','Ready for advanced training?',[
      'You have practiced crouching and sprinting. Next, compare two ways to use the same door.',
    ],one('Start Advanced Training',()=>prepareDrill(ADVANCED_DRILL)));
    return;
  }
  ui.update(run,targetItem(),run.drill>=0?DRILLS[run.drill].text:objectiveFor(run),run.time<run.messageUntil?run.message:'');
}
function loop(now){
  const dt=Math.min(.05,(now-(last||now))/1000);
  last=now;
  if(phase==='play')gameplay(dt);
  else if(phase==='capture')playCapture(dt);
  if(run&&phase!=='intro')renderer.draw(run);
  requestAnimationFrame(loop);
}
document.addEventListener('pointerlockchange',()=>{
  // 浏览器用 Esc 释放鼠标时，方向键仍可用，键盘监听负责暂停。
  if(document.pointerLockElement!==view)controls.clear();
});
chooseLanguage();
requestAnimationFrame(loop);
