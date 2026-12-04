// 模块 09 · F 交互与关卡解锁。道具、错误反馈、广播引诱和门禁窗口。
import { distance } from './world.mjs';
import { t } from './i18n.mjs';
import { startDoorInvestigation } from './doors.mjs';

const exitHint={
  key:'The stairwell door is locked. Find the spare key in the Equipment Room.',
  broadcast:'The stairwell is locked. Play the tape in the zone farthest from the stairs.',
  main:'The exit is locked. Return to the main breaker and start the broadcast again.',
};
const retreatSeconds=28;

export function hintFor(obj){
  if(!obj)return '';
  if(obj.door)return t(obj.door.closed?'F  Open {item}':'F  Close {item}',{item:obj.name});
  const noise=obj.alertDoor||obj.radius>=7?' · Loud':obj.radius?' · Makes noise':obj.kind==='broadcast'||obj.kind==='main'?' · Can make noise':'';
  return t('F  {item}',{item:t(obj.name)})+t(noise);
}
export function useItem(obj,run,api){
  const {flags,level}=run;
  const {dialog,message,noise,startLure,goNext}=api;
  switch(obj.kind){
    case 'note':
      run.seen.add(obj.id);
      dialog(obj.name,[obj.text]);
      break;
    case 'noise':
      if((run.noiseCooldown.get(obj.id)??0)>run.time){message('Wait a few seconds before making that noise again.');return;}
      run.noiseCooldown.set(obj.id,run.time+3);
      noise(obj,obj.radius,'metal');message(obj.text);
      break;
    case 'pickup': {
      if(flags[obj.reward]){message('You already took it.');return;}
      const door=obj.alertDoor&&run.doors?.find(door=>door.name===obj.alertDoor);
      if(door)startDoorInvestigation(run,door,obj);
      if(obj.radius)noise(obj,obj.radius,'metal');
      flags[obj.reward]=true;message(obj.text);
      break;
    }
    case 'lure':
      startLure(obj,obj.radius,'fan',obj.seconds);
      message('The fan is rattling. Head for the stairs while Naiwa investigates.');
      break;
    case 'broadcast':
      if(!flags.reel){message('The console needs a tape. Look in the east Supply Room.');return;}
      dialog('Broadcast Zones',['Choose where to play the test tape.'],{
        choices:['A','B','C'].map(zone=>({label:t('Play in Zone {zone}',{zone}),action:()=>{
          flags.broadcast=zone;
          startLure(level.speakers[zone],20,'broadcast',12);
          message(zone==='B'?'The tape is playing in the northwest Archives. The stairwell is unlocked.':'That zone is too close to the stairs. Try another zone.');
        }})),
      });
      break;
    case 'main':
      if(!flags.fuse){message('The main breaker needs a fuse. Check the south Duty Office.');return;}
      dialog('Main Breaker',['The broadcast and exit share a circuit. Only one can have power at a time.'],{
        choices:[
          {label:'Power Northwest Broadcast',action:()=>{
            flags.main='broadcast';flags.distracted=false;
            startLure(level.speakers.B,33,'broadcast',32);
            message('The northwest broadcast is on. Wait for Naiwa to move toward it.');
          }},
          {label:'Power Exit',action:()=>{
            if(flags.main!=='broadcast'||!flags.distracted){
              message('Start the broadcast and wait for the message that Naiwa has moved northwest.');return;
            }
            flags.main='exit';flags.exitUntil=run.time+retreatSeconds;run.lure=null;
            message('The exit is unlocked. Head east and escape through the south Exit Hall.');
          }},
        ],
      });
      break;
    case 'exit':
      if(obj.rule==='code'){
        dialog('Enter Three-Digit Code',['Use the order from the lectern and the numbers from the seating chart.'],{code:value=>{
          if(value!==level.code)return 'Incorrect code. Check the duty log and the seating chart again.';
          goNext();return '';
        }});
      }else if(isUnlocked(obj.rule,flags,run.time))goNext();
      else message(exitHint[obj.rule]);
      break;
  }
}
export function isUnlocked(rule,flags,time){
  if(rule==='key')return Boolean(flags.key);
  if(rule==='broadcast')return flags.broadcast==='B';
  return rule==='main'&&flags.main==='exit'&&time<flags.exitUntil;
}

export function updateDiversion(run){
  const {flags,frog,lure}=run;
  if(flags.main!=='broadcast')return false;
  const ready=Boolean(lure&&frog.mode==='investigate'&&frog.target
    &&distance(frog.target,lure.source)<.2&&distance(frog,lure.source)<4.5);
  const newlyReady=ready&&!flags.distracted;
  flags.distracted=ready;
  return newlyReady;
}

export function objectiveFor(run){
  const {level,flags,seen,time}=run;
  if(flags.key)return 'You have the key. Follow the main corridor east to the stairs.';
  if(flags.broadcast==='B')return 'The stairwell is unlocked. Follow the main corridor east.';
  if(flags.reel)return 'Take the tape to the Broadcast Room and choose the zone farthest from the east stairs.';
  if(flags.main==='broadcast'){
    if(!run.lure)return 'The broadcast has stopped. Return to the main breaker to restart it.';
    return flags.distracted?'Naiwa has moved northwest. Switch power to the exit now.':'Wait for Naiwa to reach the northwest broadcast before powering the exit.';
  }
  if(flags.main==='exit'){
    const left=Math.max(0,Math.ceil(flags.exitUntil-time));
    return left?t('Head east to the south Exit Hall. {left} seconds left.',{left}):'Time is up. Return to the main breaker to try again.';
  }
  if(flags.fuse)return 'Go to the north Power Room and turn on the northwest broadcast.';
  if(seen.has('memo'))return 'Search the Ball Storage cabinet next door, then head to the stairs in the east.';
  if(seen.has('order')&&seen.has('chart'))return 'You have both clues. Follow the main corridor east and enter the three-digit code.';
  return level.objective;
}
