// 模块 07 · 第一人称 3D 渲染。向每列屏幕投射射线，按深度绘制墙、矮掩体与物品。
// 地面扇形按世界坐标投影，会被墙截断。修改视觉效果通常只需编辑本文件。
import { SETTINGS as C } from './config.mjs';
import { tile, distance, heightAt } from './world.mjs';
const NEAR=.07;
const rgba=(rgb,a)=>'rgba('+rgb.join(',')+','+a+')';
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
function makeSprite(width,height,paint){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  paint(canvas.getContext('2d'));return canvas;
}
function ellipse(ctx,x,y,rx,ry,fill){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
}
function frogArt(ctx){
  const skin=ctx.createLinearGradient(21,20,137,152);
  skin.addColorStop(0,'#e1b743');skin.addColorStop(.45,'#a58935');skin.addColorStop(1,'#383420');
  ellipse(ctx,80,178,59,8,'#060909b0');
  ellipse(ctx,51,166,23,12,'#544a24');ellipse(ctx,110,166,24,12,'#514726');
  ctx.beginPath();ctx.moveTo(80,12);
  ctx.bezierCurveTo(113,9,121,41,126,74);
  ctx.bezierCurveTo(155,111,148,156,111,164);
  ctx.bezierCurveTo(84,176,26,165,17,140);
  ctx.bezierCurveTo(5,113,22,81,34,62);
  ctx.bezierCurveTo(42,30,52,15,80,12);ctx.fillStyle=skin;ctx.fill();
  ellipse(ctx,82,124,43,35,'#d3c794a8');
  ellipse(ctx,31,112,13,26,'#75602d');ellipse(ctx,128,112,13,26,'#675027');
  ellipse(ctx,53,51,14,12,'#536444');ellipse(ctx,104,49,14,12,'#5e7348');
  ellipse(ctx,54,50,6.5,7.5,'#0d1111');ellipse(ctx,104,48,6.5,7.5,'#0d1111');
  ellipse(ctx,56,46.5,2,2,'#d1f5b9');ellipse(ctx,106,45,2,2,'#d1f5b9');
  ctx.beginPath();ctx.moveTo(48,70);ctx.quadraticCurveTo(77,83,113,66);
  ctx.bezierCurveTo(111,105,74,114,51,87);ctx.closePath();ctx.fillStyle='#141016';ctx.fill();
  ctx.beginPath();ctx.moveTo(52,73);ctx.quadraticCurveTo(77,83,108,70);ctx.lineTo(102,80);ctx.quadraticCurveTo(75,92,55,81);ctx.fillStyle='#e8dbaf';ctx.fill();
}
const palette={exit:'#e1b47a',note:'#9bd5c8',noise:'#d5a46c',pickup:'#cc9569',broadcast:'#92bbd3',main:'#ffac69',lure:'#cda17d'};
function objectArt(kind){
  return makeSprite(76,77,ctx=>{
    const color=palette[kind]??'#b2cccc';
    ellipse(ctx,37,69,28,6,'#05090baa');
    if(kind==='note'){
      ctx.fillStyle='#253e41';ctx.fillRect(12,11,51,50);ctx.fillStyle=color;ctx.fillRect(17,15,41,42);
      ctx.fillStyle='#38514a';for(let y=24;y<51;y+=7)ctx.fillRect(23,y,y%2===0?27:21,2);
    } else if(kind==='exit'){
      ctx.fillStyle='#3a3130';ctx.fillRect(15,3,46,66);ctx.strokeStyle=color;ctx.lineWidth=3;ctx.strokeRect(16,5,43,63);
      ctx.fillStyle='#f4d699';ctx.fillRect(47,36,5,9);ctx.fillRect(25,8,24,5);
    } else {
      ctx.fillStyle='#202e34';ctx.fillRect(8,16,60,51);
      ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(9,17,58,48);
      if(kind==='lure'){
        ellipse(ctx,38,40,19,19,'#364648');
        for(let i=0;i<4;i++){ctx.save();ctx.translate(38,40);ctx.rotate(i*Math.PI*.5);ellipse(ctx,1,-10,4,9,color);ctx.restore();}
        ellipse(ctx,38,40,4,4,'#e6d0a1');
      } else {
        ctx.fillStyle=color;ctx.fillRect(15,23,46,9);ctx.fillStyle='#859ea2';
        for(let x=17;x<58;x+=12){ctx.fillRect(x,39,7,6);ctx.fillRect(x,50,7,4);}
      }
    }
  });
}
export function createRenderer(canvas){
  const ctx=canvas.getContext('2d',{alpha:false});
  const frogImage=makeSprite(160,187,frogArt);
  const objects=new Map(Object.keys(palette).map(key=>[key,objectArt(key)]));
  let w,h,focal,horizon,player,forwardX,forwardY;
  function resize(){
    const width=clamp(Math.round(canvas.clientWidth),300,900);
    const height=Math.max(220,Math.round(width*canvas.clientHeight/Math.max(1,canvas.clientWidth)));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    w=width;h=height;focal=w*.72;horizon=h*.51;
  }
  const cameraPoint=(x,y)=>{
    const dx=x-player.x,dy=y-player.y;
    return {d:dx*forwardX+dy*forwardY,s:-dx*forwardY+dy*forwardX};
  };
  function polygon(points,z,color){
    const camera=points.map(p=>cameraPoint(p.x,p.y));
    const clipped=[];
    for(let i=0;i<camera.length;i++){
      const a=camera[i],b=camera[(i+1)%camera.length];
      if(a.d>=NEAR)clipped.push(a);
      if((a.d>=NEAR)!==(b.d>=NEAR)){
        const r=(NEAR-a.d)/(b.d-a.d);clipped.push({d:NEAR,s:a.s+(b.s-a.s)*r});
      }
    }
    if(clipped.length<3)return;
    ctx.beginPath();
    clipped.forEach((p,i)=>{
      const x=w*.5+focal*p.s/p.d,y=horizon+focal*(player.cameraHeight-z)/p.d;
      if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    });
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function floor(map,rgb,dark){
    const ceil=ctx.createLinearGradient(0,0,0,horizon);
    ceil.addColorStop(0,dark?'#111519':'#181f24');ceil.addColorStop(1,'#03070a');
    ctx.fillStyle=ceil;ctx.fillRect(0,0,w,horizon+1);
    const gradient=ctx.createLinearGradient(0,horizon,0,h);
    gradient.addColorStop(0,'#060a0c');gradient.addColorStop(1,dark?'#1a1e20':'#282d30');
    ctx.fillStyle=gradient;ctx.fillRect(0,horizon,w,h-horizon);
    for(let y=1;y<map.length-1;y++)for(let x=1;x<map[0].length-1;x++){
      const d=distance(player,{x:x+.5,y:y+.5});
      if(d>11||(x+y)%2)continue;
      polygon([{x,y},{x:x+.985,y},{x:x+.985,y:y+.985},{x,y:y+.985}],0,rgba(rgb,(dark?.10:.16)/(1+d*.13)));
    }
  }
  function cone(frog,map){
    const red=frog.visible;
    const vertices=[frog];
    for(let i=0;i<=46;i++){
      const a=frog.a+C.viewAngle*(i/46-.5);
      let d=.09;const dx=Math.cos(a),dy=Math.sin(a);
      while(d<C.viewRange && tile(map,frog.x+dx*d,frog.y+dy*d)!=='#')d+=.055;
      d=Math.min(C.viewRange,d-.055);vertices.push({x:frog.x+dx*d,y:frog.y+dy*d});
    }
    polygon(vertices,.012,red?'rgba(247,44,54,.49)':'rgba(227,245,246,.33)');
    polygon([frog,...vertices.slice(1).map(p=>({x:frog.x+(p.x-frog.x)*.87,y:frog.y+(p.y-frog.y)*.87}))],.013,red?'rgba(255,64,61,.13)':'rgba(231,247,250,.09)');
  }
  // DDA traverses one whole cell at a time. Varying wall heights allow light and sight above cover.
  function ray(map,cameraX){
    const vx=forwardX-forwardY*cameraX,vy=forwardY+forwardX*cameraX;
    const stepX=vx<0?-1:1,stepY=vy<0?-1:1;
    const scaleX=Math.abs(1/vx),scaleY=Math.abs(1/vy);
    let x=Math.floor(player.x),y=Math.floor(player.y);
    let rx=(vx<0?player.x-x:x+1-player.x)*scaleX;
    let ry=(vy<0?player.y-y:y+1-player.y)*scaleY;
    if(!Number.isFinite(rx))rx=Infinity;
    if(!Number.isFinite(ry))ry=Infinity;
    const hits=[];
    for(let i=0;i<48;i++){
      const side=rx<ry?0:1;
      let d;
      if(side===0){d=rx;x+=stepX;rx+=scaleX;}else{d=ry;y+=stepY;ry+=scaleY;}
      const t=tile(map,x,y);
      const height=heightAt(map,x,y);
      if(height){
        const coordinate=side===0?player.y+d*vy:player.x+d*vx;
        hits.push({d:Math.max(NEAR,d),side,t,height,u:coordinate-Math.floor(coordinate)});
      }
      if(t==='#'||d>25)break;
    }
    return hits;
  }
  function wallStrip(x,hit,rgb,dark){
    const {d,t,u,side,height:z}=hit;
    const bottom=horizon+focal*player.cameraHeight/d;
    const top=horizon+focal*(player.cameraHeight-z)/d;
    const shine=(dark?.57:1)*(side===0?1:.78)*Math.max(.13,1/(1+d*.22+d*d*.014));
    const accent=t==='#'?rgb:[118,92,68];
    const base=accent.map(v=>Math.floor(v*shine));
    ctx.fillStyle=rgba(base,1);ctx.fillRect(x,top,2.05,bottom-top);
    if(t==='#'){
      const middle=horizon+focal*(player.cameraHeight-1.05)/d;
      ctx.fillStyle=rgba(base.map(v=>Math.round(v*.8)),1);ctx.fillRect(x,middle,2.05,Math.max(0,bottom-middle));
      ctx.fillStyle=rgba(base.map(v=>Math.round(v*.56)),1);
      ctx.fillRect(x,middle,2.05,Math.max(1,.023*focal/d));
      ctx.fillRect(x,bottom-3,2.05,3);
    } else {
      const cap=horizon+focal*(player.cameraHeight-z+.10)/d;
      ctx.fillStyle=rgba(base.map(v=>Math.round(v*1.34)),1);ctx.fillRect(x,top,2.05,cap-top);
    }
    if(u<.032||u>.978){ctx.fillStyle='#0004';ctx.fillRect(x,top,2.05,bottom-top);}
  }
  function spriteProjection(object,image,height,base=0){
    const p=cameraPoint(object.x,object.y);if(p.d<NEAR)return null;
    const size=focal*height/p.d,width=size*image.width/image.height;
    const bottom=horizon+focal*(player.cameraHeight-base)/p.d;
    return {image,d:p.d,x:w*.5+focal*p.s/p.d-width/2,y:bottom-size,width,size};
  }
  function draw(state){
    resize();
    const observer=state.practiceCamera;
    player=observer?{x:observer.x,y:observer.y,cameraHeight:observer.h,
      a:Math.atan2(observer.target.z-observer.y,observer.target.x-observer.x)}:state.player;
    forwardX=Math.cos(player.a);forwardY=Math.sin(player.a);
    if(state.cinematic)horizon+=focal*(state.cinematic.target.y-player.cameraHeight)/Math.max(.5,distance(player,state.frog));
    const {level,frog,flags}=state;
    const dark=flags.main==='exit';
    floor(level.map,level.color,dark);
    if(!state.cinematic)cone(frog,level.map);
    const sprites=level.items.filter(obj=>objects.has(obj.kind)).map(obj=>spriteProjection(obj,objects.get(obj.kind),obj.kind==='exit'?1.73:obj.kind==='note'?.66:.94,obj.kind==='note'?1.0:0));
    sprites.push(spriteProjection(frog,frogImage,1.82));
    for(let x=0;x<w;x+=2){
      const hits=ray(level.map,(x-w*.5)/focal);
      const elements=[...hits,...sprites.filter(s=>s&&x+2>s.x&&x<s.x+s.width)].sort((a,b)=>b.d-a.d);
      for(const e of elements){
        if(!e.image){wallStrip(x,e,level.color,dark);continue;}
        const start=Math.max(x,e.x),width=Math.min(x+2,e.x+e.width)-start;
        if(width<=0)continue;
        ctx.globalAlpha=clamp(1.11-e.d*.052,.28,1);
        ctx.drawImage(e.image,(start-e.x)*e.image.width/e.width,0,width*e.image.width/e.width,e.image.height,start,e.y,width,e.size);
        ctx.globalAlpha=1;
      }
    }
    const light=ctx.createRadialGradient(w*.50,h*.51,0,w*.52,h*.52,Math.max(w,h)*.63);
    light.addColorStop(0,'transparent');light.addColorStop(.45,dark?'#0003':'#0001');light.addColorStop(1,dark?'#000e':'#000a');
    ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
    if(!state.cinematic&&frog.alert>0){ctx.strokeStyle='rgba(218,21,35,'+frog.alert*.62+')';ctx.lineWidth=Math.max(2,w*.012);ctx.strokeRect(0,0,w,h);}
    if(!state.cinematic){ctx.fillStyle='#eafaffaa';ctx.fillRect(w/2-2,h/2-2,4,4);}
  }
  return {draw};
}
