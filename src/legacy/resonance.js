'use strict';
/* Pixel Rift 1.2: local asset playback and deterministic battle presentation.
 * Combat state is resolved once per personal action. A bounded presentation
 * queue then displays its events in order; speed never multiplies damage.
 */
(() => {
  // Keep the source-language version in combat events and logs so a language
  // switch can repaint them without replaying, altering or resetting the battle.
  const sourceText=key=>RiftI18n.t('battle.'+key,{},'ru');
  const message=(key,n)=>RiftI18n.t('battle.'+key,{n});
  function countLabel(key,n){
    return `<span data-i18n="battle.${key}" data-n="${n}">${message(key,n)}</span>`;
  }
  function cueOption(id){
    return `<option value="${id}" data-i18n="battle.cue.${id}">${sourceText('cue.'+id)}</option>`;
  }
  const music=new Audio(GOLDEN_MEDIA.music);music.loop=true;music.preload='none';let musicAllowed=false;
  function syncMusic(){window.RiftFront?.syncMusic();}
  const images=new Map(),buffers=new Map(),failed=[];
  const featured=new Set(['jotaro','dio','josuke','okuyasu','koichi','kira',...STARDUST_PREVIEW,...PILLARS_PREVIEW]);
  const stardustCues={
    vanilla_ice:{effect:'void',sound:'erase'},
    stroheim:{effect:'uv',sound:'stardust-shot'},
    kars_base:{effect:'blade',sound:'slash',melee:true},
    joseph_young:{effect:'hamon',sound:'sweep'},
    kakyoin:{effect:'stardust-emerald',sound:'sweep',tint:''},
    polnareff:{effect:'slash',sound:'slash',melee:true},
    avdol:{effect:'stardust-fire',sound:'explode',tint:''},
    holhorse:{effect:'stardust-emperor',sound:'stardust-shot',tint:''}
  };
  const moriohCues={
    josuke:{effect:'bloom',sound:'heal'},
    okuyasu:{effect:'morioh-space',sound:'slash'},
    koichi:{effect:'morioh-pressure',sound:'stone'},
    kira:{effect:'mark',sound:'tension'}
  };
  const moriohHits={josuke:'punch2',okuyasu:'heavy',koichi:'punch1',kira:'punch3'};
  const dioImpactTint='sepia(.44) saturate(1.25)';
  const dioTimeTint='sepia(.54) hue-rotate(52deg) saturate(.7)';
  const jotaroTint='sepia(.85) saturate(1.65) hue-rotate(172deg)';
  let activeTimeStop=null, dioVoice=null, standVoice=null, characterDemo=false;
  const stats={images:0,sounds:0,played:0,fx:0,maxVoices:0};
  let ctxAudio=null,master=null,unlocked=false,ambientVoice=null,visualSeed=97;
  const voices=new Set(),recent=new Map();
  const recentCombat=new Map();
  const combatGroups={
    voice:new Set([...PILLARS_PREVIEW.map(id=>id+'-skill'),'kakyoin-skill','polnareff-skill','avdol-skill','holhorse-skill',...Object.keys(moriohCues).flatMap(id=>[id+'-skill',id+'-ultimate']),'dio-barrage','dio-za-warudo','dio-laugh','jotaro-ora','jotaro-time-voice']),
    impact:new Set(['dio-impact','jotaro-impact','punch1','punch2','punch3','block','heavy','slash','explode','stardust-shot']),
    ability:new Set(['dio-freeze','dio-resume','jotaro-freeze','jotaro-resume','time','erase','haste','summon','revive','dispel','stone','legend']),
    detail:new Set(['dash','sweep','dio-clock','heal','shield','tension','ominous','cinematic','riser','page','select','start','lose','rare'])
  };
  const combatMix=[
    null,null,
    {voice:[.58,1600],impact:[.80,170],ability:[.78,260],detail:[.55,430]},
    {impact:[.62,300],ability:[.68,420]},
    {impact:[.46,520],ability:[.55,760]}
  ];
  let demoId='dio', demoAuto=false, demoNext=0, report=null, queue=null, queueRunning=false, epoch=0;
  const jobs=new Set();
  let fxObjects=[],localFX=[],surface=null,surfaceArena=null,frameLast=0,ambAt=0;
  function rnd(){visualSeed=(Math.imul(1664525,visualSeed)+1013904223)|0;return (visualSeed>>>0)/4294967296;}
  function options(){return window.RiftFront?.demo?window.RiftFront.preferences():S?.settings||window.RiftFront?.preferences()||{sound:true,quiet:matchMedia('(prefers-reduced-motion: reduce)').matches};}
  function level(key,fallback=1){
    const value=options()[key];
    return Number.isFinite(value)?clamp(value,0,1):fallback;
  }
  function vol(){return level('volume',.55)*level('master');}
  function lite(){return options().quiet||options().fx==='low';}
  function wait(fn,ms){const id=setTimeout(()=>{jobs.delete(id);fn();},ms);jobs.add(id);return id;}
  function clearJobs(){endTimeStop(false);stopDioVoice();stopStandVoice();for(const id of jobs)clearTimeout(id);jobs.clear();queueRunning=false;epoch++;}
  function bytes(uri){return Uint8Array.from(atob(uri.split(',')[1]),c=>c.charCodeAt(0)).buffer;}
  // Chromium defers native media preload in hidden windows. Register file-backed
  // voices immediately and let the native player load them when they are used.
  const audioFiles=new Map();
  function loadAudioFile(src){
    if(!audioFiles.has(src)){
      const audio=new Audio();audio.preload='none';audio.src=src;
      audioFiles.set(src,audio);
    }
    return audioFiles.get(src);
  }
  function applyPreferences(){
    if(!options().sound)hush();
    if(master)master.gain.setTargetAtTime(vol(),ctxAudio.currentTime,.02);
    for(const voice of voices)if(voice.player)voice.player.volume=voice.gain*vol()*level(voice.channel);
    for(const {mix} of voices)if(mix)mix.g.gain.value=mix.gain*level(mix.channel);
    syncMusic();
    ambient();
  }
  function setSessionActive(active){
    musicAllowed=active;
    if(active)unlock().then(()=>{if(musicAllowed){sound('notice',{gain:.45});ambient();}});
    else hush();
    syncMusic();
  }
  function audioInit(){
    if(ctxAudio)return ctxAudio;
    try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;ctxAudio=new A();master=ctxAudio.createGain();master.gain.value=vol();const limiter=ctxAudio.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=12;limiter.ratio.value=8;limiter.attack.value=.003;limiter.release.value=.15;master.connect(limiter);limiter.connect(ctxAudio.destination);return ctxAudio;}catch{return null;}
  }
  async function unlock(){
    const c=audioInit();if(!c)return false;
    try{await c.resume();unlocked=c.state==='running';master.gain.setTargetAtTime(vol(),c.currentTime,.02);for(const v of voices)if(v.player)v.player.volume=v.gain*vol()*level(v.channel);return unlocked;}catch{return false;}
  }
  function hush(){for(const v of voices){try{v.stop();}catch{}}voices.clear();ambientVoice=null;}
  function sound(key,{gain=.6,rate=1,pan=0,loop=false,bypass=false,battleCue=false,preview=false}={}){
    if((!musicAllowed&&!preview)||(!options().sound&&!bypass)||!unlocked||!ctxAudio||document.hidden)return null;
    if(!buffers.has(key))return null;
    const now=performance.now();
    const group=Object.keys(combatGroups).find(name=>combatGroups[name].has(key));
    const channel=group==='voice'?'voiceLevel':['bird','wind'].includes(key)?'ambientLevel':
      ['click','select','page','notice','quest','rare','fusion'].includes(key)?'uiLevel':'battleLevel';
    if(group==='voice')rate=1;
    const mix=group&&!loop&&options().adaptiveAudio!==false&&(battleCue||B||queueRunning||page==='studio')?combatMix[speed]:null;
    if(mix){
      const rule=mix[group];
      // Onset and release are distinct cues even when close together at ×4.
      const bucket=['dio-za-warudo','dio-freeze','dio-resume','jotaro-time-voice','jotaro-freeze','jotaro-resume'].includes(key)?key:group;
      if(!rule||now-(recentCombat.get(bucket)??-Infinity)<rule[1])return null;
      gain*=rule[0];
      recentCombat.set(bucket,now);
    }
    if(!loop&&now-(recent.get(key)??-Infinity)<45)return null;recent.set(key,now);
    if(voices.size>=10)return null;
    // Leave headroom for overlapping voices and impacts in lab demonstrations.
    if(B?.lab&&!loop)gain*=.65;
    const buffer=buffers.get(key);
    if(buffer instanceof HTMLAudioElement){
      const player=buffer.cloneNode();player.loop=loop;player.playbackRate=clamp(rate,.5,2);
      // file:// media becomes silent through MediaElementAudioSource (opaque origin).
      // Keep file playback native; embedded AudioBuffers below retain the Web Audio chain.
      const voice={gain:clamp(gain,0,1),channel,player,stop(){player.pause();player.removeAttribute('src');player.load();voices.delete(voice);}};
      player.volume=voice.gain*vol()*level(voice.channel);
      voices.add(voice);stats.maxVoices=Math.max(stats.maxVoices,voices.size);
      player.onended=()=>voices.delete(voice);
      player.play().then(()=>{stats.played++;}).catch(()=>voices.delete(voice));return voice;
    }
    const node=ctxAudio.createBufferSource(),g=ctxAudio.createGain();node.buffer=buffer;node.loop=loop;node.playbackRate.value=clamp(rate,.5,2);
    node.mix={gain:clamp(gain,0,1),channel,g};g.gain.value=node.mix.gain*level(channel);node.connect(g);
    if(ctxAudio.createStereoPanner){const p=ctxAudio.createStereoPanner();p.pan.value=clamp(pan,-.8,.8);g.connect(p);p.connect(master);}else g.connect(master);
    master.gain.setTargetAtTime(vol(),ctxAudio.currentTime,.02);voices.add(node);stats.maxVoices=Math.max(stats.maxVoices,voices.size);
    node.onended=()=>{voices.delete(node);try{node.disconnect();g.disconnect();}catch{}};
    node.start();stats.played++;return node;
  }
  function ambient(){
    const should=musicAllowed&&unlocked&&options().sound&&options().ambient===true&&page==='battle'&&!document.hidden;
    if(!should&&ambientVoice){try{ambientVoice.stop();}catch{}ambientVoice=null;}
    if(should){
      const scene=currentScene();
      const rate=({mansion:.68,cairo:.91,ruins:1.12,coast:.8,oceanLoop:.8,rome:.9,park:1.06,parkAnime:1.06})[scene]||1;
      if(!ambientVoice)ambientVoice=sound('wind',{gain:.09,loop:true,rate});
      else if(ambientVoice.player)ambientVoice.player.playbackRate=rate;
      else ambientVoice.playbackRate.value=rate;
    }
  }
  function loadImage(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('image decode'));i.src=src;});}
  // Every surface shares the same approved PNG. A missing file never selects a different drawing.
  function visualAsset(id){
    const key='visual.'+id+'.body';
    const image=images.get(key);
    return image?{image,meta:RiftAssets.entries[key].meta||{}}:null;
  }
  function placeholder(id,cls){
    const text=featured.has(id)?sourceText('artMissing'):sourceText('artWip');
    const name=DATA[id].name;
    const mark=name.split(' ').length>1?name.split(' ').map(word=>word[0]).join('').slice(0,2):name.slice(0,2);
    return `<span class="${cls} sprite-placeholder" data-mark="${mark.toUpperCase()}" data-character="${id}" role="img" aria-label="${name} · ${text}" title="${name} · ${text}"><span>${text}</span></span>`;
  }
  function bodyVisual(u){
    const art=visualAsset(u.id);
    if(!art)return placeholder(u.id,'arena-placeholder');
    const {image,meta}=art, flip=(meta.facesRight!==false)===(u.side!=='enemy')?1:-1;
    const x=Number.isFinite(meta.feetX)?meta.feetX:.5;
    const y=Number.isFinite(meta.feetY)?meta.feetY:1;
    const motion=u.id==='dio'&&images.has('motion.dio')?'<canvas hidden aria-hidden="true" data-dio-motion width="640" height="384"></canvas>':'';
    return `<span class="actor-body" style="--foot-x:${(flip===1?x:1-x)*100}%;--foot-y:${y*100}%;--body-ratio:${image.naturalWidth}/${image.naturalHeight}"><img data-character="${u.id}" src="${image.src}" alt="" style="scale:${flip} 1">${motion}</span>`;
  }
  pic=function(u,cls='mini'){
    if(cls==='sprite')return bodyVisual(u);
    const art=visualAsset(u.id);
    return art?`<img class="${cls} part-portrait combined-portrait" data-character="${u.id}" src="${art.image.src}" alt="${DATA[u.id].name}">`:placeholder(u.id,cls);
  };
  const loadProgress={completed:0,total:0};
  async function preload(){
    const tasks=[];
    const audioEntries=Object.entries(RIFT_PACK.audio).filter(([,entry])=>entry.src);
    loadProgress.total=Object.keys(RIFT_PACK.vfx).length+audioEntries.length+Object.keys(RIFT_PACK.environment).length+Object.keys(GOLDEN_MEDIA.images).length;
    function step(){
      loadProgress.completed++;
      document.dispatchEvent(new CustomEvent('rift:load-progress',{detail:{...loadProgress}}));
    }
    for(const [k,v]of Object.entries(RIFT_PACK.vfx))tasks.push(loadImage(v.src).then(i=>{images.set(k,i);stats.images++;}).catch(()=>failed.push(k)).finally(step));
    for(const [k,v]of Object.entries(RIFT_PACK.environment))tasks.push(loadImage(v).then(i=>{images.set('env:'+k,i);stats.images++;}).catch(()=>failed.push(k)).finally(step));
    for(const [k,v]of Object.entries(GOLDEN_MEDIA.images))tasks.push(loadImage(v).then(i=>{images.set('gold:'+k,i);stats.images++;}).catch(()=>failed.push('gold:'+k)).finally(step));
    for(const id of featured){
      const key='visual.'+id+'.body',src=RiftAssets.entries[key]&&RiftAssets.url(key);
      if(!src)continue;
      loadProgress.total++;
      tasks.push(loadImage(src).then(i=>{images.set(key,i);stats.images++;}).catch(()=>failed.push(key)).finally(step));
    }
    const motion=RiftAssets.url('motion.dio');
    if(motion){
      loadProgress.total++;
      tasks.push(loadImage(motion).then(i=>{images.set('motion.dio',i);stats.images++;})
        .catch(()=>failed.push('motion.dio')).finally(step));
    }
    const c=audioInit();
    for(const [k,v]of audioEntries){
      if(v.src.startsWith('data:')){
        tasks.push((c?c.decodeAudioData(bytes(v.src)):Promise.reject()).then(b=>{buffers.set(k,b);stats.sounds++;}).catch(()=>failed.push('audio:'+k)).finally(step));
      }else{
        buffers.set(k,loadAudioFile(v.src));stats.sounds++;step();
      }
    }
    await Promise.all(tasks);
    return {images:images.size,sounds:buffers.size,failed};
  }
  // The atlas pivot and each individual frame duration come from PVFX manifests.
  function getSurface(){
    const arena=surfaceArena?.isConnected?surfaceArena:document.querySelector('.arena');
    if(!arena){
      surfaceArena=surface=null;
      fxObjects.length=0;
      return null;
    }
    if(arena!==surfaceArena||!surface?.isConnected){
      // A lab repaint at the end of the queue replaces the canvas mid-resume.
      const keep=B?.lab&&surfaceArena&&!surfaceArena.isConnected;
      surfaceArena=arena;surface=document.createElement('canvas');surface.className='pvfx-surface';
      surface.setAttribute('aria-hidden','true');arena.append(surface);
      fxObjects=keep?fxObjects.filter(e=>e.dioFx==='shatter'||e.dioFx==='resume'):[];
    }
    const w=arena.clientWidth,h=arena.clientHeight;if(w!==surface.width||h!==surface.height){surface.width=w;surface.height=h;}return surface;
  }
  function position(u,feet=false){
    const arena=document.querySelector('.arena'),el=u&&document.querySelector(`[data-fighter="${u.uid}"]`);if(!arena||!el)return null;
    const a=arena.getBoundingClientRect(),r=el.getBoundingClientRect(),c=el.querySelector('.actor-body, .arena-placeholder'),s=c?.getBoundingClientRect()||r;
    // DOM rectangles include UI zoom, canvas units and CSS translations do not.
    if(!a.width||!a.height)return null;
    return{height:s.height*arena.offsetHeight/a.height,x:(s.left-a.left+s.width/2)*arena.offsetWidth/a.width-arena.clientLeft,
           y:(s.top-a.top+s.height*(feet?.92:.55))*arena.offsetHeight/a.height-arena.clientTop};
  }
  function fx(key,p,scale=2.2,{delay=0,ttl=0,flip=false,rate=1,tint='',duringStop=false,to=null,bend=0}={}){
    if(!p||!images.has(key)||!getSurface()||document.hidden)return;
    if(fxObjects.length>=(lite()?16:56))fxObjects.shift();
    const def=RIFT_PACK.vfx[key];fxObjects.push({key,x:p.x,y:p.y,scale:scale*(surface.width<600?.8:1),age:-delay,ttl:ttl||def.duration,rate,flip,tint,duringStop,to,bend});stats.fx++;
  }
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  // Cache a cutout around each stat card for the lifetime of a cast.
  function cardMask(){
    const a=surface.getBoundingClientRect(),mask=new Path2D();
    mask.rect(0,0,surface.width,surface.height);
    for(const node of surfaceArena.querySelectorAll('.fighter > .tag')){
      const r=node.getBoundingClientRect();
      mask.rect((r.left-a.left)*surface.width/a.width,(r.top-a.top)*surface.height/a.height,
        r.width*surface.width/a.width,r.height*surface.height/a.height);
    }
    return mask;
  }
  const dioMotion=createDioMotion({
    images,position,
    enabled:()=>!options().quiet&&!reducedMotion.matches,
    intensity:()=>level('particles')*(lite()?.45:1)*(options().flashes===false?.45:1),
    enqueue(effect){
      if(!getSurface()||document.hidden||fxObjects.length>=(lite()?16:48))return;
      fxObjects.push({...effect,mask:cardMask()});stats.fx++;
    }
  });
  function signature(e,kind,ttl){
    const id=e.a?.isBomb?'kira':e.a?.id||e.source;
    if(!RiftCombatArt.tones[id]||lite()||reducedMotion.matches||!level('particles')||!getSurface())return;
    const cast=kind==='skill'||kind==='ultimate';
    const p=position(cast?e.a:e.t);
    const target=id==='josuke'?(kind==='skill'?e.ally||e.a:e.a):e.t;
    const to=cast?position(target):p;
    if(!p||!to||fxObjects.length>=48)return;
    const crowd=B?Math.max(B.a.length,B.b.length):1;
    const scale=Math.min(1,surface.width/650)*(crowd>3?.68:crowd>1?.83:1);
    fxObjects.push({kind,id,motion:id==='dio'&&dioMotion.ready(),...p,to,scale,mask:cast?cardMask():null,age:0,ttl,rate:1,
      strong:!e.combo&&e.amount>=Math.max(8,e.t?.max*.25),
      duringStop:!!activeTimeStop||id==='dio'||id==='jotaro'});
  }
  function unitFX(key,u,scale=2.2,opts={}){fx(key,position(u,['heal','bloom','summon','revive','fusion','life'].includes(key)),scale,opts);}
  function stardustCast(a,target,scale,speed,flight){
    const cue=stardustCues[a.id];
    if(cue.melee){
      choreography(a,target,true);
      unitFX(cue.effect,target,scale,{rate:Math.sqrt(speed)});
      return;
    }
    if(!flight&&!lite()&&!reducedMotion.matches&&['kakyoin','holhorse','avdol','stroheim','joseph_young'].includes(a.id))return;
    const from=position(a),to=position(target);
    if(from&&to)fx(cue.effect,from,scale*.65,{to,bend:a.id==='holhorse'?45:0,ttl:flight||Math.max(90,240/speed)});
  }
  function loopFX(key,u,scale,phase=0){
    if(!images.has(key))return;const p=position(u);if(!p)return;
    const def=RIFT_PACK.vfx[key];drawEffect(surface.getContext('2d'),{key,x:p.x,y:p.y,scale,age:((activeTimeStop?.started??performance.now())+phase)%def.duration,ttl:def.duration,flip:false});
  }
  function drawEffect(c,e){
    if(e.dioFx){dioMotion.draw(c,e);return;}
    if(e.kind){
      if(!lite()&&!reducedMotion.matches)RiftCombatArt.paint(c,e,level('particles')*(options().flashes===false?.6:1));
      return;
    }
    const def=RIFT_PACK.vfx[e.key],img=images.get(e.key);if(!img||!def)return;
    let t=e.age%def.duration;if(t<0)return;let f=def.frames[def.frames.length-1];for(const fr of def.frames){f=fr;if(t<fr[4])break;t-=fr[4];}
    const fraction=e.to?e.age/e.ttl:0;
    const x=e.to?e.x+(e.to.x-e.x)*fraction:e.x;
    const y=e.to?e.y+(e.to.y-e.y)*fraction-Math.sin(Math.PI*fraction)*e.bend:e.y;
    const p=def.pivot;c.save();c.translate(Math.round(x),Math.round(y));c.scale(e.flip?-e.scale:e.scale,e.scale);c.imageSmoothingEnabled=false;c.globalAlpha=(lite()?.7:1)*level('particles');
    if(e.tint)c.filter=e.tint;
    c.drawImage(img,f[0],f[1],f[2],f[3],-p[0],-p[1],f[2],f[3]);c.restore();
  }
  let needsClear=false;
  function frame(t){
    const fps=options().fps;
    if((fps===30||fps===60)&&t-frameLast<1000/fps-1){requestAnimationFrame(frame);return;}
    const dt=Math.min(80,Math.max(0,t-frameLast||16));frameLast=t;
    if(!document.hidden&&window.RiftFront?.playing!==false){
      if(page==='battle'||page==='studio')dioMotion.frame(dt,activeTimeStop);
      // An idle arena needs no layout reads and no full-canvas clears.
      const loops=page==='battle'&&!lite()&&(currentScene()==='park'&&(!options().air||options().air==='full')||
        B&&[B.a,B.b].some(team=>team.some(u=>u.hp>0&&(u.shield||u.bomb||u.skip))));
      const active=!!(fxObjects.length||loops);
      const c=(active||needsClear)&&getSurface();
      needsClear=active;
      if(c){const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);
        if(!lite()){
          if(page==='battle'&&currentScene()==='park'&&(!options().air||options().air==='full'))drawEffect(g,{key:'leaves',x:c.width*.2,y:c.height*.16,scale:2.6,age:(activeTimeStop?.started??t)%RIFT_PACK.vfx.leaves.duration,ttl:1});
          if(B&&page==='battle')for(const u of [...B.a,...B.b]){if(u.hp<=0)continue;if(u.shield)loopFX('shield',u,1.35);if(u.bomb)loopFX('mark',u,1.3,800);if(u.skip)loopFX('stun',u,1.4);}
        }
        fxObjects=fxObjects.filter(e=>{if(!activeTimeStop||e.duringStop)e.age+=dt*e.rate;if(e.age>=e.ttl)return false;if(e.age>=0)drawEffect(g,e);return true;});
      }
      if(localFX.length)localFX=localFX.filter(e=>{e.age+=dt;if(!e.canvas.isConnected||e.age>=e.ttl){e.canvas.remove();return false;}const c=e.canvas.getContext('2d');c.clearRect(0,0,e.canvas.width,e.canvas.height);drawEffect(c,e);return true;});
      if(demoAuto&&page==='studio'&&!busy()&&t>=demoNext){demoNext=t+3800;preview('ult');}
      if(t>=ambAt){ambAt=t+14000+rnd()*9000;ambient();if(ambientVoice&&['park','parkAnime','morioh'].includes(currentScene()))sound('bird',{gain:.12,pan:rnd()-.5});}
    }
    requestAnimationFrame(frame);
  }
  function elementFX(key,el,scale=1.8){
    if(!el||!images.has(key)||options().quiet)return;
    const c=document.createElement('canvas');c.width=Math.max(100,Math.floor(el.clientWidth));c.height=Math.max(80,Math.floor(el.clientHeight));c.className='local-vfx';el.style.position='relative';el.append(c);
    localFX.push({key,canvas:c,x:c.width*.5,y:c.height*.65,scale,age:0,ttl:RIFT_PACK.vfx[key].duration});
  }
  function floating(u,text,kind='damage'){
    if(options().numbers===false)return;
    const el=u&&document.querySelector(`[data-fighter="${u.uid}"]`);if(!el)return;
    const fast=speed>=3;
    const numbers=el.querySelectorAll('.combat-number');
    if(numbers.length>=(fast?2:3))numbers[0].remove();
    const f=document.createElement('b');
    f.className='combat-number '+kind+(fast?' compact':'');
    f.textContent=text;
    const lane=(Number(el.dataset.lane)||0)%(fast?2:3);
    el.dataset.lane=lane+1;
    f.style.left=(fast?[37,63]:[50,28,72])[lane]+'%';
    f.style.setProperty('--drift',(rnd()*22-11)+'px');
    el.append(f);
    setTimeout(()=>f.remove(),fast?430:850);
  }
  function setHealth(u,hp,shieldValue=0){
    const el=u&&document.querySelector(`[data-fighter="${u.uid}"]`);if(!el)return;
    const b=el.querySelector('.bar i'),v=el.querySelector('.hp');if(b){b.style.width=100*Math.max(0,hp)/u.max+'%';b.parentElement.setAttribute('aria-valuenow',Math.max(0,hp));}if(v)v.textContent=Math.max(0,hp)+'/'+u.max;
    el.classList.toggle('dead',hp<=0);const sh=el.querySelector('.shield-value');
    if(sh)sh.textContent=shieldValue?sourceText('shield')+' '+shieldValue:'';
  }
  function announce(a,title,type){
    if(page!=='battle'&&page!=='studio')return;const arena=document.querySelector('.arena');if(!arena)return;
    arena.querySelector('.ultimate-cut')?.remove();const b=document.createElement('div');b.className='ultimate-cut '+type;
    const name=document.createElement('small');name.textContent=a.name+' // '+sourceText('ult');const h=document.createElement('strong');h.textContent=title;b.append(name,h);arena.append(b);
    if(type!=='dio-time'&&type!=='jotaro-time')setTimeout(()=>b.remove(),Math.max(700,1500/speed));
    if(['time','erase','zero','gravity'].includes(type)){const cls=type==='time'?'time-stop':type==='erase'?'time-erase':type==='zero'?'zero-field':'gravity-field';arena.classList.remove('time-stop','time-erase','zero-field','gravity-field');arena.classList.add(cls);const tag=String(performance.now());arena.dataset.stopTag=tag;setTimeout(()=>{if(arena.dataset.stopTag===tag)arena.classList.remove(cls);},Math.max(500,2100/speed));}
    return b;
  }
  function stopDioVoice(){
    try{dioVoice?.stop();}catch{}
    dioVoice=null;
  }
  function playDioVoice(key,gain=.72){
    stopStandVoice();
    stopDioVoice();
    dioVoice=sound(key,{gain});
    return dioVoice;
  }
  function stopStandVoice(){
    try{standVoice?.stop();}catch{}
    standVoice=null;
  }
  function playStandVoice(key){
    stopDioVoice();
    stopStandVoice();
    standVoice=sound(key,{gain:.72});
    return standVoice;
  }
  function beginTimeStop({a,t,resisted},sp){
    const arena=document.querySelector('.arena');
    if(!arena)return;
    endTimeStop(false);
    const dio=a.id==='dio', tint=dio?dioTimeTint:jotaroTint;
    const active={arena,id:a.id,uid:a.uid,resisted,tint,started:performance.now()};
    activeTimeStop=active;
    active.banner=announce(a,ULT[a.id][0],dio?'dio-time':'jotaro-time');
    paintTimeStop(arena);
    const ttl=Math.max(260,860/sp);
    if(dio&&dioMotion.ready()){
      const cast=Math.max(220,950/sp);
      dioMotion.play(a,'world',cast);
      dioMotion.effect('clock',a,sp);
      dioMotion.effect('charge',a,sp);
      if(!lite())dioMotion.effect('wave',a,sp,cast*.32);
    }else unitFX('time',a,lite()?1.65:2.08,{tint,duringStop:true,ttl});
    if(!dio&&!lite())unitFX('shockwave',a,1.9,{tint,duringStop:true,ttl:Math.min(ttl,320)});
    active.owner=a;
    active.paused=arena.getAnimations({subtree:true}).filter(anim=>{
      const el=anim.effect?.target;
      return anim.playState==='running'&&el?.closest('.scenery,.res-scenery,.actor-wrap')&&
        !el.closest('.dio-time-owner,.jotaro-time-owner,.time-resisted');
    });
    for(const anim of active.paused)anim.pause();
    const voice=dio?playDioVoice('dio-za-warudo'):playStandVoice('jotaro-time-voice');
    const freeze=dio?'dio-freeze':'jotaro-freeze';
    const freezeSound=()=>{
      if(activeTimeStop===active)sound(buffers.has(freeze)?freeze:'time',{gain:.36,rate:dio?1:.86});
    };
    if(voice)wait(freezeSound,Math.max(80,350/sp));
    else freezeSound();
    wait(()=>{
      if(activeTimeStop!==active)return;
      if(dio){
        sound('dio-clock',{gain:.32});
        approachDio(a,t,Math.max(45,105/sp),450);
      }
      if(!dio||!dioMotion.ready())choreography(a,t,true);
    },Math.max(200,(dio?850:735)/sp));
  }
  function paintTimeStop(arena){
    if(!activeTimeStop||!arena)return;
    const stop=activeTimeStop;
    stop.arena=arena;
    arena.dataset[stop.id==='dio'?'dioTime':'jotaroTime']='stopped';
    arena.querySelector(`[data-fighter="${stop.uid}"]`)?.classList.add(stop.id+'-time-owner');
    for(const uid of stop.resisted||[])arena.querySelector(`[data-fighter="${uid}"]`)?.classList.add('time-resisted');
    if(stop.banner)arena.append(stop.banner);
  }
  function endTimeStop(resume){
    if(!activeTimeStop)return;
    const {arena,id,tint,banner,owner,paused}=activeTimeStop;
    for(const anim of paused||[])if(anim.playState==='paused'&&anim.effect.target?.isConnected)anim.play();
    activeTimeStop=null;
    const dio=id==='dio';
    delete arena.dataset.dioTime;
    delete arena.dataset.jotaroTime;
    for(const unit of arena.querySelectorAll('.dio-time-owner,.jotaro-time-owner,.time-resisted')){
      unit.classList.remove('dio-time-owner','jotaro-time-owner','time-resisted');
    }
    banner?.remove();
    if(dio)stopDioVoice();else if(!resume)stopStandVoice();
    if(resume&&arena.isConnected){
      if(dio)sound('dio-resume',{gain:.66});
      else sound(buffers.has('jotaro-resume')?'jotaro-resume':'haste',{gain:.36,rate:1.15});
      if(dio&&dioMotion.ready()){
        dioMotion.effect('shatter',owner,speed);
        if(!lite())dioMotion.effect('resume',owner,speed,65);
      }else if(!lite())fx('shockwave',{x:arena.clientWidth*.5,y:arena.clientHeight*.54},1.6,{ttl:270,tint});
    }
  }
  // No CSS flash layers or synthetic oscillators are left on the battle path.
  flash=function(u,kind,n){if(n)floating(u,n,kind==='special'?'healing':'damage');};
  tone=function(type){if(type==='win')return;sound(({hit:'punch1',heal:'heal',skill:'summon'})[type]||'click',{gain:.45});};
  choreography=function(a,t,ult=false){
    if(!a||!t||options().quiet||!['battle','studio'].includes(page))return;
    const arena=document.querySelector('.arena'),p=position(a),q=position(t),el=document.querySelector(`[data-fighter="${a.uid}"]`);if(!arena||!p||!q)return;
    if(stardustCues[a.id]&&!stardustCues[a.id].melee)return;
    if(visualAsset(a.id)){
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      const actor=el?.querySelector('.actor-wrap');
      if(!actor)return;
      actor.getAnimations().forEach(animation=>animation.cancel());
      const x=q.x-p.x-Math.sign(q.x-p.x)*Math.min(70,Math.abs(q.x-p.x)*.23);
      const y=q.y-p.y;
      const duration=Math.max(150,(ult?570:390)/speed);
      return actor.animate([
        {translate:'0px 0px',offset:0,easing:'cubic-bezier(.39,.02,.91,.4)'},
        {translate:`${x}px ${y}px`,offset:.40},
        {translate:`${x*.96}px ${y}px`,offset:ult?.69:.52,easing:'ease-out'},
        {translate:'0px 0px',offset:1}
      ],{duration});
    }
  };
  // Follow the queued target, including retargets. No combat state is written.
  function approachDio(a,t,lead,hold){
    if(!dioMotion.ready())return;
    const actor=document.querySelector(`[data-fighter="${a.uid}"] .actor-wrap`);
    if(!actor)return;
    const from=position(a);
    actor.getAnimations().forEach(anim=>anim.cancel());
    const p=position(a),q=position(t);
    if(!p||!q||!from)return;
    const x=q.x-p.x-Math.sign(q.x-p.x)*Math.min(p.height*.62,Math.abs(q.x-p.x)*.35);
    const y=q.y-p.y;
    const duration=lead+hold+Math.max(45,105/speed);
    actor.animate([
      {translate:`${from.x-p.x}px ${from.y-p.y}px`},
      {translate:`${x}px ${y}px`,offset:lead/duration},
      {translate:`${x}px ${y}px`,offset:(lead+hold)/duration},
      {translate:'0px 0px'}
    ],{duration,easing:'linear'});
  }
  function emit(e){B?.observe?.(e);if(queue)queue.push(e);else play(e);}
  function impact(e){
    const target=e.t;if(!target)return;const dead=e.hp===0,huge=e.amount>=Math.max(8,target.max*.25);
    if(e.dodged){unitFX(e.dodged==='erase'?'blink':'cleanse',target,2);floating(target,sourceText(e.dodged==='erase'?'missFloat':'zeroFloat'),'guard');sound(e.dodged==='erase'?'erase':'dispel',{gain:.33});return;}
    if(e.amount&&!e.stardustDot)signature(e,'hit',Math.max(96,(e.combo?145:245)/Math.sqrt(speed)));
    const dioHit=e.a?.id==='dio'&&e.amount>0,jotaroHit=e.a?.id==='jotaro'&&e.amount>0;
    const tint=dioHit?dioImpactTint:jotaroHit?jotaroTint:'';
    if(e.amount&&target.id==='dio'){
      dioMotion.play(target,dead?'defeat':'hurt',Math.max(120,(dead?520:300)/speed));
    }
    if(dioHit&&dioMotion.ready()){
      if(e.combo){
        dioMotion.strike(e.a,Math.max(90,180/speed));
        if(!lite())dioMotion.effect('fists',target,speed);
      }
      dioMotion.effect(huge||dead?'flare':'spark',target,speed);
    }
    const dioHitScale=e.combo?1.52:huge?2.26:1.9;
    const detonation=(e.a?.id==='kira'&&e.effect==='explosion')||(e.a?.canon&&e.effect==='bomb');
    if(detonation&&!lite()&&speed<=2){
      unitFX('shockwave',target,1.05,{ttl:175});
      unitFX('morioh-smoke',target,1.5,{delay:115,rate:Math.sqrt(speed)});
    }
    const effect=detonation?'morioh-detonation':e.effect||stardustCues[e.a?.id]?.effect;
    if(!dioHit||!dioMotion.ready())unitFX(effect||(e.blocked&&!e.amount?'block':huge?'critical':'punch'),target,dioHit?dioHitScale:jotaroHit&&e.combo?1.53:detonation||stardustCues[e.a?.id]?1.1:['explosion','bomb'].includes(e.effect)?2.4:2.5,
      {flip:e.a?.side==='enemy',tint,duringStop:!!activeTimeStop});
    if(dioHit&&huge&&!e.combo&&!lite())unitFX('shockwave',target,1.4,{ttl:220,tint:dioImpactTint});
    floating(target,e.amount?'\u2212'+e.amount:sourceText('shield'),e.amount?(dioHit?'dio-damage':jotaroHit?'jotaro-damage':'damage'):'guard');setHealth(target,e.hp,e.shield);
    const bespoke=dioHit&&buffers.has('dio-impact');
    if(bespoke)sound('dio-impact',{gain:e.combo?.26:.63,rate:e.combo?1.14:1});
    else if(jotaroHit&&!e.combo&&buffers.has('jotaro-impact'))sound('jotaro-impact',{gain:.58});
    else if(!(dioHit&&e.combo&&!activeTimeStop&&dioVoice)){
      sound(e.blocked&&!e.amount?'block':['explosion','bomb'].includes(e.effect)?'explode':huge?'heavy':moriohHits[e.a?.id]||stardustCues[e.a?.id]?.sound||['punch1','punch2','punch3'][Math.floor(rnd()*3)],
        {gain:e.combo&&(dioHit||jotaroHit||stardustCues[e.a?.id])?.26:e.effect==='explosion'?.5:.48,pan:target.side==='enemy'?.18:-.18,rate:(jotaroHit?1.08:.95)+rnd()*.1});
    }
    const el=document.querySelector(`[data-fighter="${target.uid}"]`);if(options().flashes!==false)el?.classList.add('hit');setTimeout(()=>el?.classList.remove('hit'),160);
    if(options().shake!==false&&e.amount&&!activeTimeStop&&featured.has(target.id)&&!lite()&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const actor=el?.querySelector('.actor-wrap');
      const push=target.side==='enemy'?1:-1;
      actor?.animate([{translate:'none'},{translate:`${push*(huge?7:4)}px 1px`,offset:.3},{translate:'none'}],{duration:huge?190:145,easing:'ease-out'});
    }
    if(dead&&(target.id!=='dio'||!dioMotion.ready()))unitFX('death',target,2.4,{delay:100,duringStop:!!activeTimeStop,tint});
  }
  const skillClips={heal:'bloom',pierce:'erasure',stun:'gravity',ora:'barrage',world:'time',silence:'silence',bomb:'mark',shield:'shield',bind:'vines',harvest:'harvest',adapt:'shield',teamheal:'bloom',life:'life',cancel:'cleanse',extra:'haste',regen:'bloom',evade:'blink',aoe:'shockwave',rage:'aura'};
  const ultClips={heal:'bloom',pierce:'erasure',freeze:'gravity',time:'time',book:'silence',blast:'explosion',vine:'vines',bind:'vines',rush:'haste',shield:'shield',teamheal:'bloom',life:'life',zero:'cleanse',disc:'silence',gravity:'gravity',train:'shield',kars:'slash',erase:'erasure'};
  function play(e){
    if(document.hidden)return 0;
    if(!['battle','studio'].includes(page))return 20;
    const sp=Math.max(1,speed);
    if(e.type==='skill'||e.type==='ultimate'){
      const ult=e.type==='ultimate',clock=e.a.id==='dio'||e.a.id==='jotaro';
      const duration=ult?(clock?950:620):(clock?230:300);
      signature(e,e.type,Math.max(ult?180:110,duration/sp));
    }else if(e.type==='heal'&&e.source==='josuke')signature(e,'heal',Math.max(100,270/sp));
    else if(e.type==='passive')signature(e,'passive',Math.max(100,270/sp));
    if(e.type==='passive'){
      if(e.a.id==='jotaro'){
        const resist=e.label===timeResistance;
        unitFX(resist?'cleanse':'aura',e.t,1.7,{tint:jotaroTint,duringStop:resist});
        floating(e.t,resist?sourceText('resistance'):e.label,'guard');
        sound(resist?'dispel':'select',{gain:.27});
        return Math.max(100,300/sp);
      }
      if(e.label==='BITES THE DUST')sound('ominous',{gain:.25});if(e.label==='RETURN TO ZERO')sound('dispel',{gain:.45});unitFX(e.label.includes('ZERO')?'cleanse':e.label.includes('TIME')?'time':'aura',e.t,1.8);floating(e.t,e.label,'guard');sound('select',{gain:.27});return Math.max(100,300/sp);
    }
    if(e.type==='attack'){
      if(!e.effect&&!e.dodged&&!e.combo&&!e.stardustDot){
        if(e.a?.id==='dio'){
          dioMotion.play(e.a,'attack',Math.max(120,400/sp));
          dioMotion.effect('streak',e.t,sp,Math.max(0,100/sp));
        }
        if(stardustCues[e.a?.id]&&!stardustCues[e.a.id].melee)stardustCast(e.a,e.t,.95,sp,Math.max(50,170/sp));
        else{choreography(e.a,e.t);sound('dash',{gain:.18,rate:1.12});}
      }
      const delay=e.effect||e.combo?0:Math.max(50,170/sp),ep=epoch;
      wait(()=>{if(ep===epoch)impact(e);},delay);return e.combo?Math.max(65,150/sp):Math.max(100,400/sp);
    }
    if(e.type==='skill'){
      if(e.a.id==='dio'){
        if(!dioMotion.ready())choreography(e.a,e.t,true);
        if(dioMotion.ready()){
          dioMotion.play(e.a,'skill',Math.max(100,230/sp));
          dioMotion.effect('rise',e.a,sp);
        }else unitFX('barrage',e.t,lite()?1.25:1.72,{ttl:Math.max(160,450/sp),tint:dioImpactTint});
        playDioVoice('dio-barrage');
        return Math.max(100,230/sp);
      }
      if(e.a.id==='jotaro'){
        choreography(e.a,e.t,true);
        unitFX('barrage',e.t,lite()?1.25:1.75,{ttl:Math.max(160,450/sp),tint:jotaroTint});
        floating(e.a,'ORA ORA','guard');
        if(!playStandVoice('jotaro-ora'))sound('sweep',{gain:.28,rate:1.17});
        return Math.max(100,230/sp);
      }
      const stardust=stardustCues[e.a.id];
      if(stardust){
        stardustCast(e.a,e.t,1.3,sp);
        const voice=e.a.id+'-skill';
        if(e.a.id!=='kakyoin'&&buffers.has(voice))playStandVoice(voice);
        sound(stardust.sound,{gain:.37});
        return Math.max(100,300/sp);
      }
      const cue=moriohCues[e.a.id];
      if(cue){
        const anchor=e.a.id==='josuke'?(e.ally||e.a):e.t;
        if(e.a.id==='okuyasu')choreography(e.a,e.t,true);
        unitFX(cue.effect,anchor,cue.effect.startsWith('morioh-')?1.15:2.1,{rate:Math.sqrt(sp)});
        const voice=e.a.id+'-skill';
        if(buffers.has(voice))playStandVoice(voice);
        sound(cue.sound,{gain:.34});
        return Math.max(100,300/sp);
      }
      const clip=skillClips[e.a.type]||'aura';const anchor=['ora','pierce','stun','silence','bomb','bind','evade'].includes(e.a.type)?e.t:e.a;
      unitFX(clip,anchor,clip==='time'?3.2:2.1,{rate:Math.min(1.7,Math.sqrt(sp))});
      sound(e.a.type==='world'?'time':e.a.type==='silence'?'page':'sweep',{gain:.23});return Math.max(100,230/sp);
    }
    if(e.type==='ultimate'){
      if(e.a.id==='dio'||e.a.id==='jotaro'){
        beginTimeStop(e,sp);
        return Math.max(220,950/sp);
      }
      const stardust=stardustCues[e.a.id];
      if(stardust){
        announce(e.a,ULT[e.a.id][0],ULT[e.a.id][3]);
        stardustCast(e.a,e.t,1.5,sp);
        if(e.a.id==='kakyoin'&&buffers.has('kakyoin-skill'))playStandVoice('kakyoin-skill');
        sound(stardust.sound,{gain:.42});
        return Math.max(180,620/sp);
      }
      if(moriohCues[e.a.id]){
        const id=e.a.id;
        if(buffers.has(id+'-ultimate'))playStandVoice(id+'-ultimate');
        announce(e.a,ULT[id][0],ULT[id][3]);
        if(id==='josuke'){unitFX('bloom',e.a,2);sound('heal',{gain:.38});}
        if(id==='okuyasu'){choreography(e.a,e.t,true);unitFX('morioh-space',e.t,1.3,{rate:Math.sqrt(sp)});sound('erase',{gain:.42});}
        if(id==='koichi'){unitFX('morioh-pressure',e.t,1.4,{rate:Math.sqrt(sp)});sound('stone',{gain:.38});}
        if(id==='kira'){unitFX('mark',e.t,1.7);sound('tension',{gain:.36});}
        return Math.max(180,620/sp);
      }
      const def=ULT[e.a.id];sound(def[3]==='erase'?'ominous':def[3]==='time'?'tension':def[3]==='rush'?'riser':'cinematic',{gain:.16,rate:Math.min(1.7,Math.sqrt(sp))});announce(e.a,def[0],def[3]);unitFX(ultClips[def[3]]||'aura',['pierce','freeze','blast','book','gravity'].includes(def[3])?e.t:e.a,def[3]==='time'?2.3:2.3,{rate:Math.min(1.4,Math.sqrt(sp))});
      choreography(e.a,e.t,true);sound(({time:'time',blast:'explode',erase:'erase',book:'page',disc:'page',rush:'haste',heal:'heal',zero:'dispel',kars:'slash',gravity:'stone'})[def[3]]||'summon',{gain:.4});return Math.max(220,950/sp);
    }
    if(e.type==='heal'&&e.t?.id==='dio'&&e.amount&&dioMotion.ready()){
      dioMotion.effect('blood',e.t,sp);
      floating(e.t,'+'+e.amount,'healing');setHealth(e.t,e.hp,e.shield);sound('heal',{gain:.25});
      return Math.max(60,180/sp);
    }
    if(e.type==='revive'&&e.t?.id==='dio')dioMotion.play(e.t,'idle');
    if(e.type==='heal'){if(e.source==='josuke')unitFX('morioh-restore',e.t,1.3,{rate:Math.sqrt(sp)});else{unitFX('heal',e.t,1.4);if(!lite())unitFX('bloom',e.t,2.2);}floating(e.t,'+'+e.amount,'healing');setHealth(e.t,e.hp,e.shield);sound('heal',{gain:.32});return Math.max(60,180/sp);}
    if(e.type==='shield'){unitFX('shield',e.t,1.9);floating(e.t,'+'+e.amount,'guard');sound('shield',{gain:.3});return Math.max(50,130/sp);}
    if(e.type==='status'){
      if(e.status==='hamonTrap'){unitFX('hamon',e.t,1.1,{rate:Math.sqrt(sp)});return 60;}
      if(e.status==='green-thread'||e.status==='burning'){
        unitFX(e.status==='green-thread'?'vines':'stardust-fire',e.t,1.15,{rate:Math.sqrt(sp)});
        return 60;
      }
      if(e.source==='koichi'&&e.status==='skip')unitFX('morioh-pressure',e.t,1.1,{rate:Math.sqrt(sp)});else unitFX(e.status==='skip'?'stun':e.status==='bomb'?'mark':'silence',e.t,1.9);return 60;}
    if(e.type==='revive'){unitFX('revive',e.t,2);floating(e.t,sourceText('reviveFloat'),'healing');setHealth(e.t,e.hp);sound('heal',{gain:.4});return 240/sp;}
    return 40;
  }
  // Skills resolve against real, living targets; presentation is deliberately separate.
  hit=function(a,t,m=1,pierce=false,{stardustDot=false,survives=false}={}){
    if(!t||t.hp<=0||!a)return;let special=null;
    if(t.dodge&&a.id!=='ger'){t.dodge=0;special='erase';}
    else if(t.zero){t.zero=0;special='zero';}
    else if(t.redirect){t.redirect=0;special='train';}
    if(special){emit({type:'attack',a,t,dodged:special});return;}
    let n=Math.max(1,Math.floor(a.atk*m));if(t.id==='mik'&&t.first){t.first=false;n=Math.max(1,Math.floor(n*.3));}
    let blocked=0;if(!pierce&&t.shield){blocked=Math.min(n,t.shield);t.shield-=blocked;n-=blocked;}
    if(survives)n=Math.min(n,t.hp-1);
    const actual=Math.min(t.hp,n);t.hp=Math.max(0,t.hp-n);a.dealt=(a.dealt||0)+actual;
    emit({type:'attack',a,t,actual,amount:n,blocked,hp:t.hp,shield:t.shield,combo:inCombo,stardustDot,effect:a.isBomb?'bomb':inCombo&&a.id==='kira'?'explosion':inCombo&&['okuyasu','diavolo'].includes(a.id)?'erasure':inCombo&&a.id==='kars'?'slash':null});log(`${a.name} > ${t.name}: ${n}`);
    if(t.hp===0&&t.revive){t.revive--;t.hp=Math.max(1,Math.floor(t.max*.35));emit({type:'revive',t,hp:t.hp});}
    else if(t.hp===0&&t.id==='reimi'&&B){live(t.side==='ally'?B.a:B.b).forEach(u=>shield(u,u.max*.1));}
  };
  heal=function(u,n){if(!u||u.hp<=0)return;const val=Math.min(u.max-u.hp,Math.max(1,Math.floor(n)));if(!val)return;u.hp+=val;emit({type:'heal',t:u,amount:val,hp:u.hp,shield:u.shield,source:turnContext?.actor.id});log(u.name+' +'+val+' HP');};
  shield=function(u,n){if(!u||u.hp<=0||!B)return;const val=Math.max(u.shield,Math.max(1,Math.floor(n)));u.shield=val;u.shieldUntil=B.round+1;emit({type:'shield',t:u,amount:val});};
  status=function(u,k){if(!u||u.hp<=0)return;if(u.immune){u.immune--;return;}if(k==='skip'&&u.id==='jotaro'&&!u.timeResist){u.timeResist=true;log(u.name+' / '+sourceText('resistance'));return;}u[k]=1;emit({type:'status',t:u,status:k});};
  skill=function(a,x,y){
    let t=pick(live(y));if(!t)return;log(a.name+' / '+a.skill);emit({type:'skill',a,t});
    const strike=(target,m=1,p=false)=>hit(a,target?.hp>0?target:pick(live(y)),m,p);
    switch(a.type){
      case'heal':{const h=weak(x.filter(u=>u!==a));if(h)heal(h,h.max*(h.id==='okuyasu'&&!a.synergy?(a.synergy=true,.45):.3));else strike(t,.5);break;}
      case'pierce':strike(t,1.3,true);break;case'stun':status(t,'skip');break;
      case'ora':case'world':for(let i=0;i<3;i++)strike(a.type==='world'?pick(live(y)):t,a.type==='world'?.4:.45);status(t,'skip');break;
      case'silence':status(t,'silence');break;case'bomb':if(t.immune)t.immune--;else t.bomb={atk:a.atk,name:a.name,side:a.side,uid:a.uid,isBomb:true};break;
      case'shield':{const h=weak(x);if(h)shield(h,h.max*.25);break;}
      case'bind':live(y).slice(0,2).forEach(u=>strike(u,.6));status(t,'skip');break;
      case'harvest':for(let i=0;i<2;i++)strike(pick(live(y)),.2);break;case'adapt':shield(a,a.max*.15);break;
      case'teamheal':live(x).forEach(u=>heal(u,u.max*.1));break;case'life':{const h=weak(x);if(h)heal(h,h.max*.15);strike(t,.7);break;}
      case'cancel':live(x).forEach(u=>u.immune=1);break;case'extra':strike(t);break;case'regen':heal(a,a.max*.25);break;
      case'evade':shield(a,a.max*.35);strike(t,1.5);break;case'aoe':live(y).forEach(u=>strike(u,.75));break;case'rage':strike(t,a.hp/a.max<.4?1.8:.8);break;
    }
  };
  // Keep the existing ultimate formulas, but remove their synchronous visual side effects.
  const resolveUltimate=ultimate;
  ultimate=function(a,x,y){
    const t=live(y)[0];if(!t)return;emit({type:'ultimate',a,t});
    const ch=choreography,tn=tone,currentPage=page;
    try{choreography=()=>{};tone=()=>{};page='resolving';resolveUltimate(a,x,y);}finally{choreography=ch;tone=tn;page=currentPage;}
  };
  act=function(a,x,y){
    if(a.hp<=0)return;if(a.shieldUntil<B.round)a.shield=0;
    if(a.bomb){const bomb={...a.bomb,isBomb:true};a.bomb=null;hit(bomb,a,1.2);live(x).filter(u=>u!==a).forEach(u=>hit(bomb,u,.3));if(a.hp<=0)return;}
    if(a.skip){a.skip=0;log(a.name+' / '+sourceText('stopLog'));emit({type:'status',t:a,status:'skip'});return;}
    const sil=a.silence;a.silence=0;a.turn++;hit(a,pick(live(y)));
    if(a.turn%a.period===0&&!sil&&live(y).length)skill(a,x,y);
    const d=ULT[a.id];if(d&&a.hp>0){a.charge=Math.min(d[1],(a.charge||0)+1);if(a.charge>=d[1]&&!sil&&live(y).length){a.charge=0;ultimate(a,x,y);}}
  };
  // Canon-inspired combat layer. Presentation is emitted through the existing queue.
  const baseCombat= combat;
  combat=function(u,side,scale=1){const a=baseCombat(u,side,scale);Object.assign(a,{guardAt:0,rewindUsed:false,rewindHP:a.max,adaptHits:{},readTargets:new Set(),gravityRound:0,accel:0,bound:0,passiveCount:0});return a;};
  let turnContext=null;
  const legacyHit=hit,legacySkill=skill,legacyUlt=ultimate,legacyStatus=status;
  function proc(a,label,t=a){a.passiveCount=(a.passiveCount||0)+1;log('✦ '+a.name+' · '+label);emit({type:'passive',a,t,label});}
  function ready(a){return (a.turn||0)>=(a.guardAt||0);}
  function cooldown(a,n=3){a.guardAt=(a.turn||0)+n;}
  function drain(t,n=1){if(t?.hp>0&&!turnContext?.cancelled&&!turnContext?.blocked.has(t.uid))t.charge=Math.max(0,(t.charge||0)-n);}
  function cleanse(t){if(!t)return;t.skip=0;t.silence=0;t.bomb=null;t.bound=0;t.greenThread=null;t.burning=null;t.hamonTrap=null;}
  function opposing(a){return B?(a.side==='ally'?B.b:B.a):[];}
  const sunSensitive=id=>['dio','heaven','vanilla_ice','kars_base'].includes(id);
  function guard(a,t){
    if(!a||!t||a.side===t.side)return false;
    if(turnContext?.actor===a&&turnContext.cancelled)return true;
    if(turnContext?.blocked.has(t.uid))return true;
    if(t.id==='ger'&&a.id!=='ger'&&ready(t)){
      cooldown(t);if(turnContext?.actor===a)turnContext.cancelled=true;proc(t,'RETURN TO ZERO');return true;
    }
    if(t.id==='diavolo'&&a.id!=='ger'&&(ready(t)||t.dodge)){
      cooldown(t);t.dodge=0;turnContext?.blocked.add(t.uid);proc(t,'EPITAPH / TIME ERASE');return true;
    }
    return false;
  }
  hit=function(a,t,m=1,pierce=false,{stardustDot=false,sunAttack=false}={}){
    if(!a||!t||t.hp<=0||guard(a,t))return;
    const direct=!stardustDot&&!a.isBomb;
    if(direct&&t.inVoid){
      t.inVoid=false;
      emit({type:'attack',a,t,dodged:'erase'});
      return;
    }
    if(direct&&t.bladeGuard){t.bladeGuard=false;m*=.5;proc(t,sourceText('parry'));}
    if(direct&&t.id==='joseph_young'&&!t.readTargets.has(a.uid)){
      t.readTargets.add(a.uid);m*=.5;proc(t,sourceText('prediction'));
    }
    if(a.id==='yukako'&&t.bound)m*=1.35;
    if(t.id==='joseph'&&ready(t)){cooldown(t);m*=.4;proc(t,sourceText('foreseen'));}
    if(t.id==='polnareff'&&!t.unarmored&&!stardustDot)m*=.85;
    if(t.id==='cmoon'&&t.gravityRound!==(B?.round||1)){t.gravityRound=B?.round||1;m*=.75;proc(t,sourceText('gravity'));}
    if(t.id==='kars'){const k=a.uid||a.id;t.adaptHits??={};const n=t.adaptHits[k]||0;t.adaptHits[k]=n+1;m*=1-Math.min(.3,n*.1);if(n===3)proc(t,sourceText('adapt'));}
    if(t.id==='heaven'&&!t.rewriteUsed){t.rewriteUsed=true;proc(t,'REALITY OVERWRITE');return;}
    if(t.id==='valentine'&&ready(t)&&a.id!=='ger'){
      cooldown(t);const other=live(opposing(t)).find(u=>u!==a);proc(t,'LOVE TRAIN');if(other)legacyHit(t,other,Math.max(.05,a.atk*m/t.atk),pierce);return;
    }
    const before=t.hp;
    if(a.id==='okuyasu'&&!pierce&&t.shield)t.shield=Math.floor(t.shield*.75);
    const lethal=Math.max(1,Math.floor(a.atk*m))-(pierce?0:t.shield||0)>=t.hp;
    if(t.id==='kira'&&!t.rewindUsed&&lethal){t.rewindUsed=true;const old=t.hp;t.hp=Math.min(t.max,Math.max(t.hp,Math.ceil(t.max*.3),t.rewindHP||0));cleanse(t);if(t.hp>old)emit({type:'heal',t,amount:t.hp-old,hp:t.hp,shield:t.shield});if(a.hp>0)a.bomb={atk:t.atk,name:t.name,side:t.side,uid:t.uid,isBomb:true,canon:true};proc(t,'BITES THE DUST');return;}
    const survives=direct&&t.id==='vanilla_ice'&&!t.vampireSaved&&lethal&&!sunAttack;
    if(survives){t.vampireSaved=true;proc(t,sourceText('blood'));}
    legacyHit(a,t,m,pierce,{stardustDot,survives});
    if(direct&&t.id==='stroheim'&&!t.steelUsed&&t.hp>0&&before>t.hp&&t.hp*2<=t.max){
      t.steelUsed=true;proc(t,sourceText('steel'));shield(t,t.max*.2);
    }
    if(a.id==='dio'&&a.hp>0&&before>t.hp)heal(a,Math.max(1,Math.floor((before-t.hp)*.2)));
  };
  status=function(t,k){if(!t||t.hp<=0)return;if(turnContext&&guard(turnContext.actor,t))return;if(t.immune){t.immune--;return;}if(k==='skip'&&t.controlUntil>=(B?.round||1))return;t[k]=1;if(k==='skip')t.controlUntil=(B?.round||1)+1;emit({type:'status',t,status:k,source:turnContext?.actor.id});};
  const timeResistance='STAR PLATINUM / '+sourceText('resistance');
  function timeStop(a,y,event){
    const ger=live(y).find(u=>u.id==='ger'&&ready(u));
    if(ger&&guard(a,ger))return;
    for(const t of live(y)){
      if(t.id==='jotaro'&&!t.timeResist){
        t.timeResist=true;
        event.resisted.push(t.uid);
        proc(t,timeResistance);
        continue;
      }
      status(t,'skip');
    }
  }
  function targetFor(a,y){const l=live(y);
    if(B?.lab&&B.aiming){
      const forced=l.find(u=>u.uid===B[a.side==='ally'?'targetb':'targeta']);
      if(forced)return forced;
    }
    if(a.id==='holhorse')return l.sort((a,b)=>a.hp-b.hp)[0];if(a.id==='kira')return l.sort((a,b)=>b.atk-a.atk)[0];if(['okuyasu','shigechi','diavolo'].includes(a.id))return weak(l);if(['rohan','pucci'].includes(a.id))return l.sort((a,b)=>(b.charge||0)-(a.charge||0))[0];return B?.random?l[Math.floor(B.random()*l.length)]:pick(l);}
  function markStardust(source,target,key){
    if(!target||target.hp<=0||guard(source,target))return;
    if(key==='green-thread')target.greenThread=source;
    else target.burning={source,left:2};
    emit({type:'status',t:target,status:key});
  }
  function returnClacker(t){
    const owner=t.hamonTrap;
    t.hamonTrap=null;
    hit(owner,t,.65,false,{stardustDot:true});
  }
  function resolveStardust(target){
    if(target.hamonTrap) returnClacker(target);
    if(target.hp<=0)return;
    if(target.greenThread){
      const source=target.greenThread;target.greenThread=null;
      const before=target.hp+(target.shield||0);
      hit(source,target,.5,false,{stardustDot:true});
      if(target.hp>0&&target.hp+(target.shield||0)<before)target.bound=1;
    }
    if(target.hp>0&&target.burning){
      const {source}=target.burning;
      if(--target.burning.left<=0)target.burning=null;
      hit(source,target,.25,false,{stardustDot:true});
    }
  }
  function strikeMany(a,y,n,m,t,p=false){for(let i=0;i<n&&!turnContext?.cancelled;i++){const u=t?.hp>0?t:targetFor(a,y);if(!u)break;hit(a,u,m,p);}}
  function mark(a,t){if(!t||t.hp<=0||guard(a,t))return;t.bomb={atk:a.atk,name:a.name,side:a.side,uid:a.uid,isBomb:true,canon:true};emit({type:'status',t,status:'bomb'});}
  skill=function(a,x,y){if(!CANON[a.id])return legacySkill(a,x,y);const t=targetFor(a,y);if(!t||turnContext?.cancelled)return;const h=weak(x),other=weak(x.filter(u=>u!==a));emit({type:'skill',a,t,ally:other});log(a.name+' / '+a.skill);const strike=(m,p=false)=>hit(a,t,m,p);inCombo=true;try{switch(a.id){
    case'vanilla_ice':strike(1.1,true);if(!turnContext.cancelled)a.inVoid=true;break;
    case'stroheim':strikeMany(a,y,2,.45,t);strikeMany(a,y,1,.45,t,true);break;
    case'kars_base':strike(1.25);if(!turnContext.cancelled)a.bladeGuard=true;break;
    case'joseph_young':{
      const exposed=!t.inVoid;
      hit(a,t,.75,false,{sunAttack:true});
      if(exposed&&t.hp>0&&!guard(a,t)){t.hamonTrap=a;emit({type:'status',t,status:'hamonTrap'});}
      break;
    }
    case'kakyoin':strikeMany(a,y,3,.45,t);break;
    case'polnareff':strikeMany(a,y,3,.4,t);break;
    case'avdol':strike(1.3);markStardust(a,t,'burning');break;
    case'holhorse':strike(.95);{const other=targetFor(a,y.filter(u=>u!==t));if(other)hit(a,other,.7);}break;
    case'josuke':if(other)heal(other,other.max*.3);else strike(1.3);break;
    case'okuyasu':strike(1.45,true);drain(t);break;
    case'koichi':strike(.65);status(t,'skip');break;
    case'jotaro':strikeMany(a,y,4,.38,t);break;
    case'rohan':status(t,'silence');drain(t);break;
    case'kira':mark(a,t);break;
    case'joseph':strike(.9);if(h)shield(h,h.max*.2);break;
    case'yukako':live(y).slice(0,2).forEach(u=>{hit(a,u,.65);if(!guard(a,u))u.bound=1;});break;
    case'shigechi':strikeMany(a,y,3,.3);break;
    case'mik':shield(a,a.max*.25);break;
    case'reimi':if(h)cleanse(h);live(x).forEach(u=>heal(u,u.max*.1));break;
    case'dio':strikeMany(a,y,4,.4,t);break;
    case'giorno':if(h)heal(h,h.max*.22);strike(.85);break;
    case'ger':if(h)heal(h,h.max*.15);strike(1.1);break;
    case'pucci':strike(.95);status(t,'silence');drain(t);break;
    case'cmoon':strike(1.2,true);drain(t);break;
    case'mih':strikeMany(a,y,2,.7,t);break;
    case'heaven':if(!guard(a,t))t.shield=0;strike(1.45,true);break;
    case'valentine':shield(a,a.max*.15);strikeMany(a,y,2,.65,t);break;
    case'kars':heal(a,a.max*.2);strike(1.25);break;
    case'diavolo':if(!live(y).some(u=>u.id==='ger'))a.dodge=1;strike(1.45);break;
  }}finally{inCombo=false;}};
  ultimate=function(a,x,y){if(!CANON[a.id])return legacyUlt(a,x,y);const t=targetFor(a,y);if(!t||turnContext?.cancelled)return;const event={type:'ultimate',a,t,resisted:[]};emit(event);log('◆ '+sourceText('ultimate')+': '+a.name+' · '+ULT[a.id][0]);const h=weak(x);inCombo=true;try{switch(a.id){
    case'vanilla_ice':
      live(y).forEach(u=>{if(!guard(a,u)){if(!u.inVoid)u.shield=0;hit(a,u,.8);}});
      break;
    case'stroheim':
      for(const u of live(y)){
        const vulnerable=sunSensitive(u.id),exposed=!u.inVoid;
        hit(a,u,vulnerable?1.15:.65,false,{sunAttack:true});
        if(exposed&&vulnerable&&u.hp>0&&!guard(a,u))u.bound=1;
      }
      break;
    case'kars_base':
      for(let i=0;i<3&&!turnContext.cancelled;i++){
        const enemy=t.hp>0?t:targetFor(a,y);if(!enemy)break;
        hit(a,enemy,enemy.shield ? .55 : .75);
      }
      break;
    case'joseph_young':
      hit(a,t,sunSensitive(t.id)?2.05:1.6,false,{sunAttack:true});
      for(const u of live(y))if(u.hamonTrap===a){returnClacker(u);drain(u);}
      break;
    case'kakyoin':live(y).forEach(u=>markStardust(a,u,'green-thread'));break;
    case'polnareff':a.unarmored=true;strikeMany(a,y,5,.35,t);break;
    case'avdol':live(y).forEach(u=>{hit(a,u,.75);markStardust(a,u,'burning');});break;
    case'holhorse':strikeMany(a,y,3,.65,t);break;
    case'josuke':{const others=live(x).filter(u=>u!==a);if(others.length)others.forEach(u=>{cleanse(u);heal(u,u.max*.4);});else strikeMany(a,y,3,.6,t);break;}
    case'okuyasu':strikeMany(a,y,2,1.25,t,true);drain(t,2);break;
    case'koichi':live(y).slice(0,2).forEach(u=>{hit(a,u,.75);status(u,'skip');});break;
    case'jotaro':timeStop(a,y,event);strikeMany(a,y,6,.35,t);break;
    case'rohan':live(y).slice(0,2).forEach(u=>{status(u,'skip');status(u,'silence');drain(u,2);});break;
    case'kira':strikeMany(a,y,3,.65,t);live(y).filter(u=>u!==t).forEach(u=>hit(a,u,.45));break;
    case'joseph':live(y).slice(0,2).forEach(u=>hit(a,u,['dio','heaven'].includes(u.id)?1.45:1));if(h)shield(h,h.max*.25);break;
    case'yukako':live(y).slice(0,2).forEach(u=>{hit(a,u,1.1);status(u,'skip');});break;
    case'shigechi':strikeMany(a,y,8,.28);break;
    case'mik':shield(a,a.max*.45);strikeMany(a,y,2,.65,t);break;
    case'reimi':live(x).filter(u=>u!==a).forEach(u=>{cleanse(u);heal(u,u.max*.2);});break;
    case'dio':timeStop(a,y,event);strikeMany(a,y,7,.35,t);break;
    case'giorno':if(h){cleanse(h);heal(h,h.max*.4);}hit(a,t,1.5);break;
    case'ger':a.guardAt=a.turn;live(x).forEach(cleanse);strikeMany(a,y,5,.42,t);break;
    case'pucci':live(y).slice(0,2).forEach(u=>{hit(a,u,1.05);status(u,'silence');drain(u,2);});break;
    case'cmoon':live(y).forEach(u=>{hit(a,u,1.35,true);drain(u);});break;
    case'mih':a.accel=Math.min(4,a.accel+1);strikeMany(a,y,5,.55,t);break;
    case'heaven':timeStop(a,y,event);strikeMany(a,y,5,.45,t,true);break;
    case'valentine':a.guardAt=a.turn;shield(a,a.max*.3);strikeMany(a,y,2,.9,t);break;
    case'kars':heal(a,a.max*.35);strikeMany(a,y,3,.85,t);break;
    case'diavolo':if(!live(y).some(u=>u.id==='ger'))a.dodge=1;hit(a,t,2.4,true);break;
  }}finally{inCombo=false;}};
  act=function(a,x,y,{automatic=true}={}){
    if(a.hp<=0)return;turnContext={actor:a,cancelled:false,blocked:new Set()};
    try{
      a.rewindHP=a.hp;if(a.shieldUntil<B.round)a.shield=0;
      if(a.bomb){const bomb={...a.bomb,isBomb:true};a.bomb=null;hit(bomb,a,bomb.canon?1.45:1.2);live(x).filter(u=>u!==a).forEach(u=>hit(bomb,u,bomb.canon?.25:.3));if(a.hp<=0)return;}
      if(a.skip){a.skip=0;a.bound=0;log(a.name+' / '+sourceText('stopLog'));emit({type:'status',t:a,status:'skip'});return;}
      resolveStardust(a);if(a.hp<=0)return;
      if(a.id==='kars_base'&&a.hp<a.max)heal(a,a.max*.06);
      const sil=a.silence;a.silence=0;a.turn++;if(a.id==='kars')heal(a,a.max*.08);if(a.id==='mih')a.accel=Math.min(4,(a.accel||0)+1);
      const t=targetFor(a,y);if(!t)return;let m=a.bound?.65:1;a.bound=0;
      if(a.id==='jotaro'&&a.turn%3===0){m*=1.45;proc(a,sourceText('precision'));}if(a.id==='koichi'&&a.turn%3===0){m*=1.3;proc(a,'ECHOES');}
      if(['rohan','pucci'].includes(a.id)&&!a.readTargets.has(t.uid)){a.readTargets.add(t.uid);if(!guard(a,t))drain(t);}
      if(a.id==='polnareff'&&!a.unarmored&&a.hp*2<=a.max){a.unarmored=true;proc(a,sourceText('unarmored'));}
      const before=t.hp;
      hit(a,t,m);if(turnContext.cancelled)return;
      if(a.id==='kakyoin'&&!a.firstThread&&t.hp<before&&t.hp>0){a.firstThread=true;markStardust(a,t,'green-thread');}
      if(a.id==='avdol'&&a.turn%3===0&&t.hp<before)markStardust(a,t,'burning');
      if(a.id==='polnareff'&&a.unarmored){
        inCombo=true;try{strikeMany(a,y,1,.35,t);}finally{inCombo=false;}
      }
      if(a.id==='josuke'){const h=weak(x.filter(u=>u!==a));if(h)heal(h,h.max*.07);}if(a.id==='giorno'){const h=weak(x);if(h)heal(h,h.max*.08);}
      if(a.id==='shigechi')strikeMany(a,y,1,.22);if(a.id==='mih'&&a.accel>=2){proc(a,'TIME ACCELERATION ×'+(1+Math.floor(a.accel/2)));inCombo=true;try{strikeMany(a,y,Math.floor(a.accel/2),.45,t);}finally{inCombo=false;}}
      if(automatic&&a.turn%a.period===0&&!sil&&live(y).length&&!turnContext.cancelled)skill(a,x,y);
      const d=ULT[a.id];if(d&&a.hp>0&&!turnContext.cancelled){a.charge=Math.min(d[1],(a.charge||0)+1);if(automatic&&a.charge>=d[1]&&!sil&&live(y).length){a.charge=0;ultimate(a,x,y);}}
    }finally{turnContext=null;}
  };

  const canonSkill=skill,canonUltimate=ultimate;
  function scoped(fn,a,x,y){if(turnContext)return fn(a,x,y);turnContext={actor:a,cancelled:false,blocked:new Set()};try{return fn(a,x,y);}finally{turnContext=null;}}
  skill=(a,x,y)=>scoped(canonSkill,a,x,y);ultimate=(a,x,y)=>scoped(canonUltimate,a,x,y);
  function runQueue(events,b,done){
    if(b.lab){
      dioMotion.endPreview();
      fxObjects=fxObjects.filter(e=>!e.dioFx||!e.preview);
    }
    const ep=epoch;queueRunning=true;let i=0;
    function step(){
      if(ep!==epoch||B!==b){queueRunning=false;return;}
      if(document.hidden){wait(step,160);return;}
      if(i>=events.length){
        endTimeStop(true);queueRunning=false;refreshBattle();
        const allies=live(b.a),enemies=live(b.b);
        if(!allies.length||!enemies.length){
          for(const u of [...allies,...enemies])if(u.id==='dio'){
            dioMotion.play(u,'victory',Math.max(115,450/speed));
            dioMotion.effect('flame',u,speed);
          }
        }
        done();return;
      }
      const event=events[i++],delay=play(event);
      if(event.a?.id==='dio'&&dioMotion.ready()){
        if(event.type==='skill')approachDio(event.a,event.t,delay,160);
        if(event.type==='attack'&&event.combo&&!event.dodged){
          const next=events.slice(i).find(e=>e.type==='attack'||e.type==='ultimate'||e.type==='skill');
          const more=next?.type==='attack'&&next.combo&&next.a===event.a;
          approachDio(event.a,event.t,Math.max(20,50/speed),more?delay+230:delay*.45);
        }
      }
      wait(step,Math.max(20,delay));
    }step();
  }
  tick=function(){
    if(!B||queueRunning||B.done)return;const b=B;
    if(document.hidden){timer=setTimeout(tick,180);return;}
    if(!live(b.a).length||!live(b.b).length||b.round>150){finish(live(b.b).length===0&&live(b.a).length>0);return;}
    if(!b.order||b.orderRound!==b.round){b.order=jojoTurnOrder(b.a,b.b);b.orderRound=b.round;b.orderPos=0;}
    let a;while(b.orderPos<b.order.length&&!a){const u=b.order[b.orderPos++];if(u.hp>0)a=u;}
    if(!a){b.round++;b.order=null;timer=setTimeout(tick,Math.max(40,100/speed));return;}
    const x=a.side==='ally'?b.a:b.b,y=a.side==='ally'?b.b:b.a;b.side=a.side==='ally'?0:1;
    document.querySelectorAll('.fighter.turn').forEach(e=>e.classList.remove('turn'));document.querySelector(`[data-fighter="${a.uid}"]`)?.classList.add('turn');
    queue=[];try{act(a,x,y);}finally{const events=queue;queue=null;runQueue(events,b,()=>{
      if(B!==b)return;if(b.lab&&b.step){stopLab(sourceText('turnEnd'));return;}const over=!live(b.a).length||!live(b.b).length||b.round>150;
      timer=setTimeout(()=>{if(B!==b)return;if(over)finish(live(b.b).length===0&&live(b.a).length>0);else tick();},Math.max(60,(over?480:170)/speed));
    });}
  };
  const originalStart=start;start=function(config){
    if(B||!S)return;dioMotion.reset();clearJobs();report=null;fxObjects=[];originalStart(config);
    if(B){syncMusic();sound('start',{gain:.24});for(const u of B.a)if(STANDS[u.id])unitFX('summon',u,1.55);}
    if(['raid','event'].includes(B?.config.kind)&&B.b.some(unit=>unit.id==='dio'))playDioVoice('dio-laugh',.53);
  };
  const originalFinish=finish;finish=function(win){
    if(!B||B.done)return;
    if(B.lab){stopLab();return;}
    if(B.round>150&&live(B.a).length&&live(B.b).length){
      // A capped contest never reaches the win/loss or drop handlers.
      const {name,kind}=B.config;
      B.done=true;clearTimeout(timer);clearTimeout(next);clearJobs();
      B=run=next=null;auto=false;fxObjects=[];
      last=sourceText('drawMessage');
      report={draw:true,name,kind,turns:150,money:0,drops:[]};
      log(last);syncMusic();render();return;
    }
    const battle=B,money=S.money,before=new Set(S.units.map(u=>u.uid)),known=new Set(Object.keys(S.dex)),turns=B.round;
    clearJobs();fxObjects=[];originalFinish(win);
    const drops=S.units.filter(u=>!before.has(u.uid));report={win,turns,money:S.money-money,drops:drops.map(u=>{const fresh=!known.has(u.id);known.add(u.id);return {...u,fresh};}),name:battle.config.name,kind:battle.config.kind};
    if(!win)sound('lose',{gain:.33,battleCue:true});
    else if(drops.length)sound(drops.some(u=>u.v>=3)?'legend':'rare',{gain:.4,battleCue:true});
    syncMusic();
    if(page==='battle'){render();if(drops.length)elementFX('reveal',document.querySelector('.reward-unit'),1.8);if(report.money>0)elementFX('gem',document.querySelector('.receipt-top'),1.3);}
  };
  function currentScene(){
    if(page==='studio')return document.body.dataset.labArena||(characterDemo?'morioh':'training');
    const selected=options().arena||'auto';
    return selected==='auto'?Journey.stages[group]||'bridge':selected;
  }
  const oldScene=scene;
  scene=function(){
    if(world!==0&&page!=='studio')return oldScene();
    const k=currentScene(), air=options().air||'full';
    const layer=Journey.art[k]&&!options().quiet&&air!=='off'?' data-air="'+(air==='low'?'low':'full')+'"':'';
    return `<div class="res-scenery" data-scene="${k}"${layer} style="background-image:url('${Journey.image(k)}')"></div><div class="scene-vignette"></div>`;
  };
  // Stable DOM nodes during a turn are essential: the effect surface is never replaced by refreshBattle.
  function conditionBadges(u){
    if(u.hp<=0)return '';
    const items=[
      [u.skip,'control',sourceText('stopped')],
      [u.bomb,'bomb',sourceText('bomb')], [u.burning,'fire',sourceText('fire')+' '+u.burning?.left],
      [u.greenThread||u.hamonTrap,'trap',sourceText('trap')], [u.bound||u.weaken,'control',sourceText('weakness')],
      [u.silence,'control',sourceText('silence')], [u.inVoid,'void',sourceText('void')], [u.revive,'guard','↻ '+u.revive]
    ].filter(([active])=>active);
    const details=items.map(([,kind,label])=>label).join(' · ');
    return items.map(([,kind,label],i)=>i<2?`<span class="${kind}" title="${details}">${label}</span>`:
      i===2?`<span title="${details}">+${items.length-2}</span>`:'').join('');
  }
  fighter=function(u){
    const d=ULT[u.id],s=STANDS[u.id],isFeatured=featured.has(u.id);
    const enemy=u.side==='enemy';
    const head=isFeatured
      ? `<div class="fighter-identity"><span class="fighter-portrait">${pic(u)}</span><b title="${u.name}">${u.name}</b>${profileButton(u.id)}</div>`
      : `<b>${u.name}</b>`;
    const combined=visualAsset(u.id);
    return `<div class="fighter ${isFeatured?'part-three':''} ${combined?u.id+'-combined':''} ${enemy?'enemy':''} ${u.hp<=0?'dead':''}" data-fighter="${u.uid}" style="--unit-accent:${s?s[1]:DATA[u.id].color}">
      <div class="actor-wrap"><div class="unit-shadow"></div>${bodyVisual(u)}</div>
      <div class="tag">${head}${u.v?`<span class="variant-label">${VARIANTS[u.v]}</span>`:''}
        <div class="bar" role="progressbar" aria-label="${sourceText('health')}" aria-valuenow="${Math.max(0,u.hp)}" aria-valuemax="${u.max}"><i style="width:${100*Math.max(0,u.hp)/u.max}%"></i></div>
        <div class="statline"><span class="hp">${u.hp}/${u.max}</span><span class="red">${u.atk} ATK</span><span class="cd">${u.period-u.turn%u.period}</span></div>
        ${d?`<div class="ult-meter" title="${d[0]}" role="progressbar" aria-label="${sourceText('charge')}" aria-valuenow="${u.charge||0}" aria-valuemax="${d[1]}"><i style="width:${100*(u.charge||0)/d[1]}%"></i><span>ULT ${u.charge||0}/${d[1]}</span></div>`:''}
        <div class="statusline">${conditionBadges(u)}</div>
        ${CANON[u.id]?`<small class="passive-label" title="${CANON[u.id][1]}">${CANON[u.id][0]}</small>`:''}
        <span class="shield-value">${u.shield?sourceText('shield')+' '+u.shield:''}</span>
      </div>
    </div>`;
  };
  const originalRefresh=refreshBattle;refreshBattle=function(){
    originalRefresh();
    if(!B||(page!=='battle'&&!B.lab))return;
    if(B.lab){$('labRound').textContent=sourceText('round')+' '+B.round;drawJournal();}

    for(const u of [...B.a,...B.b]){
      const fighterEl=document.querySelector(`[data-fighter="${u.uid}"]`);
      if(!fighterEl)continue;
      if(B.lab){
        setHealth(u,u.hp,u.shield);
        fighterEl.querySelector('.cd').textContent=u.period-u.turn%u.period;
      }
      fighterEl.querySelector('.statusline').innerHTML=conditionBadges(u);
      fighterEl.querySelector('.bar').setAttribute('aria-valuenow',Math.max(0,u.hp));
      const meter=fighterEl.querySelector('.ult-meter');
      if(meter){
        const charge=u.charge||0,max=ULT[u.id][1];
        meter.querySelector('i').style.width=100*charge/max+'%';
        meter.querySelector('span').textContent=`ULT ${charge}/${max}`;
        meter.setAttribute('aria-valuenow',charge);
      }
      const shield=fighterEl.querySelector('.shield-value');
      if(shield)shield.textContent=u.shield?sourceText('shield')+' '+u.shield:'';
      const label=fighterEl.querySelector('.passive-label');
      if(label){
        label.classList.toggle('proc',!!u.passiveCount);
        label.textContent=u.id==='mih'?`TIME ACCELERATION ${u.accel||0}/4`:CANON[u.id][0]+(u.passiveCount?' · '+u.passiveCount:'');
      }
    }
  };
  pages.push(['studio',sourceText('studio')],['codex',sourceText('archive')]);
  function showCharacterProfile(id,unit){
    sound('page',{gain:.2});
    const data=DATA[id], canon=CANON[id], stand=STANDS[id]?.[0]||data.power;
    const part=data.part||(['dio','jotaro',...STARDUST_PREVIEW].includes(id)?3:4);
    const hp=unit?stat(unit,'hp'):data.hp;
    const atk=unit?stat(unit,'atk'):data.atk;
    modal(data.name,`<article class="dio-profile">
      <button class="dio-profile-close" type="button" aria-label="${sourceText('closeProfile')}" data-action="close">×</button>
      <div class="dio-profile-hero">
        <figure>${pic(mk(id),'profile-sprite')}<figcaption>${stand}</figcaption></figure>
        <div>
          <div class="eyebrow">JoJo’s Bizarre Adventure · ${sourceText('part')} ${part}</div>
          <h3>${part===2?'Battle Tendency':part===3?'Stardust Crusaders':'Diamond is Unbreakable'}</h3>
          <p>${sourceText('bio.'+id)}</p>
          <dl class="dio-profile-stats" aria-label="${unit?sourceText('stats'):sourceText('baseStats')}"><div><dt>${sourceText('hp')}</dt><dd>${hp}</dd></div><div><dt>${sourceText('attack')}</dt><dd>${atk}</dd></div><div><dt>${sourceText('ultCharge')}</dt><dd>${canon[5]}</dd></div></dl>
        </div>
      </div>
      <div class="dio-profile-skills">
        <section><small>${sourceText('passive')}</small><h3>${canon[0]}</h3><p>${canon[1]}</p></section>
        <section><small>${countLabel('skillInterval',data.period)}</small><h3>${canon[2]}</h3><p>${canon[3]} ${sourceText('skillRule')}</p></section>
        <section><small>${countLabel('ultTiming',canon[5])}</small><h3>${id==='dio'?'ZA WARUDO':ULT[id][0]}</h3><p>${canon[6]} ${sourceText('chargeRule')}</p></section>
      </div>
    </article>`);
  }
  function profileButton(id){
    return `<button type="button" class="dio-profile-button" data-media="profile:${id}" aria-label="${sourceText('openProfile')} · ${DATA[id].name}">${sourceText('profile')}</button>`;
  }
  function addProfileLinks(view){
    for(const id of featured){
      const art=`[data-character="${id}"]`;
      for(const row of $('squad').querySelectorAll(`.unitrow:has(${art})`))row.insertAdjacentHTML('beforeend',profileButton(id));
      if(page==='dex'||page==='codex'){
        for(const card of view.querySelectorAll(`.codex-head:has(${art}), .card:not(.locked):has(${art})`))card.insertAdjacentHTML('beforeend',profileButton(id));
      }
    }
  }
  const labSelection={a:['dio'],b:['jotaro']};
  const labWeapons=['hit','skill','ult'];
  const labArenas={morioh:sourceText('morioh'),cairo:sourceText('cairo'),ruins:sourceText('ruins'),mansion:sourceText('mansion')};
  const labStates={shield:sourceText('shield')+' 25%',skip:sourceText('stopped'),silence:sourceText('skillsBlocked'),bound:sourceText('weakness'),burning:sourceText('burning'),'green-thread':sourceText('trap'),bomb:sourceText('bomb')};
  const labHistory=[];
  const labStart={};
  let labAuto=false,labMessage='',labArena='morioh',labSeed=42;
  let labReturn=null;
  const fullLab=()=>characterDemo&&(!!labReturn||location.hash==='#jojo-lab');
  function enterLab(id){
    if(busy()||!S||characterDemo){toast(sourceText('busy'));return;}
    labReturn={page,speed,scroll:window.scrollY,hero:demoId};
    $('frontReturn').textContent=sourceText('returnToGame');
    if(featured.has(id)){labSelection.a=[id];clearStarts();}
    openCharacterDemo(id||labSelection.a[0]);
    window.scrollTo(0,0);
  }
  function leaveLab(){
    if(!labReturn)return;
    const previous=labReturn;labReturn=null;
    closeCharacterDemo();$('frontReturn').textContent=sourceText('mainMenu');page=previous.page;speed=previous.speed;demoId=previous.hero;
    render();window.scrollTo(0,previous.scroll);
  }
  function clearStarts(){for(const key of Object.keys(labStart))delete labStart[key];}
  const presets={
    duel:[['dio'],['jotaro']],
    team:[PILLARS_PREVIEW,['josuke','okuyasu','koichi','kira']],
    six:[['jotaro','kakyoin','polnareff','avdol','joseph_young','stroheim'],['dio','vanilla_ice','holhorse','kira','kars_base','okuyasu']]
  };
  function preset(name){
    if(!Object.hasOwn(presets,name))return;
    const [left,right]=presets[name];
    labSelection.a=[...left];labSelection.b=[...right];clearStarts();resetLab();
  }

  // This generator belongs to one battle. UI effects and random unit IDs cannot advance it.
  function seededRandom(seed){
    // Mulberry32: adjacent seeds should not all select the same first target.
    return ()=>{
      seed=(seed+0x6d2b79f5)>>>0;
      let t=Math.imul(seed^(seed>>>15),seed|1);
      t^=t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  function labUnit(u){
    const first=u.side==='ally';
    const i=(first?B.a:B.b).findIndex(actor=>actor.uid===u.uid);
    return (first?'I':'II')+'.'+(i+1)+' '+u.name;
  }
  function recordLab(e){
    const who=e.a?labUnit(e.a):'',target=e.t?labUnit(e.t):'';
    const side=u=>u.side==='ally'?0:1;
    if(e.type==='status'&&e.t[e.status]&&['skip','silence','bound'].includes(e.status))B.control[1-side(e.t)]++;
    let line;
    switch(e.type){
      case 'attack':
        B.damage[side(e.a)]+=e.actual||0;
        line=who+(e.a.isBomb?' · '+sourceText('bomb'):e.stardustDot?' · '+sourceText('delayed'):'')+' → '+target+
          (e.dodged?' · '+sourceText('miss'):' −'+(e.actual||0)+(e.blocked?' · '+sourceText('shield')+' −'+e.blocked:'')+' · '+e.hp+' '+sourceText('hp'));
        break;
      case 'heal':B.healing[side(e.t)]+=e.amount;line=target+' +'+e.amount+' · '+e.hp+' '+sourceText('hp');break;
      case 'skill':line=who+' · '+e.a.skill;break;
      case 'ultimate':line=who+' · '+sourceText('ult')+' · '+ULT[e.a.id][0];break;
      case 'passive':line=who+' · '+e.label;break;
      case 'status':line=target+' · '+(labStates[e.status]||(e.status==='hamonTrap'?sourceText('hamonTrap'):e.status));break;
      case 'shield':line=target+' · '+sourceText('shield')+' '+e.amount;break;
      case 'revive':line=target+' · '+sourceText('revive')+' · '+e.hp+' '+sourceText('hp');break;
      default:return;
    }
    B.journal.push(B.round+' │ '+line);
    if(B.journal.length>600)B.journal.shift();
  }
  function drawJournal(){
    const logEl=$('labJournal');
    if(logEl)logEl.textContent=B.journal.slice().reverse().join('\n')||sourceText('emptyLog');
  }
  function resetLab(){
    dioMotion.reset();
    clearTimeout(timer);clearJobs();fxObjects=[];
    labAuto=false;labMessage='';
    const create=(ids,side)=>ids.map((id,i)=>{
      const setup=labStart[(side==='ally'?'a':'b')+i];
      const unit=combat(mk(id,setup?.variant||0),side);
      if(setup?.attack)unit.atk=setup.attack;
      return unit;
    });
    B={lab:true,config:{kind:"training"},control:[0,0],a:create(labSelection.a,'ally'),b:create(labSelection.b,'enemy'),round:1,
      random:seededRandom(labSeed),journal:[],damage:[0,0],healing:[0,0],observe:recordLab};
    const setup=[];
    for(const key of ['a','b']){
      const enemies=key==='a'?B.b:B.a;
      B[key].forEach((u,i)=>{
        const {hp,charge,states}=labStart[key+i]??={hp:100,charge:0,states:[]};
        u.hp=u.rewindHP=Math.ceil(u.max*hp/100);
        u.charge=Math.min(charge,ULT[u.id][1]);
        const source=id=>enemies.find(v=>v.id===id)||enemies[0];
        for(const state of states){
          if(state==='shield'){u.shield=Math.ceil(u.max/4);u.shieldUntil=2;}
          else if(state==='green-thread')u.greenThread=source('kakyoin');
          else if(state==='burning')u.burning={source:source('avdol'),left:2};
          else if(state==='bomb'){
            const {atk,name,side,uid}=source('kira');
            u.bomb={atk,name,side,uid,isBomb:true,canon:true};
          }else if(state==='skip'){u.skip=1;u.controlUntil=2;}
          else u[state]=1;
        }
        setup.push([labUnit(u),VARIANTS[u.v],u.atk+' ATK',hp+'%',u.charge+' ULT',...states.map(s=>labStates[s])].join(' · '));
      });
    }
    B.setup=setup.join(' / ');
    render();
  }
  function stopLab(message=sourceText('halted')){
    clearTimeout(timer);clearJobs();labAuto=false;labMessage=message;
    if(B?.lab){
      B.step=false;
      if(!B.done&&(B.round>150||!live(B.a).length||!live(B.b).length)){
        B.done=true;
        labMessage=!live(B.b).length&&live(B.a).length?sourceText('firstWins'):!live(B.a).length&&live(B.b).length?sourceText('secondWins'):sourceText('draw');
        labHistory.unshift({result:labMessage,seed:labSeed,round:Math.min(B.round,150),setup:B.setup,manual:B.manual,
          control:B.control.join(' / '),damage:B.damage.join(' / '),healing:B.healing.join(' / ')});
        if(labHistory.length>6)labHistory.pop();
      }
      render();
    }
  }
  function labUI(){
    const locked=labAuto||queueRunning,disabled=locked?'disabled':'';
    const arenas=typeof Journey!=='undefined'?labArenas:{morioh:labArenas.morioh};
    const lineup=(key,label)=>`<fieldset ${disabled}><legend>${label}</legend>${labSelection[key].map((id,index)=>`<label class="lab-slot">${pic(mk(id))} <select aria-label="${label} · ${index+1}" data-lab-side="${key}" data-lab-slot="${index}">${[...featured].map(hero=>`<option value="${hero}" ${id===hero?'selected':''}>${DATA[hero].name}</option>`).join('')}</select></label>`).join('')} <button data-media="lab-add:${key}" ${labSelection[key].length>=6?'disabled':''}>+ ${sourceText('slot')}</button> <button data-media="lab-remove:${key}" ${labSelection[key].length<=1?'disabled':''}>− ${sourceText('slot')}</button></fieldset>`;
    const units=[...B.a,...B.b];
    const fields=['a','b'].flatMap(key=>B[key].map((u,i)=>{
      const slot=key+i,{hp,charge,states}=labStart[slot],max=ULT[u.id][1];
      return `<div data-start="${slot}"><b>${labUnit(u)}</b>
        <label>${sourceText('hp')} % <input type="number" min="1" max="100" value="${hp}"></label>
        <label>ULT <input type="number" min="0" max="${max}" value="${charge}"> / ${max}</label>
        <label>${sourceText('atk')} <input type="number" min="0" max="100000" value="${labStart[slot].attack||0}" title="${sourceText('baseAttack')}"></label>
        <label>${sourceText('variant')} <select>${VARIANTS.map((v,j)=>`<option value="${j}" ${u.v===j?'selected':''}>${v}</option>`).join('')}</select></label>
        ${Object.entries(labStates).map(([k,v])=>`<label><input type="checkbox" value="${k}" ${states.includes(k)?'checked':''}> ${v}</label>`).join('')}</div>`;
    })).join('');
    return `<div class="stack dio-demo-view lab-view">
      <div class="row spread"><h1>${sourceText('lab')}</h1>
      <label>${sourceText('stage')} <select id="labArena" ${disabled}>${Object.entries(arenas).map(([id,name])=>`<option value="${id}" ${labArena===id?'selected':''}>${name}</option>`).join('')}</select></label></div>
      <p class="location-caption">${countLabel('labHint',featured.size)}</p>
      <div class="row lab-presets">${labReturn?`<button data-media="lab-exit">← ${sourceText('goBack')}</button>`:''}
        <button data-media="lab-preset:duel" ${disabled}>${sourceText('duel')}</button>
        <button data-media="lab-preset:team" ${disabled}>${sourceText('team')}</button>
        <button data-media="lab-preset:six" ${disabled}>${sourceText('test')}</button></div>
      <div class="lab-teams">${lineup('a',sourceText('firstTeam'))}${lineup('b',sourceText('secondTeam'))}</div>
      <details id="labSetup"><summary>${sourceText('setup')} · ${sourceText('seed')} ${labSeed}</summary>
        <fieldset ${disabled}><p>${sourceText('setupHint')}</p>
        ${fields}
        <div class="row"><label>${sourceText('seed')} <input id="labSeed" type="number" min="0" max="4294967295" value="${labSeed}"></label>
        <button data-media="lab-roll">${sourceText('randomSeed')}</button><button data-media="lab-apply" class="primary">${sourceText('apply')}</button>
        <button data-media="lab-clear">${sourceText('clear')}</button></div></fieldset></details>
      <div class="arena studio-arena ${Math.max(B.a.length,B.b.length)>4?'lab-six':''}">${scene()}<div class="arena-top"><span id="labRound">${sourceText('round')} ${B.round}</span><span>${labArenas[labArena]}</span></div>
        <div class="field"><div class="side">${B.a.map(fighter).join('')}</div><div class="vs">VS</div><div class="side">${B.b.map(fighter).join('')}</div></div></div>
      <div class="row controls"><button data-media="lab-auto" ${locked||B.done?'disabled':''}>${sourceText('autoBattle')}</button>
        <button data-media="lab-step" ${locked||B.done?'disabled':''}>${sourceText('step')}</button><button data-media="lab-stop" ${!locked?'disabled':''}>${sourceText('pause')}</button><button data-media="lab-reset">${sourceText('restart')}</button>
        <button data-media="demo-speed">${sourceText('speed')} ×${speed}</button><span role="status">${labMessage}</span></div>
      ${dioMotion.panel(units,disabled)}
      <details id="labTargets"><summary>${sourceText('targets')}</summary>
      <div class="row">${['a','b'].map(key=>`<label>${sourceText('targetIn')} ${key==='a'?'I':'II'} <select data-target-team="${key}" ${disabled}><option value="">${sourceText('autoTarget')}</option>${live(B[key]).map(u=>`<option value="${u.uid}" ${u.uid===B['target'+key]?'selected':''}>${labUnit(u)}</option>`).join('')}</select></label>`).join('')}
      <select id="labCue" aria-label="${sourceText('previewVfx')}">${Object.keys(RIFT_PACK.vfx).map(cueOption).join('')}</select>
      <button data-media="lab-vfx" ${disabled}>${sourceText('effect')}</button>
      <select id="labAudio" aria-label="${sourceText('previewAudio')}">${[...buffers.keys()].map(cueOption).join('')}</select>
      <button data-media="lab-audio" ${disabled}>${sourceText('audio')}</button></div></details>
      <details id="labResults" ${B.done?'open':''}><summary>${sourceText('results')} · ${labHistory.length} ${sourceText('recent')}</summary>
      <div class="lab-history">${labHistory.map(r=>`<details><summary>${r.result} · ${r.manual?sourceText('manual'):sourceText('autoTarget')} · ${sourceText('seed')} ${r.seed} · ${sourceText('round')} ${r.round} · ${sourceText('damage')} I / II: ${r.damage} · ${sourceText('heal')} I / II: ${r.healing} · ${sourceText('control')}: ${r.control}</summary><small>${r.setup}</small></details>`).join('')||sourceText('compareHint')}</div></details>
      <details id="labEvents"><summary>${sourceText('events')}</summary><pre id="labJournal" tabindex="0"></pre></details>
      <div class="lab-moves">${units.map(u=>`<div class="row"><b>${labUnit(u)}</b>${labWeapons.map((type,i)=>`<button data-media="lab-move:${u.uid}:${type}" ${locked||B.done||u.hp<=0?'disabled':''}>${[sourceText('impact'),sourceText('skill'),sourceText('ult')][i]}</button>`).join('')}${profileButton(u.id)}</div>`).join('')}</div></div>`;
  }
  function readLabSetup(){
    const number=input=>clamp(Math.trunc(Number(input.value)),Number(input.min),Number(input.max));
    labSeed=number($('labSeed'));
    for(const row of $('labSetup').querySelectorAll('[data-start]')){
      const [hp,charge,attack]=row.querySelectorAll('input[type=number]');
      labStart[row.dataset.start]={hp:number(hp),charge:number(charge),attack:number(attack),variant:+row.querySelector('select').value,states:[...row.querySelectorAll(':checked')].map(el=>el.value)};
    }
    resetLab();
  }
  function playLabMove(uid,type){
    if(B.done||!labWeapons.includes(type)||labAuto||queueRunning)return;
    const b=B,a=[...b.a,...b.b].find(u=>u.uid===uid&&u.hp>0);
    if(!a)return;
    const x=a.side==='ally'?b.a:b.b,y=a.side==='ally'?b.b:b.a;
    if(!live(y).length)return;
    b.manual=true;b.aiming=true;
    queue=[];
    try{
      if(type==='hit')act(a,x,y,{automatic:false});
      if(type==='skill')skill(a,x,y);
      if(type==='ult')ultimate(a,x,y);
    }finally{
      b.aiming=false;const events=queue;queue=null;
      document.querySelector('[data-media="lab-stop"]').disabled=false;
      for(const button of $('view').querySelectorAll('.lab-view fieldset, #labArena, [data-media^="lab-move:"], [data-media="lab-auto"], [data-media^="lab-add:"], [data-media^="lab-remove:"], [data-lab-slot]'))button.disabled=true;
      runQueue(events,b,()=>{if(B===b){if(!live(b.a).length||!live(b.b).length)stopLab();else render();}});
    }
  }
  function studioFighters(){
    const duel=characterDemo&&demoId==='jotaro';
    const a=combat(mk(demoId),'ally');
    const quartet=characterDemo&&STARDUST_PREVIEW.includes(demoId);
    const b=combat(mk(quartet?'okuyasu':demoId==='jotaro'?'dio':'jotaro'),'enemy',duel?1:4);
    const ally=combat(mk('okuyasu'),'ally');
    a.uid='previewa';b.uid='previewb';ally.uid='previewc';
    a.hp=duel?a.max:Math.floor(a.max*.6);
    a.charge=3;
    ally.hp=Math.floor(ally.max*.3);
    const extra=quartet?combat(mk('josuke'),'enemy',4):null;
    if(extra)extra.uid='previewd';
    return {a,b,ally,extra};
  }
  function studioUI(){
    if(fullLab())return labUI();
    if(busy())return `<div class="panel"><h1>${sourceText('studio')}</h1><p>${sourceText('pending')}</p>${btn(sourceText('back'),'page:battle')}</div>`;
    const {a,b,ally,extra}=studioFighters();
    const dio=demoId==='dio';
    if(characterDemo)return `<div class="stack dio-demo-view">
      <div><h1>${dio?'DIO · The World':DATA[demoId].name+' · '+(STANDS[demoId]?.[0]||DATA[demoId].power)}</h1><p class="location-caption">${sourceText('demoNote')}</p></div>
      <div class="arena studio-arena">${scene()}<div class="arena-top"><span>${sourceText('morioh')}</span><span>${sourceText('studio')}</span></div>
        <div class="field"><div class="side">${fighter(a)}${demoId==='josuke'?fighter(ally):''}</div><div class="vs">VS</div><div class="side">${fighter(b)}${extra?fighter(extra):''}</div></div>
      </div>
      <div class="row controls">
        <select id="trainingHero" aria-label="${sourceText('demoHero')}">${[...featured].filter(id=>activeFighter(id)||(location.hash==='#stardust-training'&&STARDUST_PREVIEW.includes(id))).map(id=>`<option value="${id}" ${id===demoId?'selected':''}>${DATA[id].name}</option>`).join('')}</select>
        <button data-media="demo:hit">${sourceText('basic')}</button>
        <button data-media="demo:skill">${dio?'Muda Muda':CANON[demoId][2]}</button>
        <button data-media="demo:ult" class="primary">${dio?'ZA WARUDO':ULT[demoId][0]}</button>
        ${profileButton(demoId)}
        ${dio?(buffers.has('dio-laugh')?`<button data-media="demo:laugh">${sourceText('laugh')}</button>`:''):
          `${demoId==='jotaro'?`<button data-media="demo:resist">${sourceText('resistTime')}</button>`:''}<button data-media="demo-speed">${sourceText('speed')} ×${speed}</button>`}
      </div>
    </div>`;

  }
  let previewSerial=0;
  function openCharacterDemo(id){
    characterDemo=true;demoId=id;speed=1;page='studio';
    document.body.classList.add('dio-demo-session');
    if(fullLab())resetLab();else render();
  }
  function closeCharacterDemo(){
    previewSerial++;clearJobs();
    if(B?.lab){clearTimeout(timer);B=null;labAuto=false;document.body.dataset.labArena='';window.refreshArena?.();$('view').onchange=null;}
    characterDemo=false;document.body.classList.remove('dio-demo-session');
  }
  function preview(type){
    if(page!=='studio'||busy())return;const serial=++previewSerial;
    clearJobs();fxObjects=[];
    if(type==='laugh'){playDioVoice('dio-laugh');return;}
    const {a,b,ally,extra}=studioFighters(), startHp=a.hp, allyStartHp=ally.hp;
    a.turn=4;b.guardAt=99;b.rewindUsed=true;
    const before=B;B={a:characterDemo&&demoId!=='josuke'?[a]:[a,ally],b:extra?[b,extra]:[b],round:1};queue=[];let events;
    try{
      if(type==='resist')ultimate(b,B.b,B.a);
      else if(type==='ult')ultimate(a,B.a,B.b);
      else if(type==='skill'){
        skill(a,B.a,B.b);
        if(characterDemo&&(a.id==='kira'||a.id==='koichi'))act(b,B.b,B.a);
      }
      else if(type==='hit'){if(extra)act(a,B.a,B.b);else hit(a,b);}
      else if(type==='shield')shield(a,a.max*.3);
      else heal(a,a.max*.3);
      if(extra)B.b.forEach(target=>{if(target.hp>0)resolveStardust(target);});
    }finally{events=queue;queue=null;B=before;}
    setHealth(a,startHp);setHealth(b,b.max);if(extra)setHealth(extra,extra.max);setHealth(ally,allyStartHp);
    let i=0;const step=()=>{
      if(serial!==previewSerial||page!=='studio')return;
      if(window.RiftFront?.playing===false){endTimeStop(false);return;}
      if(i>=events.length){endTimeStop(true);return;}
      const d=play(events[i++]);wait(step,Math.max(35,d));
    };step();
  }
  function attachControls(){
    if($('demoHero'))$('demoHero').onchange=e=>{previewSerial++;demoId=e.target.value;demoNext=performance.now()+500;render();};
    if($('sceneChoice'))$('sceneChoice').onchange=e=>{S.settings.arena=e.target.value;save();render();};
  }
  function resultUI(){
    if(report?.draw)return `<section class="battle-receipt"><h2>${sourceText('drawTitle')}</h2>${sourceText('drawBody')}</section>`;
    if(!report)return'';return `<section class="battle-receipt ${report.win?'won':'lost'}"><div class="receipt-top"><div><small>${report.name}</small><h2>${report.win?sourceText('win'):sourceText('loss')}</h2></div><b class="gold">${countLabel('shards',report.money)}</b><span>${report.turns} R</span></div>${report.drops.length?`<div class="row reward-drops">${report.drops.map(u=>`<div class="reward-unit" data-tier="${u.v}">${pic(u)}<div><b>${DATA[u.id].name}</b><small class="variant-best">${VARIANTS[u.v]} · ⚔ ${stat(u,'atk')} · HP ${stat(u,'hp')}</small>${u.fresh?`<em>${sourceText('newUnit')}</em>`:''}</div></div>`).join('')}</div>`:`<small>${report.win?sourceText('noLoot'):sourceText('restored')}</small>`}</section>`;
  }
  const baseRender=render;
  render=function(){
    const view=$('view');
    if(characterDemo){
      const targetsOpen=$('labTargets')?.open;
      const openLabLog=fullLab()&&$('labEvents')?.open;
      if(fullLab())document.body.dataset.labArena=labArena;
      view.innerHTML=studioUI();
      if(fullLab()){
        $('labEvents').open=!!openLabLog;$('labTargets').open=!!targetsOpen;
        refreshBattle();window.refreshArena?.();
      }
      view.dataset.page='studio';
      view.onchange=fullLab()?event=>{
        if(labAuto||queueRunning)return;
        if(event.target.dataset.targetTeam){B['target'+event.target.dataset.targetTeam]=event.target.value;return;}
        if(event.target.id==='labArena'){
          labArena=event.target.value;render();return;
        }
        const {labSide,labSlot}=event.target.dataset;
        if(!labSelection[labSide]||!featured.has(event.target.value))return;
        labSelection[labSide][Number(labSlot)]=event.target.value;
        delete labStart[labSide+labSlot];resetLab();
      }:null;
      const selector=view.querySelector('#trainingHero');
      if(selector)selector.onchange=()=>{previewSerial++;clearJobs();demoId=selector.value;render();};
      getSurface();
      return;
    }
    const previousPage=view.dataset.page;
    const nextPage=S?page:'starter';
    const focused=document.activeElement?.closest('#nav button[data-action], #worlds button[data-action]')?.dataset.action;
    window.RiftScreens?.applyAppearance();
    baseRender();
    view.dataset.page=nextPage;
    for(const button of document.querySelectorAll('#nav button.active, #worlds button.active')){
      button.setAttribute('aria-current',button.closest('#nav')?'page':'true');
    }
    if(focused)document.querySelector(`#gameShell button[data-action="${CSS.escape(focused)}"]`)?.focus({preventScroll:true});
    if(previousPage&&previousPage!==nextPage&&!options().quiet&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      view.getAnimations().forEach(animation=>animation.cancel());
      view.animate([{opacity:.55},{opacity:1}],{duration:160,easing:'ease-out'});
    }
    if(!S){$('view').classList.add('starter-view');const title=$('view').querySelector('.eyebrow');if(title)title.textContent='PIXEL RIFT / GOLDEN REQUIEM';return;}
    $('view').classList.remove('starter-view');
    const hdr=document.querySelector('.brand small');if(hdr)hdr.textContent='GOLDEN REQUIEM / CLASSIC AUTO BATTLER';
    if(page==='studio')view.innerHTML=studioUI();
    if(page==='codex')view.innerHTML=RiftScreens.archive();
    if(page==='dex'){
      const heading=view.querySelector('h1');
      view.insertAdjacentHTML('afterbegin',`<div class="codex-hero" style="background-image:linear-gradient(90deg,#10212bea,#10212b25),url('${GOLDEN_MEDIA.images.venice}')"></div>`);
      view.firstElementChild.append(heading);
    }

    if(page==='battle'){
      const top=$('view').querySelector('.row.spread');if(top){const h=top.querySelector('h1');if(h)h.insertAdjacentHTML('afterend',`<p class="location-caption">${sourceText('single')}</p>`);}
      const controls=$('view').querySelector('.controls');if(controls)controls.insertAdjacentHTML('beforeend',`<button data-media="audio" class="audio-toggle">${sourceText('audio')}: ${options().sound?sourceText('on'):sourceText('off')}</button>${world===0?`<label class="scene-control">${sourceText('stage')}<select id="sceneChoice"><option value="auto">${sourceText('auto')}</option><option value="morioh">${sourceText('city')}</option>${Object.entries(Journey.art).map(([key,title])=>`<option value="${key}">${title}</option>`).join('')}<option value="park">${sourceText('park')} (pixel)</option><option value="bridge">${sourceText('bridge')}</option><option value="parkAnime">${sourceText('park')}</option><option value="naples">${sourceText('naples')}</option><option value="rome">${sourceText('rome')}</option><option value="coast">${sourceText('coast')}</option><option value="oceanLoop">${sourceText('ocean')}</option></select></label>`:''}`);
      if($('sceneChoice'))$('sceneChoice').value=options().arena||'auto';
      const ar=$('view').querySelector('.arena');if(ar){ar.insertAdjacentHTML('afterbegin',`<div class="team-captions"><span>${sourceText('yourTeam')}</span><span>${sourceText('enemy')}</span></div>`);}
      paintTimeStop(ar);
      if(report){const r=$('view').querySelector('.result');if(r)r.outerHTML=resultUI();else controls?.insertAdjacentHTML('afterend',resultUI());}
      document.querySelectorAll('.group').forEach((el,i)=>{const bar=document.createElement('div');bar.className='encounter-strip';for(const id of WORLDS[world].groups[i][1])bar.insertAdjacentHTML('beforeend',pic(mk(id)));el.prepend(bar);const label=el.querySelector('b');if(label)label.insertAdjacentHTML('beforebegin',`<small class="encounter-index">${String(i+1).padStart(2,'0')}</small>`);});
    }
    if(page==='battle')Journey.decorate(view);
    if(page==='battle'||page==='studio'){
      const key=currentScene();
      window.RiftFront?.setRegion?.(key==='ruins'?'tendency':['cairo','mansion'].includes(key)?'stardust':'morioh');
    }
    addProfileLinks(view);
    attachControls();getSurface();ambient();syncMusic();
  };
  const baseAction=action;
  action=function(a,confirmed=false){
    if(a==='page:studio'){enterLab();return;}
    if(a.startsWith('lab:')){enterLab(a.slice(4));return;}
    if(a==='close'&&$('modal').querySelector('.dio-profile')){
      $('modal').close();
      return;
    }
    if(a.startsWith('detail:')&&S){
      const unit=owned(a.slice('detail:'.length));
      if(featured.has(unit?.id)){showCharacterProfile(unit.id,unit);return;}
    }
    if(a==='speed'&&B){
      speed=speed%4+1;
      cancelFastVoices();
      const control=$('view').querySelector('[data-action="speed"]');
      if(control)control.textContent=sourceText('speed')+' ×'+speed;
      return;
    }
    const beforeFusion=S?.fusions||0,wasSound=options().sound;
    if(a==='reset'){
      if(busy()||(!confirmed&&!confirm(message('reset'))))return;
      clearJobs();hush();report=null;demoAuto=false;music.currentTime=0;
    }
    if(a.startsWith('page:')||a.startsWith('world:')||a.startsWith('group:')){endTimeStop(false);stopStandVoice();fxObjects=[];surfaceArena=null;if(!a.endsWith('studio'))demoAuto=false;}
    const starterPreferences=!S&&a.startsWith('starter:')?window.RiftFront?.preferences():null;
    baseAction(a,a==='reset');
    if(a==='setting:sound'&&wasSound&&!options().sound)hush();
    if(a.startsWith('starter:')&&S&&starterPreferences){Object.assign(S.settings,starterPreferences);save();render();}
    if(S&&S.fusions>beforeFusion){elementFX('fusion',document.querySelector('.inventory-tools>.stack:nth-child(2)'),1.8);sound('fusion',{gain:.5});toast(message('fusionResult',S.fusions-beforeFusion));}
    if(a==='setting:sound')unlock().then(ambient);if(a.startsWith('claim:'))sound('quest',{gain:.25});if(a.startsWith('group:'))sound('select',{gain:.25});syncMusic();
  };
  function cancelFastVoices(){
    if(speed>=3&&options().adaptiveAudio!==false){stopDioVoice();stopStandVoice();}
  }
  document.addEventListener('pointerdown',()=>{unlock();},{capture:true});
  document.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.media==='lab-exit'){leaveLab();return;}
    if(!b.dataset.media){
      const action=b.dataset.action||'';
      if(action.startsWith('page:')||action.startsWith('world:'))sound('select',{gain:.19});
      else if((action||b.dataset.compare)&&!/^(detail|group|claim):/.test(action))sound('click',{gain:.12});
      return;
    }
    const a=b.dataset.media;
    if(a.startsWith('profile:')&&featured.has(a.slice(8))){showCharacterProfile(a.slice(8));return;}
    await unlock();
    if(!b.isConnected)return;
    if(a==='audio'){S.settings.sound=!S.settings.sound;if(!S.settings.sound)hush();save();render();syncMusic();}
    if(fullLab()&&B?.lab){
      const [cmd,arg,type]=a.split(':');
      if(!labAuto&&!queueRunning){
        if(cmd==='lab-preset')preset(arg);
        if(cmd==='lab-step'&&!B.done){B.step=true;labAuto=true;labMessage=sourceText('oneTurn');render();tick();}
        if(cmd==='lab-dio'){
          const u=[...B.a,...B.b].find(u=>u.uid===$('dioActor').value);
          fxObjects=fxObjects.filter(e=>!e.dioFx);
          dioMotion.preview(u,$('dioClip').value);
        }
        if(cmd==='lab-vfx')unitFX($('labCue').value,B.a[0],1.6);
        if(cmd==='lab-audio')sound($('labAudio').value,{gain:.4});
      }
      if(cmd==='lab-move')playLabMove(arg,type);
      if(cmd==='lab-reset')resetLab();
      if(cmd==='lab-stop')stopLab();
      if(!labAuto&&!queueRunning){
        if(cmd==='lab-roll')$('labSeed').value=crypto.getRandomValues(new Uint32Array(1))[0];
        if(cmd==='lab-apply')readLabSetup();
        if(cmd==='lab-clear'){for(const k of Object.keys(labStart))delete labStart[k];labSeed=42;resetLab();}
      }
      if(cmd==='lab-auto'&&!B.done&&!labAuto&&!queueRunning){labAuto=true;labMessage=sourceText('autoBattle');render();tick();}
      if(!labAuto&&!queueRunning&&labSelection[arg]){
        if(cmd==='lab-add'&&labSelection[arg].length<6){labSelection[arg].push(labSelection[arg][0]);resetLab();}
        if(cmd==='lab-remove'&&labSelection[arg].length>1){labSelection[arg].pop();delete labStart[arg+labSelection[arg].length];resetLab();}
      }
    }
    if(a.startsWith('lab:'))enterLab(a.slice(4));
    if(a==='testsound'){if(!S.settings.sound){S.settings.sound=true;save();render();}sound('shield',{gain:.55});}
    if(a.startsWith('demo:'))preview(a.split(':')[1]);
    if(a==='demo-speed'&&characterDemo){
      speed=speed%4+1;
      cancelFastVoices();
      b.textContent=sourceText('speed')+' ×'+speed;
    }
    if(a==='autodemo'){demoAuto=!demoAuto;demoNext=performance.now();render();}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden){hush();ctxAudio?.suspend().catch(()=>{});}else if(unlocked){ctxAudio?.resume().then(ambient).catch(()=>{});}});
  document.body.style.setProperty('--golden-bg',`url('${GOLDEN_MEDIA.images.naples}')`);
  window.RiftMedia={leaveLab,seededRandom,music,stats,failed,ready:preload().then(result=>{
    // The menu releases input only after the actual sprites have reached the first frame.
    if(S)prepare();
    render();
    return result;
  }),preview,sound,unlock,images,buffers,applyPreferences,setSessionActive,openCharacterDemo,closeCharacterDemo,get loadProgress(){return {...loadProgress};},get activeEffects(){return fxObjects.length;},get activeVoices(){return voices.size;},get queueRunning(){return queueRunning;}};
  requestAnimationFrame(frame);
})();
