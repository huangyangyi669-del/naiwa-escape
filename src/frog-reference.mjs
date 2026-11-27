// 模块 15 · 奶蛙表情包原帧。使用原画取样坐标，避免把原帧的场景背景投到角色上。
import * as T from '../vendor/three.module.js';
const imageFiles={
 front:'naiwa-character-reference.png',
 side:'frog-reference/profile.jpg',
 back:'frog-reference/back.png',
 laugh:'frog-reference/laugh.jpg',
};
let textures={},loaded,ready=false;
export function loadFrogReference(){
  if(loaded)return loaded;
  const loader=new T.TextureLoader();
  loaded=Promise.all(Object.entries(imageFiles).map(([name,path])=>new Promise(resolve=>{
    const image=loader.load(new URL('../assets/'+path,import.meta.url).href,()=>resolve(true),undefined,()=>resolve(false));
    image.colorSpace=T.SRGBColorSpace;image.anisotropy=4;
    textures[name]=image;
  }))).then(results=>(ready=results.every(Boolean)));
  return loaded;
}
export const hasFrogReference=()=>ready;
export function makeFrogSkin(){
  loadFrogReference();
  const material=new T.MeshStandardMaterial({color:'#fff',vertexColors:true,roughness:.77});
  const laugh={value:0};
  material.customProgramCacheKey=()=> 'naiwa-multi-angle-frame-v3';
  material.onBeforeCompile=shader=>{
    for(const key of Object.keys(imageFiles))shader.uniforms['ref_'+key]={value:textures[key]};
    shader.uniforms.ref_laughing=laugh;
    const varying='varying vec3 frogLocal; varying vec3 frogNormal;';
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+varying)
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfrogLocal=position; frogNormal=normal;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      ${varying}
      uniform sampler2D ref_front,ref_side,ref_back,ref_laugh;
      uniform float ref_laughing;
    `).replace('#include <color_fragment>',`#include <color_fragment>
      vec3 p=frogLocal;
      vec3 n=normalize(frogNormal);
      vec3 painted=diffuseColor.rgb;

      // 静态正面：用户确认的透明底图，用头顶和脚底校准纵向位置。
      vec4 f=texture2D(ref_front,vec2(0.492+p.x/1.553,0.0166+p.y*0.410));
      float front=smoothstep(.04,.54,n.z)*smoothstep(.50,.96,f.a);
      float calmHead=1.0-ref_laughing*smoothstep(1.46,1.67,p.y);

      // 侧身原帧：取远离捧腹手部的金色侧腹与后腰，按侧面法线淡入。
      vec2 sidePx=vec2(291.0 - p.z*112.0,489.0 - p.y*188.0);
      vec3 s=texture2D(ref_side,vec2(sidePx.x/439.0,1.0-sidePx.y/600.0)).rgb;
      float sidePatch=(1.0-smoothstep(.76,1.0,length(vec2((sidePx.x-291.0)/51.0,(sidePx.y-306.0)/117.0))));
      float side=smoothstep(.57,.91,abs(n.x))*(1.0-smoothstep(.00,.44,n.z))*sidePatch*(1.0-smoothstep(.76,.94,s.r));

      // 转身动图背面原帧：保留颈背至后腰的金色渐变，手与楼梯区域不进入投影。
      vec2 backPx=vec2(107.0 - p.x*109.0,242.0-p.y*104.0);
      vec3 b=texture2D(ref_back,vec2(backPx.x/240.0,1.0-backPx.y/240.0)).rgb;
      float backPatch=1.0-smoothstep(.74,1.0,length(vec2((backPx.x-107.0)/66.0,(backPx.y-131.0)/104.0)));
      float back=smoothstep(.13,.80,-n.z)*backPatch*smoothstep(.015,.12,b.r-b.b);
      painted=mix(painted,s*1.20,side*.60);
      painted=mix(painted,b*1.55,back*.76);
      painted=mix(painted,f.rgb*1.13,front*calmHead);

      // 大笑原片 2.25 秒：直接采样眯眼、牙弧与暗色口腔。
      vec2 facePx=vec2(271.0+p.x*141.0,131.0-(p.y-1.88)*156.0);
      vec3 l=texture2D(ref_laugh,vec2(facePx.x/439.0,1.0-facePx.y/600.0)).rgb;
      float mask=(1.0-smoothstep(.70,1.02,length(vec2((facePx.x-271.0)/50.0,(facePx.y-128.0)/54.0))));
      float paper=smoothstep(.77,.96,min(l.r,min(l.g,l.b)));
      float expression=smoothstep(.03,.55,n.z)*mask*(1.0-paper)*ref_laughing;
      diffuseColor.rgb=mix(painted,l*1.10,expression);
    `).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      // 下腹多接收一些环境反光，减轻原图暗部与场景光叠加后的阴影。
      float lowerBelly=(1.0-smoothstep(.57,1.10,frogLocal.y))
        *smoothstep(-.28,.50,normalize(frogNormal).z);
      reflectedLight.indirectDiffuse*=1.0+.90*lowerBelly;
    `);
  };
  return {material,setLaugh:value=>{laugh.value=value?1:0;}};
}
