// 模块 14 · 第一人称抓捕动画。靠近、抱起、贴脸大笑与结算各有自己的时间点。
import { angleTo, blocked, distance, moveBody, wrapAngle } from './world.mjs';
export const CAPTURE={approach:1.40,hold:1.91,laugh:2.55,fade:5.75,end:6.38};
const clamp=x=>Math.max(0,Math.min(1,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=x=>{const t=clamp(x);return t*t*(3-2*t);};
function routeClear(map,from,to,radius){
  const steps=Math.max(1,Math.ceil(distance(from,to)/.07));
  for(let i=0;i<=steps;i++){
    const f=i/steps;
    if(blocked(map,lerp(from.x,to.x,f),lerp(from.y,to.y,f),radius))return false;
  }
  return true;
}
function positionAt(player,heading,offset){
  return {x:player.x+Math.cos(heading)*offset,y:player.y+Math.sin(heading)*offset};
}
function approachLine(run){
  const {player,frog,level}=run, map=level.map;
  const angle=distance(frog,player)>.08?angleTo(player,frog):player.a;
  const spawn={x:frog.x,y:frog.y};
  // Use the actual monster position when possible. If a low cabinet separates
  // them, frame the approach from a nearby open side, during the initial blink.
  const exact=positionAt(player,angle,1.02);
  if(distance(spawn,player)>1.07&&!blocked(map,exact.x,exact.y,.15)&&routeClear(map,spawn,exact,.15))return {from:spawn,to:exact,blink:false};
  for(const delta of [0,.37,-.37,.78,-.78,1.57,-1.57,2.36,-2.36,Math.PI]){
    const heading=angle+delta,to=positionAt(player,heading,.98);
    const from=positionAt(player,heading,1.52);
    if(routeClear(map,from,to,.14))return {from,to,blink:true};
  }
  // Tight corner: play the arm and camera beats with the frog beside the player.
  const to=blocked(map,exact.x,exact.y,.13)?spawn:exact;
  return {from:spawn,to,blink:false};
}
export function startCapture(run){
  const line=approachLine(run);
  const original={x:run.player.x,y:run.player.y,a:run.player.a,h:run.player.cameraHeight};
  return {line,original,elapsed:0,sounded:false};
}
export function advanceCapture(run,cut,dt,onLaugh){
  cut.elapsed=Math.min(CAPTURE.end,cut.elapsed+dt);
  const t=cut.elapsed,{line,original}=cut,{frog,player}=run;
  const walk=ease(t/CAPTURE.approach),grip=ease((t-1.08)/.72);
  const lift=ease((t-CAPTURE.hold)/(CAPTURE.laugh-CAPTURE.hold));
  const age=t-CAPTURE.laugh, laughing=age>=0;
  frog.x=lerp(line.from.x,line.to.x,walk);frog.y=lerp(line.from.y,line.to.y,walk);
  frog.a=distance(frog,original)>.04?angleTo(frog,original):wrapAngle(original.a+Math.PI);
  player.x=original.x;player.y=original.y;
  const face=distance(frog,original)>.04?angleTo(original,frog):original.a;
  const targetDistance=Math.min(.16,Math.max(0,distance(frog,original)-.83))*lift;
  moveBody(run.level.map,player,Math.cos(face)*targetDistance,Math.sin(face)*targetDistance,.12);
  const turn=ease((t+.03)/.55);
  player.a=wrapAngle(original.a+wrapAngle(face-original.a)*turn);
  const shake=laughing?Math.sin(age*15)*Math.exp(-age*.65)*.023:0;
  player.cameraHeight=lerp(original.h,2.03,lift)+.055*Math.sin(lift*Math.PI)+shake;
  const lookUp=ease((t-2.20)/.35);
  const focus=lerp(player.cameraHeight-.07,lerp(1.36,1.965,lookUp),turn);
  run.cinematic={
    grip,lift,laughAge:age, walking:t<CAPTURE.approach&&distance(line.from,line.to)>.15,
    stride:t*9.8, roll:-.085*Math.sin(lift*Math.PI)+shake*.53,
    fov:lerp(58,68,lift),black:Math.max(ease((t-CAPTURE.fade)/(CAPTURE.end-CAPTURE.fade)),line.blink ? 1-ease(t/.37) : 0),
    target:{x:lerp(player.x+Math.cos(player.a)*2,frog.x,turn),y:focus,z:lerp(player.y+Math.sin(player.a)*2,frog.y,turn)},
  };
  if(laughing&&!cut.sounded){cut.sounded=true;onLaugh(frog);}
  return t>=CAPTURE.end;
}
