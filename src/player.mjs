// 模块 04 · 玩家控制。Enter 切换姿势，按住 Shift 冲刺，鼠标或方向键转向。
import { SETTINGS as C } from './config.mjs';
import { moveBody, distance, wrapAngle } from './world.mjs';
const controlCodes=new Set(['KeyW','KeyA','KeyS','KeyD','KeyF','Enter','ShiftLeft','ShiftRight','ArrowLeft','ArrowRight','Escape']);
export function createControls(view,enabled,onInteract,onPause) {
  const keys=new Set();
  let turn=0, wantsCrouch=false;
  function clear(){keys.clear();turn=0;wantsCrouch=false;}
  window.addEventListener('keydown',event=>{
    if(!enabled()||!controlCodes.has(event.code))return;
    event.preventDefault();
    keys.add(event.code);
    if(event.repeat)return;
    if(event.code==='Enter') wantsCrouch=true;
    if(event.code==='KeyF') onInteract();
    if(event.code==='Escape') onPause();
  });
  window.addEventListener('keyup',event=>keys.delete(event.code));
  window.addEventListener('blur',clear);
  document.addEventListener('mousemove',event=>{
    if(enabled()&&document.pointerLockElement===view) turn+=event.movementX*.0025;
  });
  view.addEventListener('click',()=>{
    if(!enabled()||document.pointerLockElement===view)return;
    try { const result=view.requestPointerLock?.(); result?.catch(()=>{}); } catch {}
  });
  return { keys,clear,getTurn(){const x=turn;turn=0;return x;},toggleRequested(){const x=wantsCrouch;wantsCrouch=false;return x;} };
}
export function movePlayer(player,controls,map,dt){
  const {keys}=controls;
  if(controls.toggleRequested())player.crouched=!player.crouched;
  const target=player.crouched?C.crouchingEye:C.standingEye;
  player.cameraHeight+=(target-player.cameraHeight)*Math.min(1,dt*14);
  player.a=wrapAngle(player.a+controls.getTurn()+dt*2.2*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))));
  let forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
  let side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const magnitude=Math.hypot(forward,side);
  player.sprinting=!player.crouched&&magnitude>0&&(keys.has('ShiftLeft')||keys.has('ShiftRight'));
  if(magnitude===0)return 0;
  forward/=magnitude;side/=magnitude;
  const speed=player.crouched?C.crouch:player.sprinting?C.sprint:C.walk;
  const before={x:player.x,y:player.y};
  moveBody(map,player,(Math.cos(player.a)*forward-Math.sin(player.a)*side)*speed*dt,
    (Math.sin(player.a)*forward+Math.cos(player.a)*side)*speed*dt,C.playerRadius);
  return distance(before,player);
}
