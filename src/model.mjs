// 模块 13 · 奶蛙网格与动作。身形、奶油色腹部、五官和捧腹姿势都在这里。
import * as T from '../vendor/three.module.js';
import {loadFrogReference,hasFrogReference,makeFrogSkin} from './frog-reference.mjs';
export {loadFrogReference};
const material=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.73,...extra});
const yellow=material('#dda741'), olive=material('#655739'), nail=material('#463b2a');
const mouth=material('#220f10'), teeth=material('#dfd2b2'), tongue=material('#9f5550');
const lid=material('#504422'), lip=material('#b68438');
const sphere=new T.SphereGeometry(1,28,22);
const coat=new T.Color('#dfa944'), cream=new T.Color('#e5d0a6');
function ellipse(group,mat,x,y,z,w,h,d,roll=0){
  const mesh=new T.Mesh(sphere,mat);
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.z=roll;group.add(mesh);
  return mesh;
}
function tube(group,mat,points,radius){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const mesh=new T.Mesh(new T.TubeGeometry(curve,28,radius,16,false),mat);
  group.add(mesh);
  return mesh;
}
// [高度、正面半宽、向前深度、向后深度、侧面中心]。肩线和头部按正面图
// 的透明轮廓取样，腹部与后腰深度对照侧身和转身原帧。
const shape=[
 [.386,.005,.008,.008,0],[.416,.244,.255,.262,.004],[.49,.411,.392,.385,.009],
 [.57,.488,.484,.475,.016],[.78,.582,.575,.565,.032],[.97,.609,.611,.597,.025],
 [1.15,.599,.564,.565,.002],[1.31,.555,.481,.503,-.027],[1.47,.490,.396,.423,-.046],
 [1.63,.415,.301,.346,-.065],[1.78,.336,.220,.278,-.064],[1.94,.264,.190,.225,-.035],
 [2.07,.238,.194,.195,-.029],[2.17,.197,.164,.164,-.035],
 [2.236,.119,.102,.109,-.041],[2.263,.001,.001,.001,-.043],
];
function interpolateProfile(y,column){
  const idx=shape.findIndex(row=>row[0]>=y);
  if(idx<1)return shape[idx===0?0:shape.length-1][column];
  const a=shape[idx-1],b=shape[idx],before=shape[Math.max(0,idx-2)],after=shape[Math.min(shape.length-1,idx+1)];
  const gap=b[0]-a[0],t=(y-a[0])/gap,t2=t*t,t3=t2*t;
  const da=(b[column]-before[column])/(b[0]-before[0]);
  const db=(after[column]-a[column])/(after[0]-a[0]);
  return (2*t3-3*t2+1)*a[column]+(t3-2*t2+t)*gap*da+(-2*t3+3*t2)*b[column]+(t3-t2)*gap*db;
}
function makeShape(){
  const profile=new T.SplineCurve(shape.map(([y,r])=>new T.Vector2(r,y))).getPoints(135);
  const geometry=new T.LatheGeometry(profile,108);
  const pos=geometry.attributes.position;
  const colors=new Float32Array(pos.count*3),color=new T.Color();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const radius=Math.max(.004,Math.hypot(x,z));
    const depth=interpolateProfile(y,z>=0?2:3);
    pos.setZ(i,(z/radius)*depth+interpolateProfile(y,4));
    const bellyDistance=Math.hypot((x+.01)/.58,(y-1.045)/.50);
    const patch=z>0?1-T.MathUtils.smoothstep(bellyDistance,.90,1.03):0;
    color.copy(coat).lerp(cream,patch);
    color.multiplyScalar(.92+.08*T.MathUtils.smoothstep(y,.25,1.7));
    colors.set([color.r,color.g,color.b],i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));geometry.computeVertexNormals();
  return new T.Mesh(geometry,material('#ffffff',{vertexColors:true}));
}
// Make the laughing mouth wider across the top, with a tapered lower jaw.
function mouthSurface(group,mat,offset,scale){
  const outline=new T.Shape();
  outline.moveTo(-.198,.069);
  outline.bezierCurveTo(-.165,.149,.120,.184,.203,.087);
  outline.bezierCurveTo(.195,-.012,.128,-.138,.033,-.166);
  outline.bezierCurveTo(-.054,-.191,-.144,-.13,-.198,.069);
  const geometry=new T.ShapeGeometry(outline,32);
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*scale,y=p.getY(i)*scale;
    p.setXYZ(i,x,y,.011+.08*y-1.35*x*x+offset);
  }
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,mat);group.add(mesh);return mesh;
}
const ring=material('#657b3e',{roughness:.42}), black=material('#0b100d',{roughness:.26});
const eyeShine=material('#e8e8c7',{roughness:.35});
const footSkin=material('#c3934a');
const legGeometry=new T.LatheGeometry(new T.SplineCurve([
  new T.Vector2(.001,-.551),new T.Vector2(.054,-.505),new T.Vector2(.059,-.47),
  new T.Vector2(.084,-.37),new T.Vector2(.137,-.22),new T.Vector2(.172,-.055),
  new T.Vector2(.151,.095),new T.Vector2(.001,.17),
]).getPoints(52),40);
const legPositions=legGeometry.attributes.position;
for(let i=0;i<legPositions.count;i++){
  const y=legPositions.getY(i);
  legPositions.setZ(i,legPositions.getZ(i)*.86-.075*T.MathUtils.smoothstep(y,-.51,.09));
}
legGeometry.computeVertexNormals();
// Continuous tapered arm from shoulder to wrist, so the side view has no
// separate cylinder joints. The same surface bends during the grab.
function buildContinuousArm(body){
  const rings=24,sides=20,geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(rings*sides*3),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',positions);
  const faces=[];
  for(let row=0;row<rings-1;row++)for(let col=0;col<sides;col++){
    const a=row*sides+col,b=row*sides+(col+1)%sides;
    faces.push(a,b,a+sides,b,b+sides,a+sides);
  }
  geometry.setIndex(faces);
  const mesh=new T.Mesh(geometry,yellow);mesh.frustumCulled=false;body.add(mesh);
  const center=new T.Vector3(),normal=new T.Vector3(),binormal=new T.Vector3(),axis=new T.Vector3();
  const joinNormal=new T.Vector3();
  const outward=new T.Vector3(1,0,0);
  return (top,upper,bend,tip)=>{
    const end=tip.clone().lerp(bend,-.035);
    const curve=new T.CatmullRomCurve3([top,upper,bend,end]);
    for(let row=0;row<rings;row++){
      const t=row/(rings-1);
      curve.getPoint(t,center);curve.getTangent(t,axis);
      normal.crossVectors(outward,axis).normalize();binormal.crossVectors(axis,normal);
      const radius=(.159-t*.085)*(.24+.76*T.MathUtils.smoothstep(t,0,.37));
      for(let col=0;col<sides;col++){
        const a=col/sides*2*Math.PI,u=Math.cos(a)*radius,v=Math.sin(a)*radius;
        positions.setXYZ(row*sides+col,center.x+normal.x*u+binormal.x*v,
          center.y+normal.y*u+binormal.y*v,center.z+normal.z*u+binormal.z*v);
      }
    }
    positions.needsUpdate=true;geometry.computeVertexNormals();
    // 交界处沿着躯干肩线的法线过渡，保留手臂下段本身的曲面。
    const normals=geometry.attributes.normal;
    for(let row=0;row<rings;row++){
      const weight=.88*(1-T.MathUtils.smoothstep(row/(rings-1),.22,.54));
      if(weight===0)break;
      for(let col=0;col<sides;col++){
        const i=row*sides+col,x=positions.getX(i),z=positions.getZ(i)+.045;
        joinNormal.set(x,.58*Math.hypot(x,z),z*1.45).normalize();
        normal.fromBufferAttribute(normals,i).lerp(joinNormal,weight).normalize();
        normals.setXYZ(i,normal.x,normal.y,normal.z);
      }
    }
    normals.needsUpdate=true;
  };
}
function shapeArm(body,side){
  const shoulder=new T.Vector3(side*.293,1.665,-.035);
  const upperArm=new T.Vector3(side*.469,1.44,.012);
  const arm=buildContinuousArm(body);
  const hand=new T.Group();body.add(hand);
  ellipse(hand,olive,0,-.004,0,.078,.075,.054);
  for(let i=0;i<4;i++){
    ellipse(hand,olive,(i-1.5)*.029,-.057,.015,.017,.047-0.006*Math.abs(i-1.4),.023);
  }
  ellipse(hand,olive,-side*.062,-.025,.024,.023,.044,.032,-side*.42);
  const restElbow=new T.Vector3(side*.650,1.13,.090),restWrist=new T.Vector3(side*.655,.82,.133);
  const grabElbow=new T.Vector3(side*.62,1.10,.36),grabWrist=new T.Vector3(side*.20,1.40,.58);
  const liftedElbow=new T.Vector3(side*.65,1.33,.35),liftedWrist=new T.Vector3(side*.23,1.58,.52);
  const laughElbow=new T.Vector3(side*.60,1.035,.27),laughWrist=new T.Vector3(side*.244,.892,.636);
  const upper=new T.Vector3(),elbow=new T.Vector3(),wrist=new T.Vector3();
  return (grip,lift,laugh,step)=>{
    elbow.copy(restElbow);wrist.copy(restWrist);wrist.z+=step*.062;
    if(grip>0){
      elbow.lerp(grabElbow,grip).lerp(liftedElbow,lift);
      wrist.lerp(grabWrist,grip).lerp(liftedWrist,lift);
    }else if(laugh){
      elbow.lerp(laughElbow,laugh);wrist.lerp(laughWrist,laugh);
    }
    upper.copy(upperArm);
    upper.z+=(elbow.z-restElbow.z)*.35;
    upper.y+=(elbow.y-restElbow.y)*.17;
    arm(shoulder,upper,elbow,wrist);
    hand.position.copy(wrist);
    hand.rotation.set(-grip*.9,side*grip*.35,side*(-.25+grip*.54+(!grip?laugh*1.20:0)));
  };
}
export function buildFrog(){
  const root=new T.Group(),body=new T.Group(),openFace=new T.Group(),restFace=new T.Group();
  const torsoMesh=makeShape(),fallbackSkin=torsoMesh.material,frameSkin=makeFrogSkin();

  root.add(body);body.add(torsoMesh,openFace,restFace);
  const legs=[],arms=[];
  for(const side of [-1,1]){
    const pivot=new T.Group();pivot.position.set(side*.316,.57,0);body.add(pivot);legs.push(pivot);
    const leg=new T.Mesh(legGeometry,yellow);leg.rotation.z=-side*.04;pivot.add(leg);
    const foot=ellipse(pivot,footSkin,side*.005,-.526,.064,.108,.045,.132);
    foot.rotation.y=side*.21;
    arms.push(shapeArm(body,side));
    const x=side*.157;
    const iris=ellipse(restFace,ring,x,2.055,.095,.068,.077,.039,side*-.17);
    iris.rotation.y=side*.36;
    const pupil=ellipse(restFace,black,x,2.054,.119,.048,.057,.029,side*-.15);
    pupil.rotation.y=side*.29;
    ellipse(restFace,eyeShine,x-.015,2.073,.145,.012,.015,.006);
    tube(openFace,lid,[[side*.078,2.082,.095],[side*.133,2.107,.083],
      [side*.181,2.092,.062],[side*.207,2.050,.038]],.0105);
  }
  tube(restFace,lip,[[-.114,1.923,.139],[-.063,1.909,.155],[0,1.904,.161],
    [.061,1.91,.155],[.113,1.923,.139]],.007);
  const smileRest=restFace;
  const face=new T.Group();face.position.set(0,1.864,.224);face.rotation.x=-.18;openFace.add(face);
  mouthSurface(face,lip,.009,1.09);
  const opening=mouthSurface(face,mouth,.021,1);
  for(let i=0;i<8;i++){
    const x=(i-3.5)*.043;
    ellipse(face,teeth,x,.113-.12*Math.abs(x),.050-1.05*x*x,.023,.025,.015,x);
  }
  ellipse(face,tongue,.013,-.13,.038,.098,.025,.015);
  const footprint=new T.Mesh(new T.CircleGeometry(.77,42),new T.MeshBasicMaterial({color:'#13160d',transparent:true,opacity:.34,depthWrite:false}));
  footprint.rotation.x=-Math.PI/2;footprint.position.y=.008;footprint.scale.y=.66;root.add(footprint);
  root.userData.animate=(time,age,cut,moving=false)=>{
    const laughing=age>=0&&age<4.04;
    const wave=laughing?Math.sin(age*17)*Math.exp(-age*.25):0;
    const walk=(cut?.walking||(!cut&&moving))?Math.sin(cut?.stride??time*8.2):0;
    body.position.y=.013*Math.sin(time*2.4)+wave*.028+Math.abs(walk)*.018;
    body.rotation.x=-(laughing?.080:0)-wave*.039;
    legs[0].rotation.x=walk*.33;legs[1].rotation.x=-walk*.33;
    arms.forEach((pose,i)=>pose(cut?.grip??0,cut?.lift??0,laughing?1:0,walk*(i?1:-1)));
    const frameReady=hasFrogReference();
    torsoMesh.material=frameReady?frameSkin.material:fallbackSkin;
    frameSkin.setLaugh(laughing);
    openFace.visible=laughing&&!frameReady;smileRest.visible=!laughing&&!frameReady;
    opening.scale.y=1+wave*.055;
  };
  root.userData.animate(0,-1);
  return root;
}
