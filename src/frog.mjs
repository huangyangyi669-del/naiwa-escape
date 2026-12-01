// 模块 05 · 奶蛙的行动与警戒。听声只会调查，真正看到玩家才会填充红环。
import { SETTINGS as C } from './config.mjs';
import { distance,angleTo,wrapAngle,hasSight,pathTo,moveBody } from './world.mjs';
export function createFrog(spawn) {
  return {...spawn, mode:'wander', target:null, route:[], refresh:0, wait:0, search:0, lastSeen:null, alert:0, visible:false, laughIn:C.laughInterval};
}
export function canSeePlayer(frog,player,map){
  if(distance(frog,player)>C.viewRange || Math.abs(wrapAngle(angleTo(frog,player)-frog.a))>C.viewAngle*.5)return false;
  return hasSight(map,frog,player,C.eye,player.crouched?C.crouchingEye:C.standingEye);
}
export function hear(frog,pos,range,map){
  if(frog.doorInvestigation||frog.mode==='chase'||range<=0) return false;
  const throughWall=!hasSight(map,frog,pos,1.2,1.2);
  if(distance(frog,pos)>range*(throughWall?.72:1))return false;
  return investigateAt(frog,pos,map);
}
export function investigateAt(frog,pos,map){
  const route=pathTo(map,frog,pos);
  if(!route)return false;
  setTarget(frog,pos,route);
  frog.mode='investigate';frog.visible=false;frog.wait=0;frog.search=1.65;
  return true;
}
function setTarget(frog,target,route){
  frog.target={x:target.x,y:target.y};
  frog.route=route;
}
function turn(frog,target,dt,speed){
  const error=wrapAngle(angleTo(frog,target)-frog.a);
  frog.a=wrapAngle(frog.a+Math.max(-speed*dt,Math.min(speed*dt,error)));
}
function wander(frog,map,points,dt){
  if(frog.route.length)return;
  if(frog.wait>0){frog.wait-=dt;frog.a=wrapAngle(frog.a+dt*.6);return;}
  const candidates=points.filter(point=>distance(frog,point)>1.2);
  const next=candidates[Math.floor(Math.random()*candidates.length)];
  if(next)setTarget(frog,next,pathTo(map,frog,next)??[]);
  frog.wait=.25+Math.random()*1.1;
}
export function updateFrog(frog,player,level,dt,{training=false,listen=()=>{}}={}){
  frog.laughIn-=dt;
  if(frog.laughIn<=0){frog.laughIn+=C.laughInterval;listen(frog);}
  frog.visible=canSeePlayer(frog,player,level.map);
  frog.alert=Math.min(1,Math.max(0,frog.alert+(frog.visible?dt/C.catchSeconds:-dt/C.coolSeconds)));
  if(training)return;
  frog.refresh-=dt;
  if(frog.visible&&!frog.doorInvestigation){
    frog.mode='chase';frog.lastSeen={x:player.x,y:player.y};
    if(frog.refresh<=0){setTarget(frog,player,pathTo(level.map,frog,player)??[]);frog.refresh=.18;}
  } else if(frog.mode==='chase'){
    frog.mode='search';frog.search=2.3;
    if(frog.lastSeen)setTarget(frog,frog.lastSeen,pathTo(level.map,frog,frog.lastSeen)??[]);
  }
  if(frog.mode==='wander')wander(frog,level.map,level.patrol,dt);
  if(frog.route.length){
    const next=frog.route[0];
    const d=distance(frog,next);
    if(d<.045){frog.route.shift();return;}
    turn(frog,next,dt,frog.mode==='chase'?6:4.4);
    const speed={wander:1.16,investigate:2.4,search:1.62,chase:2.9}[frog.mode];
    const amount=Math.min(d,dt*speed);
    moveBody(level.map,frog,(next.x-frog.x)*amount/d,(next.y-frog.y)*amount/d,.16);
  } else if(frog.mode==='investigate'||frog.mode==='search') {
    frog.a=wrapAngle(frog.a+dt*1.43);frog.search-=dt;
    if(frog.search<=0)frog.mode='wander';
  }
}
