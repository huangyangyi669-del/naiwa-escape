// 模块 18 · 正式楼层地图，显示建筑、房门和玩家方向。
import { t } from './i18n.mjs';

export function drawFloorMap(ctx, run, showLabels=false){
  const {width,height}=ctx.canvas;
  const layout=run.level.layoutMap;
  const cell=Math.min(width/layout[0].length,height/layout.length);
  const left=(width-layout[0].length*cell)/2;
  const top=(height-layout.length*cell)/2;
  const x=column=>left+column*cell;
  const y=row=>top+row*cell;

  ctx.fillStyle='#0b151b';
  ctx.fillRect(0,0,width,height);
  for(const [row,tiles] of layout.entries()){
    for(let column=0;column<tiles.length;column++){
      const tile=tiles[column];
      ctx.fillStyle=tile==='#'?'#617477':tile==='.'?'#202d32':'#34444a';
      ctx.fillRect(x(column),y(row),cell,cell);
    }
  }
  for(const door of run.doors){
    ctx.fillStyle=door.closed?'#e5b780':'#9db4a9';
    const thickness=cell*(door.closed?.24:.11);
    ctx.fillRect(x(door.x+.15),y(door.y+.5)-thickness/2,cell*1.7,thickness);
    if(showLabels){
      const labelY=door.y+(door.y<layout.length/2?-2.2:2.7);
      ctx.fillStyle='#d6e4df';
      ctx.font=`600 ${cell*.39}px system-ui, sans-serif`;
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillText(t(door.name),x(door.x+1),y(labelY),cell*5.7);
    }
  }

  ctx.save();
  ctx.translate(x(run.player.x),y(run.player.y));
  ctx.rotate(run.player.a);
  ctx.fillStyle='#92ddd9';
  ctx.strokeStyle='#10191b';
  ctx.lineWidth=cell*.09;
  ctx.beginPath();
  ctx.moveTo(cell*.58,0);
  ctx.lineTo(-cell*.36,cell*.37);
  ctx.lineTo(-cell*.18,0);
  ctx.lineTo(-cell*.36,-cell*.37);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
