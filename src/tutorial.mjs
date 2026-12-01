// 模块 08 · 四楼基础和进阶教学。
import { updateFrog } from './frog.mjs';
import { makeDoor,moveDoor,updateDoor,updateDoorInvestigation } from './doors.mjs';
import { pathTo } from './world.mjs';

export const ADVANCED_DRILL=2;
export const DRILLS=[
  {
    title:'Practice 1 · Crouch Behind Cover',
    text:'The cabinet hides you when you crouch. Press Enter and wait for the red ring to drain.',
    player:{x:3.5,y:8.5,a:0},frog:{x:6.5,y:8.5,a:Math.PI},alert:.37,
  },
  {
    title:'Practice 2 · Sprint Out of Sight',
    text:'Hold Shift + S to sprint backward until the red ring starts to drain. Naiwa can hear you sprint.',
    player:{x:5.5,y:7.5,a:0},frog:{x:10,y:7.5,a:Math.PI},alert:.37,
  },
  {
    title:'Advanced · One Door, Two Outcomes',
    text:'Press F at the open door. Close it gently or slam it. The camera will show what Naiwa does on the other side.',
  },
];
export function drillSucceeded(run,moved){
  if(run.drill===0) return run.player.crouched&&!run.frog.visible&&run.frog.alert<=.27;
  if(run.drill===1) {
    if(run.player.sprinting&&moved>0)run.drillSprinted=true;
    return run.drillSprinted&&!run.frog.visible&&run.frog.alert<=.34;
  }
  return false;
}

// 进阶练习用同一个起点比较两种关门动作，观察真实寻路和听觉反馈。
const doorX=3,doorY=5;
export function setupDoorPractice(level){
  return {
    level:{...level,layoutMap:level.map,items:[{
      id:'practice-door',kind:'practice-door',name:'Practice Door',x:doorX+.5,y:doorY+.29,
    }]},
    player:{x:doorX+.5,y:doorY-.85,a:Math.PI/2},
    frog:{x:doorX+.5,y:doorY+2.58,a:-Math.PI/2,alert:.5},
    door:makeDoor({x:doorX,y:doorY,name:'Practice'}),
  };
}
export function closePracticeDoor(run,style){
  const door=run.practiceDoor;
  if(door.style)return;
  door.style=style;
  const target={x:door.x+5.5,y:door.y+2.5};
  run.frog.target=target;
  run.frog.route=pathTo(run.level.map,run.frog,target)??[];
  moveDoor(door,style,run.time);
}
export function updateDoorPractice(run,dt,playDoorSound){
  const door=run.practiceDoor;
  if(!door.style)return false;
  updateDoor(run,door,playDoorSound);
  if(!door.closed&&door.watchSince===undefined)return false;
  if(door.watchSince===undefined){
    door.watchSince=run.time;
    run.practiceCamera={x:2.15,y:7.85,h:2.12,target:{x:4.45,y:1.15,z:6.56}};
  }
  updateDoorInvestigation(run);
  updateFrog(run.frog,run.player,run.level,dt);
  if(door.style==='quiet')return run.time-door.watchSince>=3.4;
  if(!door.closed&&run.frog.y<door.y){
    door.enteredAt??=run.time;
    return run.time-door.enteredAt>=.75;
  }
  return false;
}
