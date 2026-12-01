// 模块 12 · WebGL 教学楼场景。灯光、墙面和空间结构在这里调整。
import * as T from '../vendor/three.module.js';
import { SETTINGS as C } from './config.mjs';
import { heightAt, tile } from './world.mjs';
import { buildFrog } from './model.mjs';
import { getLanguage,t } from './i18n.mjs';
const rgb=(r,g,b)=>new T.Color().setRGB(r/255,g/255,b/255,T.SRGBColorSpace);
const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.82,...extra});
const box=new T.BoxGeometry(1,1,1);
const cylinder=new T.CylinderGeometry(1,1,1,16);
function block(parent,material,x,y,z,w,h,d,rotation=0){
  const mesh=new T.Mesh(box,material);
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.y=rotation;
  parent.add(mesh);return mesh;
}
// Canvas 生成教学楼的平铺纹理，本地运行无需再下载图片。
function texture(type,repeat=1){
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d');
  let seed=22825;
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  g.fillStyle=type==='floor'?'#b5afa0':type==='ceiling'?'#cec8ae':'#bcb69f';g.fillRect(0,0,256,256);
  for(let i=0;i<9500;i++){
    const n=random();g.fillStyle=n<.5?'#352e2721':'#f1e9cb37';
    g.fillRect(random()*256,random()*256,type==='floor'?1+random()*2.3:1+random()*4,1+random()*2);
  }
  if(type==='floor'||type==='ceiling'){
    g.fillStyle=type==='floor'?'#5b574b':'#6e6a59';g.fillRect(0,0,256,4);g.fillRect(0,0,4,256);
    g.fillStyle='#fcf5d150';g.fillRect(3,3,253,2);g.fillRect(3,3,2,253);
  }
  if(type==='wall'){
    const dg=g.createLinearGradient(0,0,0,256);
    dg.addColorStop(0,'#66604750');dg.addColorStop(.28,'#ded9b509');dg.addColorStop(.7,'#ded9b500');dg.addColorStop(1,'#544d3466');
    g.fillStyle=dg;g.fillRect(0,0,256,256);
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(repeat);t.anisotropy=4;return t;
}
function labelCanvas(text,bg,fg){
  const c=document.createElement('canvas');c.width=512;c.height=128;
  const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,512,128);g.fillStyle=fg;
  g.font='bold 56px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t(text),256,66,470);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map,toneMapped:false});
}
const theme={
  frame:mat('#403a2d'), base:mat('#77705a'), band:mat('#a3a080'), tile:mat('#5e6853'),
  door:mat('#786246'), glass:mat('#4d685f',{metalness:.26,roughness:.24}),
  steel:mat('#575c55',{metalness:.52,roughness:.46}), black:mat('#202721'), cream:mat('#aaa890'),
  yellow:mat('#cfbb6a'), red:mat('#903a26'), grid:mat('#6f6c56'), chalkboard:mat('#303e34'),
  tube:new T.MeshBasicMaterial({color:'#fff2c2'}), exit:new T.MeshBasicMaterial({color:'#67ba8c'}),
};
function roomEntrance(group,{x,y:z,name}){
  const sign=labelCanvas(name,'#303831','#e8e4ca');
  block(group,theme.frame,x+1,2.46,z+.50,2.04,.38,.18);
  block(group,sign,x+1,2.43,z+.50,1.14,.25,.206);
  for(const edge of [x+.035,x+1.965]){
    block(group,theme.frame,edge,1.15,z+.5,.07,2.3,1.02);
  }
  if(z===5&&/Study Hall|Classroom/.test(name)){
    const center=x+1.5;
    block(group,theme.base,center,1.73,1.035,2.70,1.07,.07);
    block(group,theme.chalkboard,center,1.73,1.079,2.60,.97,.026);
    block(group,theme.steel,center,1.213,1.095,2.64,.040,.135);
  }
}
function furniture(group,kind,x,z,top){
  if(kind==='d'){
    for(const dx of [-.39,.39])for(const dz of [-.37,.37]){
      block(group,theme.steel,x+dx,.38,z+dz,.039,.75,.039);
    }
    block(group,theme.door,x,top-.033,z,.97,.066,.94);
    block(group,theme.base,x,.671,z+.18,.75,.14,.52);
    block(group,theme.steel,x,.670,z+.455,.17,.026,.035);
    block(group,theme.door,x,.44,z+.26,.35,.043,.34);
    block(group,theme.door,x,.55,z+.445,.35,.23,.041);
    for(const dx of [-.145,.145])for(const dz of [.12,.39]){
      block(group,theme.steel,x+dx,.214,z+dz,.025,.43,.025);
    }
  }else{
    const wood=kind==='p'?theme.door:theme.base;
    block(group,wood,x,top*.48,z,.94,top*.96,.92);
    block(group,theme.door,x,top-.032,z,.97,.064,.96);
    for(const dx of [-.224,.224]){
      block(group,theme.frame,x+dx,top*.53,z+.464,.421,top*.73,.012);
      block(group,theme.steel,x+dx+(dx<0?.12:-.12),top*.58,z+.48,.026,.083,.039);
    }
  }
}
function prop(group,o){
  const x=o.x,z=o.y;
  if(o.kind==='practice-door')return;
  if(o.fixture){
    const {x:fx,y:fz,tag}=o.fixture;
    const placard=labelCanvas(tag,'#ded2ac','#372f26');
    block(group,placard,fx+.50,o.fixtureHeight-.125,fz+.99,.45,.112,.021);
    return;
  }
  if(o.kind==='exit'){
    block(group,theme.frame,x+.42,1.15,z,.99,2.3,.10,Math.PI/2);
    block(group,theme.door,x+.39,1.045,z,.82,2.06,.08,Math.PI/2);
    block(group,theme.steel,x+.30,1.0,z-.25,.10,.035,.11);
    block(group,labelCanvas('EXIT','#226149','#e4f6dc'),x+.32,2.31,z,.57,.16,.034,Math.PI/2);
    return;
  }
  if(o.kind==='note'){
    for(const dx of [-.29,.29])for(const dz of [-.20,.20]) block(group,theme.steel,x+dx,.43,z+dz,.036,.86,.036);
    block(group,theme.door,x,.875,z,.70,.045,.51);
    block(group,theme.cream,x+.02,.909,z,.31,.018,.22,-.22);
    return;
  }
  if(o.kind==='noise'){
    if(o.model==='can'){
      const can=new T.Mesh(cylinder,theme.red);
      can.position.set(x,.043,z);can.rotation.z=Math.PI/2;can.scale.set(.042,.135,.042);
      group.add(can);
      return;
    }
    block(group,theme.steel,x,.42,z,.31,.041,.36);
    block(group,theme.yellow,x,.68,z+.16,.30,.35,.065);
    for(const dx of [-.14,.14])for(const dz of [-.15,.15])block(group,theme.steel,x+dx,.22,z+dz,.032,.43,.032);
    return;
  }
  if(o.kind==='lure'){
    block(group,theme.steel,x,.06,z,.37,.12,.26);
    block(group,theme.steel,x,.40,z,.04,.63,.04);
    const guard=new T.Mesh(cylinder,theme.grid);
    guard.position.set(x,.74,z);guard.rotation.x=Math.PI/2;guard.scale.set(.235,.10,.235);
    group.add(guard);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      const blade=block(group,theme.cream,x+.095*Math.cos(a),.74+.095*Math.sin(a),z+.055,.16,.065,.022);
      blade.rotation.z=a+.23;
    }
    block(group,theme.steel,x,.74,z+.065,.08,.08,.025);
    return;
  }
  block(group,theme.steel,x,.58,z,.57,1.15,.47);
  block(group,theme.black,x,1.00,z-.235,.43,.17,.018);
  block(group,o.kind==='lure'?theme.yellow:theme.exit,x+.11,1.00,z-.251,.035,.035,.012);
  for(let i=0;i<4;i++)block(group,theme.black,x,.57-i*.055,z-.239,.32,.014,.018);
}
function batchBlocks(root){
  const materials=new Map();
  for(const mesh of root.children){
    if(!mesh.isMesh||mesh.geometry!==box)continue;
    if(!materials.has(mesh.material))materials.set(mesh.material,[]);
    materials.get(mesh.material).push(mesh);
  }
  for(const [material,parts] of materials){
    if(parts.length<2)continue;
    const batch=new T.InstancedMesh(box,material,parts.length);
    parts.forEach((mesh,index)=>{mesh.updateMatrix();batch.setMatrixAt(index,mesh.matrix);});
    root.remove(...parts);
    root.add(batch);
  }
}
function buildFloor(level){
  const map=level.layoutMap??level.map;
  const root=new T.Group(),rows=map.length,columns=map[0].length;
  const surface=mat('#cdc5a7',{map:texture('wall')}),tileMat=mat('#e9dcc0',{map:texture('floor'),roughness:.32});
  const ceiling=mat('#bcb59b',{map:texture('ceiling')});
  for(let z=0;z<rows;z++)for(let x=0;x<columns;x++){
    const ch=tile(map,x,z);
    if(ch==='#')continue;
    block(root,tileMat,x+.5,-.027,z+.5,1,.05,1);
    block(root,ceiling,x+.5,C.wallHeight+.033,z+.5,1,.06,1);
    if(ch!=='.')furniture(root,ch,x+.5,z+.5,heightAt(map,x,z));
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      if(tile(map,x+dx,z+dz)!=='#')continue;
      const u=x+.5+dx*.49,v=z+.5+dz*.49,rot=dx?Math.PI/2:0;
      block(root,surface,u,1.325,v,1,2.65,.034,rot);
      block(root,theme.tile,u,.43,v,1,.85,.041,rot);
      block(root,theme.base,u,.054,v,1,.107,.054,rot);
      block(root,theme.band,u,.86,v,1,.036,.051,rot);
    }
  }
  for(const door of level.rooms)roomEntrance(root,door);
  const direction=labelCanvas(level.title.startsWith('1')?'EXIT →':'STAIRS →','#303831','#e8e4ca');
  for(const x of [6.5,13.5,20.5])block(root,direction,x,1.83,6.04,.74,.17,.035);
  const lights=[[3,7],[7,7],[11,7],[15,7],[19,7],[4,2],[11,2],[19,2],[4,11],[11,11],[19,11]];
  root.userData.lights=lights;
  for(const [x,z] of lights){
    const lx=x+.5,lz=z+.5;
    block(root,theme.frame,lx,2.56,lz,.76,.075,.33);
    block(root,theme.tube,lx,2.511,lz-.08,.68,.027,.055);
    block(root,theme.tube,lx,2.511,lz+.08,.68,.027,.055);
  }
  for(const o of level.items){
    const f=o.fixture;
    prop(root,f?{...o,fixtureHeight:heightAt(level.map,f.x,f.y)}:o);
  }
  batchBlocks(root);
  return root;
}
function createDoorVisual(scene){
  const frame=new T.Group();
  const leaves=[1,-1].map(side=>{
    const hinge=new T.Group();frame.add(hinge);hinge.position.x=side===1?.055:1.945;
    block(hinge,theme.frame,side*.462,1.14,0,.927,2.28,.087);
    block(hinge,theme.door,side*.462,1.14,-.012,.869,2.19,.091);
    block(hinge,theme.steel,side*.78,1.05,-.066,.14,.045,.042);
    return hinge;
  });
  scene.add(frame);
  return door=>{
    frame.visible=Boolean(door);
    if(!door)return;
    frame.position.set(door.x,0,door.y+.5);
    const angle=door.swing*(1-door.progress)*Math.PI/2;
    leaves[0].rotation.y=-angle;
    leaves[1].rotation.y=angle;
  };
}
function sector(map,frog){
  const vertices=[], segments=48;
  for(let i=0;i<segments;i++){
    const points=[i,i+1].map(j=>{
      const a=frog.a+C.viewAngle*(j/segments-.5),dx=Math.cos(a),dz=Math.sin(a);
      let d=.07;
      while(d<C.viewRange&&tile(map,frog.x+dx*d,frog.y+dz*d)!=='#')d+=.045;
      return [frog.x+dx*(d-.05),.008,frog.y+dz*(d-.05)];
    });
    vertices.push(frog.x,.008,frog.y,...points[0],...points[1]);
  }
  return vertices;
}
export function createSceneRenderer(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.45));
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.20;
  const scene=new T.Scene();scene.background=new T.Color('#23251e');scene.fog=new T.FogExp2('#25261d',.065);
  const camera=new T.PerspectiveCamera(58,1,.06,38);
  const ambient=new T.HemisphereLight('#e2dcc1','#50584e',.75);scene.add(ambient);
  const moon=new T.DirectionalLight('#b5d0d3',.55);moon.position.set(-3,3,5);scene.add(moon);
  const torch=new T.SpotLight('#e1eadb',8,11,.60,.58,1.85);scene.add(torch,torch.target);
  const nearbyLights=Array.from({length:6},()=>{
    const light=new T.PointLight(rgb(255,228,168),6,6.1,1.8);
    scene.add(light);return light;
  });
  const frog=buildFrog();scene.add(frog);
  const doorVisuals=[];
  const sightGeo=new T.BufferGeometry();
  const sightBuffer=new T.BufferAttribute(new Float32Array(48*9),3);sightBuffer.setUsage(T.DynamicDrawUsage);sightGeo.setAttribute('position',sightBuffer);
  const sightMat=new T.MeshBasicMaterial({color:'#f4f0d8',transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
  const sight=new T.Mesh(sightGeo,sightMat);sight.frustumCulled=false;scene.add(sight);
  const floors={en:new Map(),zh:new Map()};let current=null, viewWidth=0,viewHeight=0;
  return {draw(state){
    const floorKey=state.level.layoutMap??state.level;
    const localizedFloors=floors[getLanguage()];
    if(!localizedFloors.has(floorKey))localizedFloors.set(floorKey,buildFloor(state.level));
    const floor=localizedFloors.get(floorKey);
    if(current!==floor){
      if(current)scene.remove(current);
      current=floor;
      scene.add(floor);
    }
    const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
    if(width!==viewWidth||height!==viewHeight){viewWidth=width;viewHeight=height;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();}
    const p=state.player, f=state.frog, dark=state.flags.main==='exit';
    const doors=state.doors??[];
    while(doorVisuals.length<doors.length)doorVisuals.push(createDoorVisual(scene));
    doorVisuals.forEach((draw,index)=>draw(doors[index]));
    const observer=state.practiceCamera;
    camera.position.set(observer?.x??p.x,observer?.h??p.cameraHeight,observer?.y??p.y);
    const cut=state.cinematic;
    const fov=cut?.fov??(observer?65:58);
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    const direction=cut?.target??observer?.target??state.previewTarget??{x:p.x+Math.cos(p.a)*3,y:p.cameraHeight-.08,z:p.y+Math.sin(p.a)*3};
    camera.lookAt(direction.x,direction.y,direction.z);
    if(cut)camera.rotateZ(cut.roll);
    torch.position.copy(camera.position);torch.target.position.set(direction.x,direction.y,direction.z);
    ambient.intensity=dark?.43:.75;torch.intensity=cut?.grip>0?T.MathUtils.lerp(dark?13:8,.85,cut.grip):dark?13:8;
    const lightDistance=([x,z])=>(x+.5-p.x)**2+(z+.5-p.y)**2;
    const lit=[...floor.userData.lights].sort((a,b)=>lightDistance(a)-lightDistance(b));
    nearbyLights.forEach((light,index)=>{
      const [x,z]=lit[index];light.position.set(x+.5,2.35,z+.5);
      light.intensity=dark?.9:6;
    });
    frog.position.set(f.x,0,f.y);
    frog.rotation.y=Math.atan2(Math.cos(f.a),Math.sin(f.a));
    const laughAge=cut?.laughAge??(state.practiceDoor?-1:C.laughInterval-f.laughIn);
    frog.userData.animate(state.time??0,laughAge,cut,Boolean(f.route?.length));
    sight.visible=!cut;
    sightBuffer.array.set(sector(state.level.map,f));sightBuffer.needsUpdate=true;
    sightMat.color.set(f.visible?'#fa3924':'#f5efdb');sightMat.opacity=f.visible?.34:.24;
    renderer.render(scene,camera);
  }};
}
