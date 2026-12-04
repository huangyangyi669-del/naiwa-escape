// 模块 16 · 房门。动画、视线、碰撞、寻路和声音都使用同一状态。
import { SETTINGS as C } from './config.mjs';
import { investigateAt } from './frog.mjs';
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
  level.map=mapWithDoor(level.map,door,closed?'##':level.layoutMap[door.y].slice(door.x,door.x+2));
  door.closed=closed;
}
function mapWithDoor(map,{x,y},tiles){
  return map.map((row,index)=>index===y?row.slice(0,x)+tiles+row.slice(x+2):row);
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
  if(action==='slam')startDoorInvestigation(run,door);
}

export function startDoorInvestigation(run,door,source){
  run.frog.doorInvestigation={door,source};
}

function nearestApproach(map,layout,frog,door,source){
  const approachMap=mapWithDoor(map,door,'##');
  const candidates=[];
  for(const x of [door.x+.5,door.x+1.5]){
    if(tile(layout,x,door.y-.5)!=='.'||tile(layout,x,door.y+1.5)!=='.')continue;
    for(const side of [-1,1]){
      const approach={x,y:door.y+.5+side},inside={x,y:door.y+.5-side};
      const route=pathTo(approachMap,frog,approach);
      if(route)candidates.push({door,approach,inside,route});
    }
  }
  // For an item inside a room, prefer the approach that opens toward that room.
  const wrongSide=step=>source&&Math.sign(source.y-door.y-.5)!==Math.sign(step.inside.y-door.y-.5);
  return candidates.sort((a,b)=>Number(Boolean(wrongSide(a)))-Number(Boolean(wrongSide(b)))
    ||a.route.length-b.route.length||distance(frog,a.approach)-distance(frog,b.approach))[0];
}

function planDoorRoute(run,visit){
  const {level,frog}=run;
  const layout=level.layoutMap;
  // If a closed room door blocks the way, go to the first barrier along the route.
  let step=nearestApproach(level.map,layout,frog,visit.door,visit.source);
  if(!step){
    step=nearestApproach(layout,layout,frog,visit.door,visit.source);
    if(!step)return false;
    for(const point of step.route){
      const barrier=(run.doors??[]).find(door=>door.closed&&Math.floor(point.y)===door.y&&point.x>door.x&&point.x<door.x+2);
      if(!barrier)continue;
      step=nearestApproach(level.map,layout,frog,barrier);
      break;
    }
  }
  if(!step||!investigateAt(frog,step.approach,level.map))return false;
  visit.map=level.map;
  visit.step=step;
  visit.readyAt=null;
  return true;
}

function enterInvestigatedRoom(run,visit){
  const {frog,level}=run;
  if(visit.source&&investigateAt(frog,visit.source,level.map)){
    visit.entered=true;
    visit.map=level.map;
    return;
  }
  frog.doorInvestigation=null;
  investigateAt(frog,visit.step.inside,level.map);
}

// Floor-wide noises take priority over ordinary sounds. The latest one sets the target.
export function updateDoorInvestigation(run){
  const {frog,level}=run;
  const visit=frog.doorInvestigation;
  if(!visit)return;
  if(visit.entered){
    if(!frog.route.length)frog.doorInvestigation=null;
    else if(visit.map!==level.map&&!investigateAt(frog,visit.source,level.map)){
      visit.entered=false;
      visit.step=null;
    }else{
      visit.map=level.map;
      return;
    }
    if(visit.entered)return;
  }
  if(visit.step?.door===visit.door&&visit.step.opening&&!visit.door.closed){
    enterInvestigatedRoom(run,visit);
    return;
  }
  if(visit.map!==level.map&&!planDoorRoute(run,visit)){
    frog.doorInvestigation=null;
    return;
  }
  const {door,approach,inside}=visit.step;
  if(distance(frog,approach)>.16)return;
  if(!door.closed){
    if(door===visit.door)enterInvestigatedRoom(run,visit);
    return;
  }
  visit.readyAt??=run.time+.85;
  frog.a=inside.y>approach.y?Math.PI/2:-Math.PI/2;
  frog.search=Math.max(frog.search,1);
  if(run.time<visit.readyAt||door.action)return;
  door.swing=inside.y>approach.y?1:-1;
  moveDoor(door,'open',run.time);
  visit.step.opening=true;
}
