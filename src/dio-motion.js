'use strict';
// A display clock only. The battle queue owns all hits, health and outcomes.
function createDioMotion({images,enabled,intensity,position,enqueue}){
  const key='motion.dio', clips=RiftAssets.entries[key]?.meta;
  const poses={idle:8,attack:14,skill:12,world:10,muda:16,hurt:12,victory:9,defeat:10};
  const rates={flame:12,rise:15,streak:20,spark:18,flare:18,fists:22,charge:14,wave:18,
    clock:10,shatter:16,blood:14,resume:16};
  const sizes={flame:1.32,rise:1.45,streak:.9,spark:.69,flare:.96,fists:1.22,charge:1.32,
    wave:4,clock:1.64,shatter:2.6,blood:1.02,resume:2.1};
  const actors=new Map();
  const ready=()=>!!images.get(key)&&enabled();
  let time=0;
  function state(uid){
    if(!actors.has(uid))actors.set(uid,{name:'idle',age:0,duration:750});
    return actors.get(uid);
  }
  function play(u,name,ms,preview=false){
    if(u?.id!=='dio'||!ready()||!Object.hasOwn(poses,name))return;
    const s=state(u.uid);
    Object.assign(s,{name,age:0,duration:ms||1000*clips[name].length/poses[name],preview});
    if(name!=='muda')s.strikes=0;
    if(name==='world'||name==='skill')s.back=null;
  }
  function strike(u,ms){
    if(!ready())return;
    const s=state(u.uid);
    const index=(s.strikes||0)%6;
    play(u,'muda',ms);
    s.strikes=index+1;
    s.contact=[1,2,4,5,6,2][index];
  }
  function tile(c,r,x,y,size){
    const [sx,sy,w,h,px,py,ref]=r,k=size/ref;
    c.drawImage(images.get(key),sx,sy,w,h,Math.round(x-px*k),Math.round(y-py*k),Math.round(w*k),Math.round(h*k));
  }
  function effect(name,u,sp=1,delay=0,preview=false){
    if(!ready()||!intensity()||!Object.hasOwn(rates,name))return;
    const feet=['flame','rise','blood','resume'].includes(name);
    const p=position(u,feet);
    if(!p)return;
    const trail=name==='fists'||name==='streak';
    const flip=trail&&!preview?u.side==='ally':u.side==='enemy';
    const size=p.height*sizes[name];
    const ttl=1000*clips[name].length/rates[name]/(preview?1:Math.sqrt(sp));
    if(['flame','clock','charge','rise'].includes(name)){
      const s=state(u.uid);
      if(name==='clock')s.clock={start:time,ttl};
      else s.back={name,start:time+delay,ttl};
      return;
    }
    const offset=trail?size*.32:0;
    enqueue({preview,dioFx:name,x:p.x+(flip?offset:-offset),y:p.y,size,flip,age:-delay,ttl,rate:1,duringStop:true});
  }
  function draw(c,e){
    if(!ready()||!intensity())return;
    const frames=clips[e.dioFx],t=e.age/e.ttl;
    c.save();c.clip(e.mask,'evenodd');c.translate(e.x,e.y);
    if(e.flip&&!['wave','shatter'].includes(e.dioFx))c.scale(-1,1);
    c.imageSmoothingEnabled=false;
    c.globalAlpha=intensity()*(e.dioFx==='wave'?.58:e.dioFx==='fists'?.68:.88);
    tile(c,frames[Math.floor(t*frames.length)],0,0,e.size);
    c.restore();
  }
  function frame(dt,stop){
    time+=dt;
    const nodes=document.querySelectorAll('.arena .dio-combined [data-dio-motion]');
    if(!nodes.length)return;
    for(const canvas of nodes){
      const host=canvas.closest('.fighter'),uid=host.dataset.fighter;
      if(!ready()){
        canvas.hidden=true;host.classList.remove('dio-live');continue;
      }
      const s=state(uid);
      const frozen=stop&&String(stop.uid)!==uid&&!host.classList.contains('time-resisted');
      if(!frozen)s.age+=dt;
      if(host.classList.contains('dead')&&!s.preview&&s.name==='idle'){
        s.name='defeat';s.duration=600;s.age=600;
      }
      if(s.age>=s.duration){
        if(s.name==='idle')s.age%=s.duration;
        else if(s.name!=='victory'&&s.name!=='defeat')Object.assign(s,{name:'idle',age:0,duration:750});
      }
      const frames=clips[s.name],t=Math.min(.999,s.age/s.duration);
      let i=Math.floor(t*frames.length);
      if(s.name==='attack'&&!s.preview)i=t<.42?Math.floor(t/.42*3):3+Math.floor((t-.42)/.58*3);
      if(s.name==='muda'&&!s.preview)i=t<.74?s.contact:7;
      const back=s.back;
      if(back&&!frozen&&time>=back.start+back.ttl)s.back=null;
      const bi=s.back?Math.floor((time-back.start)/back.ttl*clips[back.name].length):-1;
      if(s.clock&&time>=s.clock.start+s.clock.ttl)s.clock=null;
      const ci=s.clock?Math.floor((time-s.clock.start)/s.clock.ttl*clips.clock.length):-1;
      const stamp=ci+'-'+s.name+'-'+i+'-'+(s.back?.name||'')+bi+'-'+intensity();
      if(canvas.dataset.paint===stamp&&!canvas.hidden||frozen&&!canvas.hidden)continue;
      canvas.dataset.paint=stamp;
      canvas.dataset.pose=s.name;
      canvas.dataset.frame=i;
      const c=canvas.getContext('2d');
      c.clearRect(0,0,canvas.width,canvas.height);c.imageSmoothingEnabled=false;
      if(ci>=0&&intensity()){
        c.globalAlpha=intensity()*.87;
        tile(c,clips.clock[ci],320,195,366);
        c.globalAlpha=1;
      }
      if(s.back&&bi>=0&&intensity()){
        c.globalAlpha=intensity()*.87;
        tile(c,clips[back.name][bi],320,back.name==='charge'?210:352,256*sizes[back.name]);
        c.globalAlpha=1;
      }
      // Frames 4 and 5 contain The World alone. Keep DIO from the preceding pose.
      if(s.name==='attack'&&(i===3||i===4)){
        tile(c,frames[2],320,352,256);
        tile(c,frames[i],385,352,256);
      }else tile(c,frames[i],320,352,256);
      canvas.hidden=false;host.classList.add('dio-live');
    }
  }
  function panel(units,disabled){
    const list=units.filter(u=>u.id==='dio');
    if(!list.length||!images.has(key))return '';
    const tr=k=>RiftI18n.t('battle.dioMotion'+k);
    const choices=group=>Object.keys(group).map(k=>`<option value="${k}">${tr(k)}</option>`).join('');
    return `<details class="dio-review"><summary>DIO · ${tr('Title')}</summary>
      <div class="row"><select id="dioActor" aria-label="DIO">${list.map(u=>`<option value="${u.uid}">DIO · ${u.side==='ally'?'I':'II'} · ${units.indexOf(u)+1}</option>`).join('')}</select>
      <select id="dioClip" aria-label="${tr('Title')}"><optgroup label="${tr('Poses')}">${choices(poses)}</optgroup><optgroup label="VFX">${choices(rates)}</optgroup></select>
      <button data-media="lab-dio" ${disabled}>${tr('Play')}</button></div><small>${tr('Hint')}</small></details>`;
  }
  function preview(u,k){
    if(!u||!ready())return;
    play(u,Object.hasOwn(poses,k)?k:'idle',0,true);
    state(u.uid).back=state(u.uid).clock=null;
    effect(k,u,1,0,true);
  }
  function endPreview(){
    for(const [uid,s] of actors)if(s.preview)actors.delete(uid);
  }
  return {endPreview,ready,play,strike,effect,frame,draw,panel,preview,reset:()=>actors.clear()};
}
