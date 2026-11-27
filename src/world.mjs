// 模块 03 · 地图几何、碰撞、视线和寻路。渲染与追捕共用同一张地图。
import { SETTINGS as C } from './config.mjs';
export const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
export const angleTo = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
export const wrapAngle = (a) => Math.atan2(Math.sin(a),Math.cos(a));
export const tile = (map,x,y) => map[Math.floor(y)]?.[Math.floor(x)] ?? '#';
const solidHeights={'#':C.wallHeight,c:C.coverHeight,d:.80,p:1.04};
export const heightAt = (map,x,y) => solidHeights[tile(map,x,y)] ?? 0;
export function blocked(map,x,y,radius) {
  return [-radius,0,radius].some(dx=>[-radius,0,radius].some(dy=>heightAt(map,x+dx,y+dy)>0));
}
export function moveBody(map,body,dx,dy,radius) {
  if(!blocked(map,body.x+dx,body.y,radius)) body.x+=dx;
  if(!blocked(map,body.x,body.y+dy,radius)) body.y+=dy;
}
export function hasSight(map,from,to,eyeFrom,eyeTo) {
  const count=Math.ceil(distance(from,to)/.045);
  for(let i=1;i<count;i++){
    const t=i/count;
    const h=heightAt(map,from.x+(to.x-from.x)*t,from.y+(to.y-from.y)*t);
    if(h>=eyeFrom+(eyeTo-eyeFrom)*t) return false;
  }
  return true;
}
// BFS 返回可以走到目标的格心。看到或听到玩家时只向合法通道移动。
export function pathTo(map,from,to) {
  const sx=Math.floor(from.x),sy=Math.floor(from.y),tx=Math.floor(to.x),ty=Math.floor(to.y);
  if(heightAt(map,tx,ty)>0) return null;
  const start=sy*map[0].length+sx, goal=ty*map[0].length+tx, width=map[0].length;
  const queue=[start], previous=new Map([[start,null]]);
  for(let i=0;i<queue.length&&!previous.has(goal);i++){
    const key=queue[i],x=key%width,y=Math.floor(key/width);
    for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
      const nx=x+dx,ny=y+dy,n=ny*width+nx;
      if(!heightAt(map,nx,ny)&&!previous.has(n)){previous.set(n,key);queue.push(n);}
    }
  }
  if(!previous.has(goal)) return null;
  const route=[];
  for(let n=goal;n!==start;n=previous.get(n)) route.unshift({x:n%width+.5,y:Math.floor(n/width)+.5});
  route.push({x:to.x,y:to.y});
  return route;
}
