// 模块 10 · 启动页、对话框、键盘说明、游戏 HUD。此模块负责展示与表单。
import { hintFor } from './puzzles.mjs';
import { tile } from './world.mjs';
import { drawFloorMap } from './map.mjs';
import { t } from './i18n.mjs';
const $=id=>document.getElementById(id);
function drawPatrolMap(ctx,run){
  const door=run.practiceDoor,cell=24,left=door.x-1,top=door.y-2;
  const x=point=>(point.x-left)*cell,y=point=>(point.y-top)*cell;
  const {width,height}=ctx.canvas;
  ctx.fillStyle='#273236';ctx.fillRect(0,0,width,height);
  for(let j=0;j<Math.ceil(height/cell);j++)for(let i=0;i<width/cell;i++){
    const ch=tile(run.level.map,left+i,top+j);
    if(ch==='.')continue;
    ctx.fillStyle=ch==='#'?'#465355':'#586467';
    ctx.fillRect(i*cell,j*cell,cell-1,cell-1);
  }
  if(door.closed&&run.frog.route.length){
    ctx.strokeStyle='#f4a09a';ctx.lineWidth=2;ctx.setLineDash([3,4]);
    ctx.beginPath();ctx.moveTo(x(run.frog),y(run.frog));
    for(const point of run.frog.route)ctx.lineTo(x(point),y(point));
    ctx.stroke();ctx.setLineDash([]);
  }
  const hinge={x:door.x,y:door.y+.5};
  const span=cell*door.progress,depth=door.swing*cell*(1-door.progress);
  const dx=x(hinge),dy=y(hinge);
  ctx.strokeStyle='#e5b780';ctx.lineWidth=3;ctx.beginPath();
  ctx.moveTo(dx+span,dy+depth);ctx.lineTo(dx,dy);
  ctx.moveTo(dx+2*cell-span,dy+depth);ctx.lineTo(dx+2*cell,dy);
  ctx.stroke();
  for(const [point,color] of [[run.player,'#92ddd9'],[run.frog,'#f4a09a']]){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(point),y(point),5.5,0,2*Math.PI);ctx.fill();
  }
}
export function createUI(toggleMap){
  const video=$('intro'), overlay=$('screen'), hud=$('hud'), shade=$('capture-shade');
  const title=$('title'), body=$('body'), buttons=$('buttons'), kicker=$('kicker');
  const practiceMap=$('training-map'),patrol=$('patrol-map').getContext('2d');
  const minimap=$('minimap'), mini=$('minimap-view').getContext('2d');
  const map=$('floor-map'), full=$('floor-map-view').getContext('2d'), closeMap=$('map-close');
  minimap.addEventListener('click',toggleMap);
  closeMap.addEventListener('click',toggleMap);
  function showMap(run){
    map.hidden=false;hud.hidden=true;
    $('map-title').textContent=t(run.level.title);
    if(full)drawFloorMap(full,run,true);
    closeMap.focus({preventScroll:true});
  }
  function button(label,onClick,secondary=false,lang){
    const el=document.createElement('button');el.type='button';el.className=secondary?'secondary':'';
    if(lang)el.lang=lang;
    el.textContent=t(label);el.addEventListener('click',onClick);buttons.append(el);
  }
  function screen(label,heading,details,choices=[]){
    overlay.hidden=false;hud.hidden=true;shade.hidden=true;kicker.textContent=t(label);title.textContent=t(heading);
    body.replaceChildren();buttons.replaceChildren();
    for(const text of details){const p=document.createElement('p');p.textContent=t(text);body.append(p);}
    choices.forEach(({label,action,lang},i)=>button(label,action,i>0,lang));
  }
  function applyLanguage(language){
    document.documentElement.lang=language==='zh'?'zh-Hans':'en';
    document.title=t('Escape from Naiwa');
    $('game').setAttribute('aria-label',document.title);
    $('view').setAttribute('aria-label',t('First-person game view'));
    $('patrol-map').setAttribute('aria-label',t('Overhead view of the practice door and Naiwa’s movement'));
    for(const element of document.querySelectorAll('[data-text]'))element.textContent=t(element.dataset.text);
    $('floor-map-view').setAttribute('aria-label',t($('floor-map-view').dataset.label));
  }
  function play(){map.hidden=true;overlay.hidden=true;hud.hidden=false;shade.hidden=true;}
  function capture(black){overlay.hidden=true;hud.hidden=true;shade.hidden=black<=0;shade.style.opacity=String(black);}
  async function intro(onEnd,onError){
    overlay.hidden=true;hud.hidden=true;video.hidden=false;
    const cleanup=()=>{video.removeEventListener('ended',end);video.removeEventListener('error',error);video.pause();video.hidden=true;};
    const end=()=>{cleanup();onEnd();};
    const error=()=>{cleanup();onError();};
    video.addEventListener('ended',end,{once:true});video.addEventListener('error',error,{once:true});
    try {video.currentTime=0;await video.play();} catch {error();}
  }
  function puzzle(heading,lines,options,close){
    screen('Interaction',heading,lines);
    if(options?.code){
      const form=document.createElement('form');
      const input=document.createElement('input');input.inputMode='numeric';input.maxLength=3;input.placeholder=t('Three digits');
      input.setAttribute('aria-label',t('Three-digit door code'));input.autocomplete='off';
      const error=document.createElement('p');error.id='form-error';error.setAttribute('role','status');
      const submit=document.createElement('button');submit.type='submit';submit.textContent=t('Submit Code');
      form.append(input,error,submit);body.append(form);
      form.addEventListener('submit',event=>{
        event.preventDefault();const value=input.value.trim();
        error.textContent=t(/^\d{3}$/.test(value)?options.code(value):'Enter three digits.');
      });input.focus();
    }
    options?.choices?.forEach(choice=>button(choice.label,()=>{close();choice.action();}));
    button('Back to Game',close,true);
  }
  function update(run,target,objective,signal){
    $('floor').textContent=t(run.level.title);
    $('objective').textContent=t(objective);
    $('stance').textContent=t(run.player.crouched?'Crouching':run.player.sprinting?'Sprinting':'Standing');
    $('signal').textContent=t(signal);
    $('hint').textContent=hintFor(target);
    $('sight').hidden=run.frog.alert<=.003;
    $('ring').style.strokeDasharray=(run.frog.alert*100)+' 100';
    minimap.hidden=run.drill>=0;
    if(!minimap.hidden&&mini)drawFloorMap(mini,run);
    practiceMap.hidden=!run.practiceDoor;
    if(run.practiceDoor&&patrol)drawPatrolMap(patrol,run);
  }
  return {screen,play,intro,puzzle,update,capture,applyLanguage,showMap};
}
