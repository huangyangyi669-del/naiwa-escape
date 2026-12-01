// 模块 16 · 房门。动画、视线、碰撞、寻路和声音都使用同一状态。
import { SETTINGS as C, SOUND } from './config.mjs';
import { canSeePlayer,hear,investigateAt } from './frog.mjs';
import { distance,pathTo,tile } from './world.mjs';
import { t } from './i18n.mjs';

export function makeDoor({x,y,name}){
  return {x,y,name,progress:0,closed:false,action:null,swing:1};
}

export function doorHandle(door,player){
  return {
    kind:'room-door', name:t('{room} Door',{room:t(door.name)}), door,
    x:Math.min(door.x+1.72,Math.max(door.x+.28,player.x)),
    y:player.y<door.y+.5?door.y-.08:door.y+1.08,
  };
}
export function moveDoor(door,action,time){
  if(door.action||door.closed!==(action==='open'))return;
  door.action=action;
  door.started=time;
}
function occupiesDoor(body,door,radius){
  return body.x+radius>door.x&&body.x-radius<door.x+2
    &&body.y+radius>door.y&&body.y-radius<door.y+1;
}
function changeMap(level,door,closed){
  const {x,y}=door;
  const row=level.map[y];
  const opening=closed?'##':level.layoutMap[y].slice(x,x+2);
  level.map=level.map.map((line,index)=>index===y?row.slice(0,x)+opening+row.slice(x+2):line);
  door.closed=closed;
}
function refreshRoute(run){
  const {frog,level}=run;
  if(frog.target)frog.route=pathTo(level.map,frog,frog.target)??[];
}
export function updateDoor(run,door,onSound){
  if(!door.action)return;
  const action=door.action,opening=action==='open';
  const seconds=opening?.34:action==='quiet'?.65:.16;
  const fraction=Math.min(1,(run.time-door.started)/seconds);
  door.progress=opening?1-fraction:fraction;
  if(fraction<1)return;
  door.action=null;
  if(!opening&&(occupiesDoor(run.player,door,C.playerRadius)||occupiesDoor(run.frog,door,.16))){
    door.progress=0;
    return 'Someone is in the doorway.';
  }
  changeMap(run.level,door,!opening);
  refreshRoute(run);
  const sound={x:door.x+1,y:door.y+.5};
  onSound(sound,action);
  if(action!=='slam')return;
  // The audible anchor is on Naiwa's side of the closed doorway, so it remains reachable.
  const {frog,level,player}=run;
  const fromNorth=frog.y<sound.y;
  const y=fromNorth?door.y-.5:door.y+1.5;
  const acrossY=fromNorth?door.y+1.5:door.y-.5;
  const x=[door.x+.5,door.x+1.5].find(x=>tile(level.map,x,y)==='.'&&tile(level.map,x,acrossY)==='.');
  if(x===undefined)return;
  if(frog.mode==='chase'&&!canSeePlayer(frog,player,level.map)){
    frog.mode='search';
    frog.search=2.3;
  }
  const approach={x,y},inside={x,y:acrossY};
  if(hear(frog,approach,SOUND.metal,level.map))frog.doorInvestigation={door,approach,inside,readyAt:null};
}

// A heard slam is the only action that queues a push. Sight or another sound can interrupt it.
export function updateDoorInvestigation(run){
  const {frog,level}=run;
  const visit=frog.doorInvestigation;
  if(!visit)return;
  const {door,approach,inside}=visit;
  if(frog.mode!=='investigate'||!frog.target||distance(frog.target,approach)>.05){
    frog.doorInvestigation=null;
    return;
  }
  if(!door.closed){
    if(visit.opening)investigateAt(frog,inside,level.map);
    else frog.doorInvestigation=null;
    return;
  }
  if(visit.opening||distance(frog,approach)>.16)return;
  visit.readyAt??=run.time+.85;
  frog.a=inside.y>approach.y?Math.PI/2:-Math.PI/2;
  frog.search=Math.max(frog.search,1);
  if(run.time<visit.readyAt||door.action)return;
  door.swing=inside.y>approach.y?1:-1;
  moveDoor(door,'open',run.time);
  visit.opening=true;
}
