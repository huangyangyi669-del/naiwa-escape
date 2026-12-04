// 模块 02 · 教学楼楼层、房间和谜题。地图坐标从 0 开始。
// # 为墙，c 为矮柜，d 为课桌，p 为讲台。房间名标在通往走廊的门边。
import { SOUND } from './config.mjs';

const point=(x,y)=>({x:x+.5,y:y+.5});
const item=(id,x,y,name,kind,extra={})=>({id,...point(x,y),name,kind,...extra});
const lock=(x,y,name,rule)=>item('exit',x,y,name,'exit',{rule});
const turns=list=>list.map(([x,y])=>point(x,y));
// Each point is inside a different room and faces back towards the corridor.
const roomSpawns=list=>list.map(([x,y])=>({...point(x,y),a:y<5?Math.PI/2:-Math.PI/2}));

export function choosePlayerSpawn(level,random=Math.random){
  return level.playerSpawns[Math.floor(random()*level.playerSpawns.length)];
}

// 抽屉从家具南侧打开。交互点放在家具外的走道上，家具本身仍有碰撞。
const inspect=(id,x,y,name,kind,tag,extra={})=>({
  id,x:x+.5,y:y+1.23,name,kind,fixture:{x,y,tag},...extra,
});
const roomDoors=[[3,5],[10,5],[17,5],[3,9],[11,9],[18,9]];

function plan(names,{shortcuts=[],furniture=[]}={}){
  const width=23,height=15;
  const grid=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>
    x===0||x===width-1||y===0||y===height-1||y===5||y===9||
    ((y<5||y>9)&&(x===8||x===15))?'#':'.'));
  for(const [x,y] of roomDoors)grid[y][x]=grid[y][x+1]='.';
  for(const [x,y] of shortcuts)grid[y][x]='.';
  for(const [x,y,kind] of furniture)grid[y][x]=kind;
  return {
    map:grid.map(row=>row.join('')),
    rooms:roomDoors.map(([x,y],index)=>({x,y,name:names[index]})),
  };
}

export const LEVELS=[
  {
    title:'4F Study Hall',color:[74,110,129],
    ...plan(['Study Hall','Small Classroom','East Study Hall','Records Room','Reading Room','Stairwell Lobby'],{
      shortcuts:[[8,3],[15,11]],
      furniture:[[2,1,'p'],[4,2,'d'],[5,2,'d'],[6,2,'d'],[2,3,'d'],[5,3,'d'],[6,3,'d'],
        [4,8,'c'],[11,2,'d'],[12,2,'d'],[19,2,'d'],[2,11,'c'],[12,11,'d'],[20,11,'c']],
    }),
    spawn:{...point(4,6),a:-Math.PI/2},frog:{...point(17,7),a:0},
    playerSpawns:roomSpawns([[11,3],[21,1],[3,12],[11,12]]),
    patrol:turns([[20,7],[13,7],[18,3],[18,11],[10,7],[11,3],[16,7]]),
    objective:'Search the lectern and the desk labeled Seating Chart to find the stairwell code.',
    items:[
      inspect('order',2,1,'Search Lectern Drawer','note','Duty Log',{text:'Duty log: Read the digits for seats B2, A1, and C3 in that order. The seating chart is in the labeled desk drawer.'}),
      inspect('chart',4,2,'Search Desk Drawer','note','Seating Chart',{text:'Seating chart: A1 = 4, A2 = 1, A3 = 7. B1 = 2, B2 = 6, B3 = 5. C1 = 0, C2 = 3, C3 = 9.'}),
      item('chair',12,10,'Move Folding Chair','noise',{radius:SOUND.metal,text:'The chair scrapes across the tiles.'}),
      lock(21,7,'Stairwell Keypad','code'),
    ],
    code:'649',
  },
  {
    title:'3F Equipment Room',color:[89,110,91],
    ...plan(['Workshop','Equipment Room','Empty Classroom','Storage Room','Prep Room','Stairwell Lobby'],{
      shortcuts:[[8,2],[8,3],[15,12]],
      furniture:[[2,1,'p'],[5,2,'c'],[10,2,'c'],[12,2,'c'],[13,2,'c'],
        [10,4,'c'],[18,3,'d'],[6,11,'c'],[13,11,'c'],[18,8,'c']],
    }),
    spawn:{...point(3,6),a:-Math.PI/2},frog:{...point(19,7),a:Math.PI},
    playerSpawns:roomSpawns([[21,1],[3,12],[11,12],[21,13]]),
    patrol:turns([[20,7],[13,7],[10,3],[18,11],[8,7],[19,3]]),
    objective:'Read the checkout log in the Workshop to find the hidden stairwell key.',
    items:[
      inspect('memo',2,1,'Read Checkout Log','note','Checkout Log',{text:'The spare stairwell key is in the Ball Storage cabinet next door. The cabinet sticks and bangs when opened. Use the east door of the Workshop.'}),
      inspect('supplies',10,2,'Check Cleaning Cabinet','note','Cleaning',{text:'There are only a few rags inside.'}),
      inspect('key',12,2,'Open Ball Storage Cabinet','pickup','Ball Storage',{reward:'key',radius:SOUND.metal,alertDoor:'Equipment Room',text:'You found the stairwell key. Naiwa heard the cabinet bang and will check this room.'}),
      item('fan',3,11,'Start Rattling Fan','lure',{radius:SOUND.fan,seconds:7}),
      lock(21,7,'Stairwell Door','key'),
    ],
  },
  {
    title:'2F Broadcast Room',color:[103,98,132],
    ...plan(['Archives','Broadcast Room','Supply Room','Reading Room','Staff Lounge','Stairwell Lobby'],{
      shortcuts:[[8,2],[15,3]],
      furniture:[[3,1,'p'],[6,2,'c'],[12,2,'c'],[19,1,'c'],[20,2,'c'],
        [4,11,'d'],[6,11,'d'],[14,7,'c'],[12,11,'c'],[20,11,'d']],
    }),
    spawn:{...point(3,6),a:-Math.PI/2},frog:{...point(18,7),a:Math.PI},
    playerSpawns:roomSpawns([[3,12],[11,12],[16,13]]),
    patrol:turns([[19,7],[12,7],[14,3],[18,11],[11,11],[8,7]]),
    objective:'Read the zone chart in the Archives, find the tape in the Supply Room, then choose a zone in the Broadcast Room.',
    items:[
      inspect('zones',3,1,'Read Zone Chart','note','Zone Chart',{text:'A = East Supply Room. B = Northwest Archives. C = Central Broadcast Room. The stairs are at the east end. To unlock the door, play the test tape in the zone farthest from the stairs. The tape is in the east Supply Room.'}),
      inspect('reel',19,1,'Search Tape Cabinet','pickup','Test Tape',{reward:'reel',radius:SOUND.drawer,alertDoor:'Supply Room',text:'You found the test tape. Naiwa heard the cabinet bang and will check this room.'}),
      item('broadcast',11,3,'Use Broadcast Console','broadcast'),
      lock(21,7,'Stairwell Interlock','broadcast'),
    ],
    speakers:{A:point(18,3),B:point(2,2),C:point(12,4)},
  },
  {
    title:'1F Lobby',color:[124,100,79],
    ...plan(['Broadcast Office','Power Room','Security Office','Duty Office','Waiting Area','Exit Hall'],{
      shortcuts:[[8,2],[15,2],[8,11],[15,11],[15,12]],
      furniture:[[2,1,'p'],[6,2,'c'],[12,1,'c'],[18,2,'c'],[3,10,'p'],[6,11,'d'],
        [12,11,'d'],[17,8,'c'],[18,10,'c'],[19,12,'d']],
    }),
    spawn:{...point(3,8),a:Math.PI/2},frog:{...point(18,7),a:Math.PI},
    playerSpawns:roomSpawns([[4,2],[21,1],[11,12]]),
    patrol:turns([[20,7],[20,11],[18,11],[12,7],[17,3],[9,7]]),
    objective:'Find the spare fuse in the south Duty Office, then go to the north Power Room.',
    items:[
      inspect('fuse',3,10,'Search Duty Desk Drawer','pickup','Spare Fuse',{reward:'fuse',text:'You found the spare fuse. The duty log says to install it in the north Power Room, start the northwest broadcast, and wait for Naiwa to move away before powering the exit.'}),
      item('main-panel',11,3,'Use Main Breaker','main'),
      item('can',18,11,'Kick Empty Can','noise',{model:'can',radius:SOUND.metal,text:'The can rattles across the tiles.'}),
      lock(21,12,'School Exit','main'),
    ],
    speakers:{B:point(2,2)},
  },
];
