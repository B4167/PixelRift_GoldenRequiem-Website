'use strict';
const $=id=>document.getElementById(id), pick=a=>a[Math.floor(Math.random()*a.length)], uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,10), KEY='pixel-rift-classic-v2', clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mk=(id,v=0)=>({uid:uid(),id,v,atk:null,hp:null,lock:false,fav:false,wins:0});
function initial(id){let u=mk(id);return {version:2,units:[u],team:[u.uid],dex:{[id]:[0]},money:0,opened:0,asc:0,wins:0,loss:0,caught:0,bosses:0,fusions:0,evolutions:0,adventures:0,challenge:0,pity:{},claims:{},settings:{copy:true,quiet:false,sound:false},time:0}}
function valid(s){let int=(n,max=1e12)=>Number.isInteger(n)&&n>=0&&n<=max;return s&&s.version===2&&['money','wins','loss','caught','bosses','fusions','evolutions','adventures','challenge','time'].every(k=>int(s[k]))&&int(s.asc,2)&&int(s.opened,WORLDS.length-1)&&Array.isArray(s.units)&&s.units.length>0&&s.units.every(u=>u&&DATA[u.id]&&typeof u.uid==='string'&&/^[a-z0-9]+$/.test(u.uid)&&int(u.v,7)&&[u.atk,u.hp].every(n=>n===null||int(n,1e9)&&n>0)&&int(u.wins)&&typeof u.lock==='boolean'&&typeof u.fav==='boolean')&&new Set(s.units.map(u=>u.uid)).size===s.units.length&&Array.isArray(s.team)&&s.team.length>=1&&s.team.length<=4+s.asc&&new Set(s.team).size===s.team.length&&s.team.every(x=>s.units.some(u=>u.uid===x))&&s.dex&&Object.entries(s.dex).every(([k,v])=>DATA[k]&&Array.isArray(v)&&v.every(n=>int(n,7)))&&s.pity&&Object.entries(s.pity).every(([k,v])=>DATA[k]&&int(v,12))&&s.claims&&typeof s.claims==='object'&&s.settings&&['copy','quiet','sound'].every(k=>typeof s.settings[k]==='boolean')}
function parseSave(raw){try{const candidate=JSON.parse(raw);return valid(candidate)?candidate:null;}catch{return null;}}
function loadProgress(){for(const key of [KEY,KEY+'-backup']){try{const candidate=parseSave(localStorage.getItem(key));if(candidate)return candidate;}catch{}}return null;}
let S=loadProgress();
let world=0,group=0,page='battle',speed=1,auto=false,B=null,timer=null,next=null,run=null,last='',search='',filter='all',sort='atk',invPage=0,prepared=null,event=null,activeSeconds=0,toastTimer, audio;
function save(){if(!S||window.RiftFront?.demo)return;try{let old=localStorage.getItem(KEY);if(parseSave(old))localStorage.setItem(KEY+'-backup',old);localStorage.setItem(KEY,JSON.stringify(S))}catch{toast('Сохранение недоступно — экспортируй JSON.')}}
function toast(t){$('toast').textContent=t;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',3600)}
function log(t){let d=document.createElement('div');d.textContent=t;$('log').prepend(d);while($('log').children.length>65)$('log').lastChild.remove()}
function tone(type){if(!S?.settings.sound)return;try{audio??=new AudioContext();audio.resume();let o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.value={hit:160,heal:560,skill:380,win:740}[type]||220;g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.12);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.13)}catch{}}
const owned=id=>S.units.find(u=>u.uid===id), mainIds=w=>Object.values(DATA).filter(c=>c.w===w&&c.main&&activeFighter(c.id)).map(c=>c.id), count=w=>mainIds(w).filter(id=>S.dex[id]).length, unique=()=>Object.keys(S.dex).filter(activeFighter).length, busy=()=>!!B||!!run||!!next;
function dex(u){S.dex[u.id]??=[];if(!S.dex[u.id].includes(u.v))S.dex[u.id].push(u.v);advanceWorlds();}
function advanceWorlds(){while(S.opened<WORLDS.length-1&&count(S.opened)===mainIds(S.opened).length){S.opened++;toast('Открыт мир: '+WORLDS[S.opened].name)}}
function stat(u,k,original=false){let c=DATA[u.id];return !original&&S?.settings.copy&&u[k]!=null?u[k]:Math.max(1,Math.floor(c[k]*MULT[u.v]))}
// Inventory automation: the save schema and existing protection rules are unchanged.
let teamOrder='balanced', includeTitan=false;
const fusionOpen=()=>S.opened>=2||S.challenge>=100||S.bosses>=100||S.wins>=20;
const fusionEligible=u=>activeFighter(u.id)&&!u.lock&&!u.fav&&!S.team.includes(u.uid)&&u.atk===null&&u.hp===null;
function bestTeam(order=teamOrder){
 const score=u=>order==='atk'?stat(u,'atk'):order==='hp'?stat(u,'hp'):stat(u,'atk')*stat(u,'hp');
 return S.units.filter(u=>activeFighter(u.id)).sort((a,b)=>score(b)-score(a)||stat(b,'atk')-stat(a,'atk')||stat(b,'hp')-stat(a,'hp')||a.uid.localeCompare(b.uid)).slice(0,4+S.asc).map(u=>u.uid);
}
function planFusion(allowTitan=false){
 const buckets=new Map(), reserved=new Set(S.units.map(u=>u.uid)), consumed=new Set(), created=[];
 for(const u of S.units){if(!fusionEligible(u))continue; if(!buckets.has(u.id))buckets.set(u.id,Array.from({length:8},()=>[])); buckets.get(u.id)[u.v].push(u);}
 let titanCount=0;
 for(const [id,tiers] of buckets){for(let v=0;v<7;v++){
   if(v===3&&!allowTitan)continue;
   const eligible=tiers[v];
   // Prefer sacrificing copies with fewer recorded victories.
   eligible.sort((a,b)=>a.wins-b.wins);
   for(let i=0;i+3<eligible.length;i+=4){
     for(const u of eligible.slice(i,i+4))consumed.add(u.uid);
     let n=mk(id,v+1);while(reserved.has(n.uid))n.uid=uid();reserved.add(n.uid);
     created.push(n);tiers[v+1].push(n);if(v===3)titanCount++;
   }
 }}
 return {consumed,created,titanCount,final:created.filter(u=>!consumed.has(u.uid))};
}
function autoFuse(){
 if(busy()||!fusionOpen())return;
 const p=planFusion(includeTitan);
 if(!p.created.length){toast('Нет четырёх одинаковых свободных бойцов для слияния.');return;}
 const results=new Map();for(const u of p.final){const k=DATA[u.id].name+' · '+VARIANTS[u.v];results.set(k,(results.get(k)||0)+1);}
 const summary=[...results].map(([k,n])=>n+' × '+k).join('\n');
 if(!confirm('Автослияние: '+p.created.length+' операций.\nИнвентарь: '+S.units.length+' → '+(S.units.length-3*p.created.length)+'\nИтоговые бойцы:\n'+summary+(p.titanCount?'\nВНИМАНИЕ: '+p.titanCount+' переходов Титан → Искра снижают базовые статы.':'')+'\nПродолжить?'))return;
 S.units=S.units.filter(u=>!p.consumed.has(u.uid)).concat(p.final);
 for(const u of p.created)dex(u);S.fusions+=p.created.length;
 commit();toast('Автослияние: '+p.created.length+' операций, '+p.final.length+' итоговых бойцов.');
}
function add(id,v=0){if(!activeFighter(id))return null;let u=mk(id,v);S.units.push(u);S.caught++;dex(u);return u}
const variant=()=>{let r=Math.random()*100;return Math.max(0,CHANCES.findIndex(x=>(r-=x)<0))};
function prepare(){advanceWorlds();let g=WORLDS[world].groups[group];prepared=g[1].map(id=>mk(id,S.wins<3?0:variant()));return prepared}
function combat(u,side,scale=1){let c=DATA[u.id],max=Math.max(1,Math.floor(stat(u,'hp')*scale));return {...c,...u,side,max,hp:max,atk:Math.max(1,Math.floor(stat(u,'atk')*scale)),turn:0,shield:0,shieldUntil:0,skip:0,silence:0,immune:0,bomb:null,first:true,revive:u.id==='buu'?1:0,synergy:false}}
const live=a=>a.filter(u=>u.hp>0), weak=a=>live(a).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
function teamReady(){return S.team.length>0&&S.team.every(uid=>activeFighter(owned(uid)?.id));}
function team(){return S.team.map(owned).filter(u=>activeFighter(u?.id)).map(u=>combat(u,'ally'));}
function rosterRecovery(){
 if(teamReady())return '';
 if(S.units.some(u=>activeFighter(u.id)))return `<div class="card"><p>В отряде есть архивные бойцы. Собери активный отряд перед боем.</p>${btn('Подобрать активный отряд','bestteam',busy())}</div>`;
 return `<div class="card"><p>В коллекции остались только архивные бойцы. Выбери активного бойца, чтобы продолжить.</p><div class="row">${START.map(id=>btn(DATA[id].name,'recruit:'+id,busy())).join('')}</div></div>`;
}
function art(c,canvas){let ctx=canvas.getContext('2d');ctx.clearRect(0,0,40,50);let r=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)},skin=c.id==='piccolo'?'#86b86a':'#e9b18a',dark='#252238',co=c.color,ha=c.hair;let long=['yukako','reimi','hinata','kars','jiraiya','diavolo'].includes(c.id);r(7,46,26,2,'#26223955');if(long){r(9,5,21,26,dark);r(10,6,19,24,ha)}r(12,5,17,15,dark);r(13,7,15,12,skin);r(12,3,18,6,dark);r(13,4,16,5,ha);r(10,6,5,8,ha);r(16,12,3,2,'#333044');r(24,12,3,2,'#333044');r(20,16,5,1,'#a85e60');if(['goku','vegeta','naruto','gohan','koichi'].includes(c.id)){for(let i=0;i<4;i++)r(12+i*4,1+i%2*2,4,5,ha)}if(c.id==='jotaro'){r(10,3,21,5,'#262a40');r(22,8,11,2,'#262a40');r(24,4,3,3,'#e1c66c')}if(c.id==='josuke'){r(8,3,21,6,dark);r(9,2,16,3,ha)}if(c.id==='giorno'||c.id==='ger'){for(let i=0;i<3;i++){r(12+i*6,4,5,5,'#b38939');r(13+i*6,5,3,3,ha)}}if(['naruto','sasuke','sakura','kakashi','itachi','hinata'].includes(c.id)){r(12,8,17,3,'#344059');r(18,8,7,3,'#b5bdcc')}if(c.id==='kakashi')r(13,15,15,5,'#33394a');r(10,20,20,19,dark);r(12,21,16,16,co);r(14,21,3,14,'#ffffff25');r(23,21,3,14,'#00000025');r(6,21,6,15,dark);r(7,22,4,11,co);r(29,21,6,15,dark);r(30,22,4,11,co);r(7,33,4,4,skin);r(30,33,4,4,skin);r(12,35,16,3,'#e0c371');r(12,38,7,8,dark);r(21,38,7,8,dark);r(10,45,9,3,co);r(21,45,9,3,co);if(c.id==='dio'||c.id==='heaven'){r(14,10,3,2,'#467d58');r(24,10,3,2,'#467d58');r(18,22,5,4,'#436d54')}if(c.id==='itachi'){r(14,25,5,3,'#ce535d');r(23,30,4,3,'#ce535d')}if(c.id==='kira')r(19,21,3,13,'#6b527d');if(c.id==='rohan')r(12,6,16,3,'#c4de9c');if(c.id==='gaara')r(29,25,7,13,'#ae805e');if(c.id==='trunks')r(29,16,2,26,'#d4d8e6');if(c.id==='frieza'||c.id==='cell'||c.id==='buu'){r(15,4,12,4,ha);r(13,24,14,9,ha)}if(c.id==='joseph')r(10,4,20,5,'#8e7758');}
function pic(u,cls='mini'){return `<canvas class="${cls} ${u.v>=4?'shiny':''}" style="scale:${cls==='sprite'?1+(u.v%4)*.12:1}" width="40" height="50" data-art="${u.id}" aria-label="${DATA[u.id].name}"></canvas>`}
function paint(root=document){root.querySelectorAll('canvas[data-art]').forEach(x=>art(DATA[x.dataset.art],x))}
function scene(){if(world===1)return '<svg class="scenery" viewBox="0 0 700 350" preserveAspectRatio="none"><path fill="#a49b88" d="M0 130L120 30 220 65 330 20 430 55 560 15 700 100V190H0Z"/><g fill="#d5bba4">'+[100,200,300,400,500].map((x,i)=>`<rect x="${x}" y="${65+i%2*15}" width="48" height="48" rx="8"/><path d="M${x+8} 85h30m-15 0v15" stroke="#9b8578" stroke-width="3"/>`).join('')+'</g><g fill="#d07854"><path d="M0 155h190l-25-30H25ZM510 155h190l-25-30H535Z"/></g><g fill="#416b4a"><circle cx="30" cy="150" r="40"/><circle cx="660" cy="145" r="45"/></g><path fill="#e6c997" d="M310 175H390L600 350H100Z"/></svg>';if(world===2)return '<svg class="scenery" viewBox="0 0 700 350" preserveAspectRatio="none"><circle cx="100" cy="70" r="42" fill="#d5f3ad"/><circle cx="580" cy="40" r="25" fill="#f2e8a5"/><path d="M0 170Q100 120 200 170T400 165T700 150V230H0Z" fill="#549e8f"/><g fill="#c6d8bc" stroke="#6b928a" stroke-width="3"><path d="M60 175a65 55 0 0 1 130 0Z"/><path d="M510 175a65 55 0 0 1 130 0Z"/></g><g fill="#346d6e"><rect x="110" y="150" width="25" height="25"/><rect x="560" y="150" width="25" height="25"/></g></svg>';return '<svg class="scenery" viewBox="0 0 700 350" preserveAspectRatio="none"><g fill="#e6d3ae" stroke="#a58b99" stroke-width="2">'+[15,150,470,580].map((x,i)=>`<rect x="${x}" y="${70+i%2*30}" width="110" height="120"/><path fill="${i%2?'#7d658b':'#9e6479'}" d="M${x-8} ${70+i%2*30}l63 -30 63 30Z"/>${[0,1,2].map(j=>`<rect fill="#83a9bf" x="${x+15+j*28}" y="${100+i%2*30}" width="18" height="25"/>`).join('')}`).join('')+'</g><g fill="#ad80b8"><circle cx="120" cy="155" r="32"/><circle cx="570" cy="150" r="37"/><circle cx="350" cy="135" r="30"/></g><g stroke="#765d70" stroke-width="8"><path d="M120 155v40M570 150v45M350 135v55"/></g><path fill="#bca6ae" d="M300 190h100l200 160H100Z"/><path stroke="#ecd8c5" stroke-width="3" stroke-dasharray="15 12" d="M350 195v150"/></svg>'}
function fighter(u){return `<div class="fighter ${u.side==='enemy'?'enemy':''} ${u.hp<=0?'dead':''}" data-fighter="${u.uid}">${pic(u,'sprite')}<div class="tag"><b>${u.name}</b>${u.v?` <span class="gold">${VARIANTS[u.v]}</span>`:''}<div class="bar"><i style="width:${100*Math.max(0,u.hp)/u.max}%"></i></div><span class="hp">${Math.max(0,u.hp)}/${u.max}</span> · <span class="red">${u.atk}⚔</span> <span class="cd" style="color:#d5b4ff">${u.period-u.turn%u.period}</span><div class="statusline">${u.shield?'Щит '+u.shield:''}${u.skip?' · Стоп':''}${u.bomb?' · Бомба':''}${u.revive?' · ↻'+u.revive:''}</div></div></div>`}
function refreshBattle(){if(!B||page!=='battle')return;for(let u of [...B.a,...B.b]){let el=document.querySelector(`[data-fighter="${u.uid}"]`);if(!el)continue;el.classList.toggle('dead',u.hp<=0);el.querySelector('.bar i').style.width=100*Math.max(0,u.hp)/u.max+'%';el.querySelector('.hp').textContent=Math.max(0,u.hp)+'/'+u.max;el.querySelector('.cd').textContent=u.period-u.turn%u.period;}if($('round'))$('round').textContent=`Раунд ${B.round} · ${B.side===0?'Твой ход':'Противник'}`}
function flash(u,kind,n){let e=document.querySelector(`[data-fighter="${u.uid}"]`);if(!e)return;e.classList.remove(kind);void e.offsetWidth;e.classList.add(kind);if(n){let f=document.createElement('b');f.className='float';f.textContent=n;e.append(f);setTimeout(()=>f.remove(),600)}setTimeout(()=>e.classList.remove(kind),350)}
function heal(u,n){if(!u||u.hp<=0)return;let x=Math.min(u.max-u.hp,Math.max(1,Math.floor(n)));u.hp+=x;if(x){flash(u,'special','+'+x);tone('heal');log(u.name+' лечится на '+x)}}
function shield(u,n){if(!u||u.hp<=0)return;u.shield=Math.max(u.shield,Math.max(1,Math.floor(n)));u.shieldUntil=B.round+1}
function status(u,k){if(!u||u.hp<=0)return;if(u.immune){u.immune--;log(u.name+' отменяет эффект');return}if(k==='skip'&&u.id==='jotaro'&&!u.synergy){u.synergy=true;log('Джотаро сопротивляется остановке времени');return}u[k]=1}
function hit(a,t,m=1,pierce=false){if(!t||t.hp<=0)return;let n=Math.max(1,Math.floor(a.atk*m));if(t.id==='mik'&&t.first){t.first=false;n=Math.max(1,Math.floor(n*.3))}if(!pierce&&t.shield){let d=Math.min(n,t.shield);t.shield-=d;n-=d}t.hp=Math.max(0,t.hp-n);flash(a,'attack');flash(t,'hit','−'+n);tone('hit');log(`${a.name} → ${t.name}: ${n}`);if(t.hp===0&&t.revive){t.revive--;t.hp=Math.max(1,Math.floor(t.max*.35));log(t.name+' возрождается!')}else if(t.hp===0&&t.id==='reimi'){let side=t.side==='ally'?B.a:B.b;live(side).forEach(x=>shield(x,x.max*.1))}}
function skill(a,x,y){let t=pick(live(y));if(!t)return;log('✦ '+a.name+' · '+a.skill);flash(a,'special');tone('skill');switch(a.type){case'heal':{let h=weak(x.filter(u=>u!==a));if(h)heal(h,h.max*(a.id==='josuke'&&h.id==='okuyasu'&&!a.synergy?(a.synergy=true,.45):.3));else hit(a,t,.5);break}case'pierce':hit(a,t,1.3,true);break;case'stun':status(t,'skip');break;case'ora':case'world':for(let i=0;i<3;i++)hit(a,a.type==='world'?pick(live(y)):t,a.type==='world'?.4:.45);status(t,'skip');break;case'silence':status(t,'silence');break;case'bomb':if(t.immune)t.immune--;else t.bomb={atk:a.atk,name:a.name,side:a.side,uid:a.uid};break;case'shield':{let h=weak(x);shield(h,h.max*.25);break}case'bind':live(y).slice(0,2).forEach(u=>hit(a,u,.6));status(t,'skip');break;case'harvest':for(let i=0;i<2;i++)hit(a,pick(live(y)),.2);break;case'adapt':shield(a,a.max*.15);break;case'teamheal':live(x).forEach(u=>heal(u,u.max*.1));break;case'life':{let h=weak(x);heal(h,h.max*.15);hit(a,t,.7);break}case'cancel':live(x).forEach(u=>u.immune=1);break;case'extra':hit(a,t);break;case'regen':heal(a,a.max*.25);break;case'evade':shield(a,a.max*.35);hit(a,t,1.5);break;case'aoe':live(y).forEach(u=>hit(a,u,.75));break;case'rage':hit(a,t,a.hp/a.max<.4?1.8:.8);break}}
function act(a,x,y){if(a.hp<=0)return;if(a.shieldUntil<B.round)a.shield=0;if(a.bomb){let bomb=a.bomb;a.bomb=null;hit(bomb,a,1.2);live(x).filter(u=>u!==a).forEach(u=>hit(bomb,u,.3));if(a.hp<=0)return}if(a.skip){a.skip=0;log(a.name+' пропускает ход');return}a.turn++;let sil=a.silence;a.silence=0;hit(a,pick(live(y)));if(a.turn%a.period===0&&!sil&&live(y).length)skill(a,x,y)}
function start(config){if(B||!S)return;clearTimeout(next);next=null;
 if(!teamReady()){run=null;auto=false;toast('Собери активный отряд перед боем.');render();return;}
 let g=WORLDS[world].groups[group],units=config?.ids?.filter(activeFighter).map(id=>mk(id))||(prepared||prepare()),scale=config?.scale??g[2];
 if(!units.length){run=null;auto=false;render();return;}B={a:team(),b:units.map(u=>combat(u,'enemy',scale)),round:1,side:0,pos:0,config:config||{kind:'normal',name:g[0]},done:false};if(run){B.a.forEach(u=>{u.atk=Math.floor(u.atk*(1+(run.power||0)*.20));u.max=Math.floor(u.max*(1+(run.health||0)*.25));u.hp=u.max;if(run.revives)u.revive+=run.revives})}page='battle';last='';log('Бой: '+B.config.name);render();timer=setTimeout(tick,420/speed)}
function jojoTurnOrder(first,second){
  const priority=u=>u.id==='mih'?10+(u.accel||0):u.id==='jotaro'||u.id==='dio'?2:0;
  const teams=[first,second].map(team=>live(team).sort((a,b)=>priority(b)-priority(a)));
  return Array.from({length:Math.max(...teams.map(team=>team.length))},(_,i)=>teams.map(team=>team[i])).flat().filter(Boolean);
}
function tick(){if(!B)return;let b=B,x=b.side===0?b.a:b.b,y=b.side===0?b.b:b.a;while(b.pos<x.length&&x[b.pos].hp<=0)b.pos++;if(b.pos<x.length)act(x[b.pos++],x,y);else{b.side=1-b.side;b.pos=0;if(b.side===0)b.round++}refreshBattle();if(!live(b.b).length||!live(b.a).length||b.round>150){finish(live(b.b).length===0&&live(b.a).length>0);return}timer=setTimeout(tick,400/speed)}
function finish(win){if(!B||B.done)return;let b=B;b.done=true;clearTimeout(timer);B=null;let drops=[],reward=0;if(win){S.wins++;b.a.map(u=>owned(u.uid)).filter(Boolean).forEach(u=>u.wins++);if(b.config.kind==='normal'){reward=Math.min(5,1+group);for(let e of b.b){if(!activeFighter(e.id))continue;let chance=(e.id==='dio'?25:group===0?45:35)*([1,.9,.8,.7,1,.9,.8,.7][e.v])*(e.v>=4?.8:1);if((S.pity[e.id]||0)>=12||Math.random()*100<Math.max(8,chance)){let fresh=add(e.id,e.v);drops.push(DATA[fresh.id].name+' ('+VARIANTS[fresh.v]+')');S.pity[e.id]=0}else S.pity[e.id]=Math.min(12,(S.pity[e.id]||0)+1)}prepare()}else if(b.config.kind==='raid'||b.config.kind==='event'){S.bosses++;reward=b.config.reward;if(activeFighter(b.b[0].id)&&Math.random()<.35){let v=Math.random();drops.push(DATA[b.b[0].id].name);add(b.b[0].id,v<.8?0:v<.97?1:2)}if(b.config.kind==='event'){event=null;lastEvent=activeSeconds}}else if(run){if(run.kind==='challenge'){S.challenge=Math.max(S.challenge,run.n);reward=run.n%10===0?40:0;if(run.n===100){reward+=1000;if(activeFighter('heaven')&&!S.claims.challengePrize){S.claims.challengePrize=true;add('heaven');drops.push('DIO Over Heaven')}}}else{reward=run.n===10?200:run.n>=5?16:5;if(run.n===10){S.adventures++;if(activeFighter('ger')&&Math.random()<.35){add('ger');drops.push('Джорно GER')}}}}S.money+=reward;tone('win');last='Победа! +'+reward+' осколков. '+(drops.length?'Получены: '+drops.join(', '):'Без поимки.');}else{S.loss++;auto=false;last='Поражение. Команда восстановлена.'}log(last);save();if(run){if(!win||run.n>=run.max){run=null}else{run.n++;if(!run.stop&&run.kind==='adventure'&&(run.n-1)%2===0){render();chooseBuff();return}if(run.stop){run=null}else{next=setTimeout(()=>{next=null;startRunWave()},1100/speed)}}}else if(auto&&win&&b.config.kind==='normal')next=setTimeout(()=>{next=null;start()},3000/speed);render()}
function stop(){auto=false;clearTimeout(next);next=null;if(run){run.stop=true;if(!B)run=null}render()}
const btn=(t,action,disabled=false,cls='')=>`<button class="${cls}" ${disabled?'disabled':''} data-action="${action}">${t}</button>`;
const progress=(n,m)=>`<div class="progress"><i style="width:${Math.min(100,n/m*100)}%"></i></div>`;
function partLabel(id){
 const c=DATA[id];
 if(c.w!==0)return WORLDS[c.w].name;
 return ['josuke','okuyasu','koichi','kira','rohan','yukako','shigechi','mik','reimi'].includes(id)?'Часть 4':
 ['giorno','ger','diavolo'].includes(id)?'Часть 5':['pucci','cmoon','mih'].includes(id)?'Часть 6':
 id==='valentine'?'Часть 7':['kars','kars_base','stroheim','joseph_young'].includes(id)?'Часть 2':'Часть 3';
}
function powerLabel(c){return STANDS[c.id]?.[0]||c.power||c.skill;}
function matchesFighter(c,text){
 const normalize=value=>value.toLowerCase().replaceAll('ё','е');
 return normalize([c.name,powerLabel(c),partLabel(c.id),c.skill,c.passive,c.ultimate?.[0]].join(' ')).includes(normalize(text.trim()));
}
function abilityLabel(c){
 return CANON[c.id]?`<small><b>${c.skill}</b> · ${CANON[c.id][3]}</small>`:`<small>${c.desc}</small>`;
}
function collection(view){
 const team=new Set(S.team.map(uid=>owned(uid)?.id));
 const roster=Object.values(DATA).filter(c=>activeFighter(c.id));
 view.innerHTML=`<div class="panel stack"><h1>Коллекция</h1>
   <div class="row collection-filters">
     <input type="search" id="dexSearch" aria-label="Поиск по имени, стенду или навыку" placeholder="Имя, стенд или навык" maxlength="60">
     <select id="dexFilter" aria-label="Доступность"><option value="all">Все бойцы</option><option value="known">Открытые</option><option value="team">В отряде</option><option value="locked">Не открыты</option></select>
     <select id="dexSort" aria-label="Сортировка"><option value="default">По миру</option><option value="name">По имени</option><option value="atk">По атаке</option><option value="hp">По HP</option></select>
   </div>
   <small>Базовые характеристики без модификаторов. Выбери двух открытых бойцов для сравнения.</small>
   <section id="comparison" aria-live="polite" hidden></section>
   <p id="dexEmpty" hidden>Нет подходящих бойцов.</p>
   ${WORLDS.map((w,i)=>`<section class="dex-group"><h2>${w.name} · ${count(i)}/${mainIds(i).length}</h2><div class="grid dex-grid">
     ${roster.filter(c=>c.w===i).map(c=>{
       const variants=S.dex[c.id],source=w.groups.find(g=>g[1].includes(c.id))?.[0];
       const best=variants?Math.max(0,...variants):0;
       return `<article data-entry="${c.id}" class="card ${variants?'':'locked'}" data-tier="${best}">
         <div class="dex-art">${pic({id:c.id,v:0})}</div>
         ${variants?`<small>${partLabel(c.id)}${team.has(c.id)?' · В отряде':''}</small>
           <h3>${c.name}</h3><span class="power-name">${powerLabel(c)}</span>
           <div class="row"><b class="red">⚔ ${c.atk}</b><b class="green">HP ${c.hp}</b></div>
           ${abilityLabel(c)}
           <small class="variant-best" title="${variants.map(v=>VARIANTS[v]).join(', ')}">${VARIANTS[best]} · ${variants.length}/${VARIANTS.length}</small>
           <button type="button" aria-pressed="false" data-compare="${c.id}">Сравнить</button>`:
           `<h3>???</h3><small>${source?'Источник · '+source:'Дополнительная коллекция'}</small>`}
       </article>`;
     }).join('')}
   </div></section>`).join('')}</div>`;
 const cards=[...view.querySelectorAll('[data-entry]')];
 const selected=[];
 const alphabetical=[...roster].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
 function filterCards(){
   const mode=$('dexFilter').value,sortBy=$('dexSort').value;
   let shown=0;
   for(const card of cards){
     const id=card.dataset.entry,known=!!S.dex[id];
     card.hidden=!(mode==='all'||mode==='team'&&team.has(id)||mode==='known'&&known||mode==='locked'&&!known)||
       !!$('dexSearch').value.trim()&&(!known||!matchesFighter(DATA[id],$('dexSearch').value));
     if(!card.hidden)shown++;
     // CSS order keeps focus and listeners intact while typing.
     card.style.order=sortBy==='default'?0:!known?1:sortBy==='name'?alphabetical.indexOf(DATA[id])-roster.length:-DATA[id][sortBy];
   }
   for(const section of view.querySelectorAll('.dex-group'))section.hidden=!section.querySelector('[data-entry]:not([hidden])');
   $('dexEmpty').hidden=!!shown;
 }
 function compare(id){
   if(selected.includes(id))selected.splice(selected.indexOf(id),1);
   else{if(selected.length===2)selected.shift();selected.push(id);}
   for(const button of view.querySelectorAll('.dex-grid [data-compare]')){
     const pressed=selected.includes(button.dataset.compare);
     button.setAttribute('aria-pressed',String(pressed));
     button.textContent=pressed?'Убрать из сравнения':'Сравнить';
   }
   $('comparison').hidden=!selected.length;
   $('comparison').innerHTML=selected.map(key=>{
     const c=DATA[key];
     return `<div><button type="button" aria-label="Убрать · ${c.name}" data-compare="${key}">×</button><b>${c.name}</b>
       <div class="row"><b class="red">⚔ ${c.atk}</b><b class="green">HP ${c.hp}</b></div>
       <small>${c.passive||powerLabel(c)} · ${c.skill}, ход ${c.period}${c.ultimate?' · '+c.ultimate[0]:''}</small></div>`;
   }).join('');
 }
 $('dexSearch').oninput=$('dexFilter').onchange=$('dexSort').onchange=filterCards;
 view.querySelector('.collection-filters').parentElement.onclick=e=>{
   const button=e.target.closest('button[data-compare]');
   if(button)compare(button.dataset.compare);
 };
 filterCards();
}
function cardUnit(u){let c=DATA[u.id],a=S.team.includes(u.uid),blocked=busy(),protect=a||u.lock||u.fav||u.atk!==null||u.hp!==null;return `<div class="card" data-tier="${u.v}"><div class="unitrow">${pic(u)}<div><b>${c.name}</b><br><small>${partLabel(c.id)} · ${powerLabel(c)}</small><br><span class="pill variant-best">${VARIANTS[u.v]}</span></div></div><div class="row"><b class="red">⚔ ${stat(u,'atk')}</b><b class="green">HP ${stat(u,'hp')}</b>${a?'<span class="gold">В отряде</span>':''}</div><p>${abilityLabel(c)}</p><div class="row">${btn(a?'Убрать':'В отряд','team:'+u.uid,blocked||(a?S.team.length===1:S.team.length>=4+S.asc))}${btn('↑','up:'+u.uid,blocked||!a||S.team.indexOf(u.uid)===0)}${btn(u.fav?'★':'☆','fav:'+u.uid,blocked)}${btn(u.lock?'Снять замок':'Замок','lock:'+u.uid,blocked)}${btn('Детали','detail:'+u.uid)}${btn('Слияние','fuse:'+u.uid,blocked||protect||u.v===7||!(S.opened>=2||S.challenge>=100||S.bosses>=100||S.wins>=20))}${btn('Эволюция','evo:'+u.uid,blocked||protect||!activeEvolution(u.id))}${EVOS[u.id]&&!activeEvolution(u.id)?'<small>Следующая форма в архиве</small>':''}${btn('Удалить','delete:'+u.uid,blocked||a||u.lock||u.fav)}</div></div>`}
const pages=[['battle','Арена'],['inventory','Инвентарь'],['dex','Коллекция'],['copy','Копирование'],['modes','Режимы'],['shop','Магазин'],['quests','Задания'],['asc','Вознесения'],['settings','Настройки']];
function render(){if(!S){$('hud').textContent='Новая игра';$('worlds').innerHTML='';$('nav').innerHTML='';$('squad').innerHTML='';$('view').innerHTML=`<div class="panel stack"><div class="eyebrow">НАЧАЛО ПУТЕШЕСТВИЯ</div><h1>Выбери первого бойца</h1><p class="muted">Разломы соединили аниме-вселенные. Собери свою команду и открой новые миры.</p><div class="grid">${START.map(id=>{let c=DATA[id];return `<div class="card">${pic(mk(id))}<h3>${c.name}</h3><p>⚔ ${c.atk} · HP ${c.hp}</p><small>${c.skill} — ${c.desc}</small><p>${btn('Выбрать','starter:'+id,false,'primary')}</p></div>`}).join('')}</div></div>`;paint();return}
 document.body.classList.toggle('quiet',S.settings.quiet);$('hud').innerHTML=`<span>◈ ${S.money} осколков</span><span>Победы ${S.wins}</span><span>Коллекция ${unique()}/${Object.keys(DATA).filter(activeFighter).length}</span>`;$('worlds').innerHTML=WORLDS.map((w,i)=>btn(`${i+1}. ${w.name} <small>${count(i)}/${mainIds(i).length}</small>`, 'world:'+i,i>S.opened||busy(),world===i?'active':'')).join('');$('nav').innerHTML=pages.map(([p,n])=>btn(n,'page:'+p,false,page===p?'active':'')).join('');$('squad').innerHTML=S.team.map((id,i)=>{let u=owned(id);return `<div class="unitrow">${pic(u)}<div><b>${i+1}. ${DATA[u.id].name}${activeFighter(u.id)?'':' · архив'}</b><br><small>${VARIANTS[u.v]} · ⚔ ${stat(u,'atk')} · HP ${stat(u,'hp')}</small></div></div>`}).join('')+`<small>Слоты ${S.team.length}/${4+S.asc}</small>`;
 let v=$('view');if(page==='battle'){let g=WORLDS[world],a=B?B.a:team(),b=B?B.b:(prepared||prepare()).map(u=>combat(u,'enemy',g.groups[group][2]));v.innerHTML=`<div class="stack"><div class="row spread"><div><div class="eyebrow">МИР ${world+1} / ${g.anime}</div><h1>${g.name}</h1></div><div><small>Коллекция ${count(world)}/${mainIds(world).length}</small>${progress(count(world),mainIds(world).length)}</div></div><div class="arena" data-world="${world}">${scene()}<div class="arena-top"><span>${B?B.config.name:g.groups[group][0]}</span><b id="round">${B?'Раунд '+B.round:'Готов к бою'}</b><span>Автобой</span></div><div class="field"><div class="side">${a.map(fighter).join('')}</div><div class="vs">VS</div><div class="side">${b.map(fighter).join('')}</div></div></div><div class="row controls">${btn(B?'Сдаться':'Начать бой','start',!B&&(busy()||!teamReady()),'primary')}${btn('Автофарм: '+(auto?'ВКЛ':'ВЫКЛ'),'auto',!!run||!teamReady(),auto?'active':'')}${btn('Скорость ×'+speed,'speed')}${btn('Остановить','stop',!busy()&&!auto)}</div>${rosterRecovery()}${last?`<div class="result">${last}</div>`:''}${run?`<div class="result">${run.kind==='challenge'?'Испытание':'Приключение'}: ${run.n}/${run.max}</div>`:''}<div class="panel"><h2>Группы противников</h2><p class="muted">Выбирай группу. После победы каждый враг может присоединиться к коллекции.</p><div class="grid">${g.groups.map((gg,i)=>`<div class="card group ${group===i?'selected':''}"><b>${gg[0]}</b><p><small>${gg[1].map(id=>DATA[id].name).join(' · ')}</small></p>${btn(group===i?'Выбрано':'Выбрать','group:'+i,busy()||group===i)}</div>`).join('')}</div></div></div>`}
 else if(page==='inventory'){let us=S.units.filter(u=>activeFighter(u.id)&&(filter==='all'||u.v===+filter)&&matchesFighter(DATA[u.id],search)).sort((a,b)=>sort==='name'?DATA[a.id].name.localeCompare(DATA[b.id].name):sort==='new'?0:stat(b,sort)-stat(a,sort));if(sort==='new')us.reverse();let max=Math.max(0,Math.ceil(us.length/24)-1);invPage=clamp(invPage,0,max);v.innerHTML=`<div class="panel stack"><h1>Инвентарь · ${S.units.filter(u=>activeFighter(u.id)).length}</h1>${rosterRecovery()}<div class="inventory-tools"><div class="stack"><b>Автоподбор отряда</b><div class="row"><select id="teamOrder"><option value="balanced">Баланс (атака × HP)</option><option value="atk">Максимум атаки</option><option value="hp">Максимум HP</option></select>${btn('Лучший отряд','bestteam',busy(),'primary')}</div><small>Заполняет все открытые слоты. Дубликаты разрешены; используются действующие статы.</small></div><div class="stack"><b>Массовое автослияние</b><div class="row">${btn('Автослияние всех','autofuse',busy()||!fusionOpen(),'primary')}<label class="fusion-option"><input id="includeTitan" type="checkbox" ${includeTitan?'checked':''} ${busy()?'disabled':''}> Титан → Искра</label></div><small>Сливает все подходящие копии по цепочке. Отряд, избранные, замок и скопированные статы защищены. Титан → Искра по умолчанию исключён.</small></div></div><div class="row"><input id="search" placeholder="Имя, стенд или навык" aria-label="Поиск по имени, стенду или навыку" maxlength="60"><select id="filter"><option value="all">Все варианты</option>${VARIANTS.map((n,i)=>`<option value="${i}">${n}</option>`).join('')}</select><select id="sort"><option value="atk">По атаке</option><option value="hp">По HP</option><option value="name">По имени</option><option value="new">Новые</option></select></div><small>Слияние открывается в Намеке или после 20 побед (условие этой версии). Четыре одинаковых незащищённых экземпляра → следующий вариант.</small><div class="grid inventory-grid">${us.slice(invPage*24,invPage*24+24).map(cardUnit).join('')||'Ничего не найдено.'}</div><div class="row">${btn('←','prev',invPage===0)}<span>${invPage+1}/${max+1}</span>${btn('→','next',invPage===max)}</div></div>`;$('teamOrder').value=teamOrder;$('teamOrder').disabled=busy();$('teamOrder').onchange=e=>teamOrder=e.target.value;$('includeTitan').onchange=e=>includeTitan=e.target.checked;$('search').value=search;$('filter').value=filter;$('sort').value=sort;$('search').oninput=e=>{search=e.target.value;invPage=0;let p=e.target.selectionStart;render();$('search').focus();$('search').setSelectionRange(p,p)};$('filter').onchange=e=>{filter=e.target.value;invPage=0;render()};$('sort').onchange=e=>{sort=e.target.value;render()}}
 else if(page==='dex')collection(v);
 else if(page==='copy'){
  const units=S.units.filter(u=>activeFighter(u.id));
  const options=units.map(u=>`<option value="${u.uid}">${DATA[u.id].name} · ${VARIANTS[u.v]} · ⚔${stat(u,'atk')} HP${stat(u,'hp')} · ${u.uid.slice(-4)}</option>`).join('');
  v.innerHTML=`<div class="panel stack"><h1>Копирование характеристик</h1>
   ${units.length?`<p>Бесплатно. Источник ничего не теряет. Получатель сохраняет способность и вариант. Можно нарушить баланс личной игры.</p>
   <label>Источник<br><select id="source" ${units.length<2?'disabled':''}>${options}</select></label>
   <label>Получатель<br><select id="target">${options}</select></label>
   <div class="row"><label><input id="copyAtk" type="checkbox" checked> Урон</label><label><input id="copyHp" type="checkbox" checked> HP</label></div>
   <p id="preview" class="gold"></p>
   <div class="row">${btn('Копировать','copy',true,'primary')}${btn('Восстановить выбранные','uncopy',busy())}</div>`
   :'<p>В коллекции пока нет активных бойцов.</p>'+rosterRecovery()}</div>`;
  if(units.length){
   if(units.length>1)$('target').selectedIndex=1;
   const update=()=>{
    const source=owned($('source').value),target=owned($('target').value);
    const canCopy=activeFighter(source?.id)&&activeFighter(target?.id)&&source!==target;
    v.querySelector('[data-action="copy"]').disabled=busy()||!canCopy;
    v.querySelector('[data-action="uncopy"]').disabled=busy()||!activeFighter(target?.id);
    $('preview').textContent=canCopy
      ? `Урон: ${stat(target,'atk')} → ${$('copyAtk').checked?stat(source,'atk'):stat(target,'atk')} · HP: ${stat(target,'hp')} → ${$('copyHp').checked?stat(source,'hp'):stat(target,'hp')}`
      : units.length<2?'Для копирования нужны два активных экземпляра.':'Выбери разных бойцов.';
   };
   for(const id of ['source','target','copyAtk','copyHp'])$(id).onchange=update;
   update();
  }
 }
 else if(page==='modes'){v.innerHTML=`<div class="panel stack"><h1>Особые режимы</h1>${rosterRecovery()}<div class="card"><h2>Рейд · DIO</h2><p>35% шанс получить босса. Открывается при 4 уникальных героях.</p><div class="row">${['Обычный','Сложный','Экстремальный'].map((n,i)=>btn(n+' · '+[500,900,1600][i],'raid:'+i,busy()||!teamReady()||unique()<4)).join('')}</div></div><div class="card"><h2>Испытание · 100 волн</h2><p>Рекорд: ${S.challenge}/100. Каждая десятая волна — мини-босс. Полное восстановление между боями.</p>${btn('Начать испытание','challenge',busy()||!teamReady()||unique()<6)}</div><div class="card"><h2>Приключение · 10 раундов</h2><p>Выбирай усиления после каждых двух побед. Пройдено: ${S.adventures}.</p>${btn('Начать приключение','adventure',busy()||!teamReady()||unique()<4)}</div><div class="card"><h2>Мировое событие</h2><p>${event?'Босс '+DATA[event.id].name+' · осталось '+Math.max(0,event.until-activeSeconds)+' сек.':'Следующее событие появляется во время активной игры.'}</p>${btn('Сразиться','event',busy()||!teamReady()||!event)}</div></div>`}
 else if(page==='shop'){v.innerHTML=`<div class="panel stack"><h1>Магазин разломов</h1><small>Доступ после 5 побед. Только игровая валюта.</small><div class="grid">${!Object.keys(SHOP).some(activeFighter)?'<p>Сейчас активные бойцы доступны в боях.</p>':''}${Object.entries(SHOP).filter(([id])=>activeFighter(id)).map(([id,cost])=>`<div class="card">${pic(mk(id))}<h3>${DATA[id].name}</h3><small>${DATA[id].skill} · ⚔ ${DATA[id].atk} · HP ${DATA[id].hp}</small><p>${btn('Купить · ◈ '+cost,'buy:'+id,busy()||S.money<cost||S.wins<5)}</p></div>`).join('')}</div></div>`}
 else if(page==='quests'){v.innerHTML=`<div class="panel stack"><h1>Задания и достижения</h1>${quests().map(([id,n,val,target,reward])=>`<div class="card"><div class="row spread"><b>${n}</b><span>${Math.min(val,target)}/${target}</span></div>${progress(val,target)}<p>${btn(S.claims[id]?'Получено':'Забрать ◈ '+reward,'claim:'+id,busy()||val<target||!!S.claims[id])}</p></div>`).join('')}</div>`}
 else if(page==='asc'){let req=ascReq();v.innerHTML=`<div class="panel stack"><h1>Вознесения</h1><p>Текущий ранг: ${S.asc}/2 · Слотов: ${4+S.asc}. Ничего не сбрасывается.</p><p class="muted">Требования адаптированы к трём доступным мирам.</p>${S.asc===2?'<h2>Повелитель разломов</h2>':req.map(([n,x,y])=>`<div class="card">${n} · ${x}/${y}${progress(x,y)}</div>`).join('')+btn('Вознесение '+(S.asc+1),'ascend',busy()||req.some(([n,x,y])=>x<y),'primary')}</div>`}
 else if(page==='settings'){v.innerHTML=`<div class="panel stack"><h1>Настройки и сохранение</h1><div class="row">${btn('Копии статов: '+(S.settings.copy?'ВКЛ':'ВЫКЛ'),'setting:copy',busy())}${btn('Эффекты: '+(S.settings.quiet?'минимум':'обычные'),'setting:quiet')}${btn('Звук: '+(S.settings.sound?'ВКЛ':'ВЫКЛ'),'setting:sound')}</div><p>Прогресс сохраняется автоматически в браузере. Экспортируй резервную копию.</p><div class="row">${btn('Экспорт JSON','export',busy())}${btn('Импорт JSON','import',busy())}${btn('Новая игра','reset',busy())}</div><small>Победы ${S.wins} · Поражения ${S.loss} · Поимки ${S.caught} · Слияния ${S.fusions} · Боссы ${S.bosses}</small></div>`}paint()}
function quests(){return [['win1','Первая победа',S.wins,1,20],['catch2','Получить второго героя',unique(),2,30],['win5','Пять побед',S.wins,5,50],['unique4','Четыре уникальных героя',unique(),4,100],['win10','Десять побед',S.wins,10,100],['win100','Сто побед',S.wins,100,500],['fusion1','Первое слияние',S.fusions,1,150],['boss1','Первый босс',S.bosses,1,200],['world1','Коллекция Морио',count(0),mainIds(0).length,500],['spark','Первая искра',Object.values(S.dex).flat().some(v=>v>=4)?1:0,1,250],['adv1','Первое приключение',S.adventures,1,300],['wave100','Сто волн',S.challenge,100,500]]}
function ascReq(){return S.asc===0?[['Миры',S.opened+1,2],['Уникальные герои',unique(),15],['Боссы',S.bosses,5],['Приключения',S.adventures,1]]:[['Миры',S.opened+1,3],['Уникальные герои',unique(),Math.min(30,Object.keys(DATA).filter(activeFighter).length)],['Боссы',S.bosses,15],['Волны',S.challenge,100]]}
function modal(title,html){let m=$('modal');m.innerHTML=`<h2 id="modalHeading">${title}</h2>${html}<div class="row" style="margin-top:12px">${btn('Закрыть','close')}</div>`;if(!m.open)m.showModal();paint(m)}
function startRunWave(){if(!run)return;let ids=mainIds(world);let n=run.n, boss=n%10===0;let arr=Array.from({length:Math.min(4,1+Math.floor(n/(run.kind==='challenge'?25:3)))},()=>pick(ids));if(boss)arr=[world===0?'dio':world===1?'itachi':'frieza'];start({kind:run.kind,name:(run.kind==='challenge'?'Волна ':'Раунд ')+n,ids:arr,scale:run.kind==='challenge'?.65+n*.022:.65+n*.12+(boss?.5:0)})}
function chooseBuff(){modal('Выбери усиление',`<p>Действует до конца приключения.</p>${btn('Сила · +20% атаки','buff:power')}${btn('Стойкость · +25% HP','buff:health')}${btn('Второй шанс · +1 возрождение','buff:revives')}`);$('modal').querySelector('[data-action="close"]').textContent='Завершить приключение'}
function commit(){save();render()}
function resetProgress(){
  try{localStorage.removeItem(KEY);localStorage.removeItem(KEY+'-backup')}catch{}
  S=null;world=0;group=0;page='battle';prepared=null;
  speed=1;auto=false;event=null;last='';activeSeconds=0;lastEvent=0;
  $('log').replaceChildren();render();
}
function action(a,resetConfirmed=false){let [cmd,id]=a.split(':');if(cmd==='starter'){if(!S&&START.includes(id)){S=initial(id);prepare();commit()}return}if(!S)return;let u=owned(id);if(cmd==='page'){page=id;render();return}if(cmd==='close'){if(run&&!B&&!next){run=null;render()}$('modal').close();return}if(cmd==='speed'){speed=speed%4+1;render();return}if(cmd==='stop'){stop();return}if(cmd==='start'){if(B){stop();finish(false)}else if(!busy())start();return}if(cmd==='auto'){if(run||!teamReady())return;if(auto){stop()}else{auto=true;if(!B)start();else render()}return}if(cmd==='detail'&&u){let c=DATA[u.id];modal(c.name,`${pic(u)}<p>${VARIANTS[u.v]} · ${c.skill}</p><p>${c.desc}</p><p>Атака ${stat(u,'atk')} (исходная ${stat(u,'atk',true)}) · HP ${stat(u,'hp')} (исходное ${stat(u,'hp',true)})</p><p>Личных побед: ${u.wins}</p>`);return}if(cmd==='buff'&&run&&!B&&!next){run[id]=(run[id]||0)+1;$('modal').close();startRunWave();return}if(cmd==='setting'&&['quiet','sound'].includes(id)){S.settings[id]=!S.settings[id];commit();return}if(cmd==='prev'||cmd==='next'){invPage+=cmd==='prev'?-1:1;render();return}if(busy())return;
 if(['raid','challenge','adventure','event'].includes(cmd)&&!teamReady())return;
 switch(cmd){case'recruit':{if(!START.includes(id)||S.units.some(u=>activeFighter(u.id)))return;const recruit=add(id);S.team=[recruit.uid,...S.team].slice(0,4+S.asc);commit();return;}
 case'bestteam':{const chosen=bestTeam();if(!chosen.length)return;S.team=chosen;commit();toast('Лучший отряд: '+S.team.length+' бойцов.');return;}case'autofuse':autoFuse();return;case'world':if(+id<=S.opened){world=+id;group=0;auto=false;prepare();page='battle';render()}return;case'group':group=+id;auto=false;prepare();render();return;case'team':if(!u||!activeFighter(u.id))return;if(S.team.includes(id)){if(S.team.length===1)return;S.team=S.team.filter(x=>x!==id)}else if(S.team.length<4+S.asc)S.team.push(id);break;case'up':{let i=S.team.indexOf(id);if(i>0)[S.team[i],S.team[i-1]]=[S.team[i-1],S.team[i]];break}case'fav':if(u)u.fav=!u.fav;break;case'lock':if(u)u.lock=!u.lock;break;case'delete':if(u&&activeFighter(u.id)&&!u.fav&&!u.lock&&!S.team.includes(id)&&confirm('Удалить '+DATA[u.id].name+'?'))S.units=S.units.filter(x=>x!==u);break;case'fuse':{if(!u||!activeFighter(u.id)||u.v===7||!(S.opened>=2||S.wins>=20||S.challenge>=100||S.bosses>=100))return;let candidates=S.units.filter(x=>x.id===u.id&&x.v===u.v&&!x.lock&&!x.fav&&!S.team.includes(x.uid)&&x.atk===null&&x.hp===null);if(!candidates.includes(u)||candidates.length<4){toast('Нужно 4 одинаковых свободных экземпляра');return}if(!confirm('Слить четыре '+DATA[u.id].name+' → '+VARIANTS[u.v+1]+(u.v===3?'? Внимание: статы уменьшатся!':'?')))return;let ids=[u,...candidates.filter(x=>x!==u).slice(0,3)].map(x=>x.uid);S.units=S.units.filter(x=>!ids.includes(x.uid));let n=mk(u.id,u.v+1);S.units.push(n);dex(n);S.fusions++;break}case'evo':{if(!u||!activeEvolution(u.id)||u.lock||S.team.includes(id)||u.atk!==null||u.hp!==null)return;let [target,wins,cost]=EVOS[u.id];if(u.wins<wins||S.money<cost){toast(`Нужно ${wins} личных побед и ${cost} осколков`);return}if(!confirm('Эволюция в '+DATA[target].name+' за '+cost+'?'))return;S.money-=cost;u.id=target;u.wins=0;dex(u);S.evolutions++;break}case'copy':case'uncopy':{
 const target=owned($('target')?.value);
 if(!activeFighter(target?.id))return;
 const source=owned($('source')?.value);
 if(cmd==='copy'&&(!activeFighter(source?.id)||source===target))return;
 for(const [key,input] of [['atk','copyAtk'],['hp','copyHp']]){
  if($(input)?.checked)target[key]=cmd==='copy'?stat(source,key):null;
 }
 break;
}case'buy':if(activeFighter(id)&&S.wins>=5&&SHOP[id]&&S.money>=SHOP[id]&&confirm('Купить '+DATA[id].name+'?')){S.money-=SHOP[id];add(id)}break;case'claim':{let q=quests().find(q=>q[0]===id);if(q&&q[2]>=q[3]&&!S.claims[id]){S.money+=q[4];S.claims[id]=true}break}case'ascend':if(S.asc<2&&ascReq().every(([n,x,y])=>x>=y)){S.asc++;toast('Вознесение! Новый слот открыт')}break;case'raid':if(unique()>=4){auto=false;start({kind:'raid',name:'Рейд DIO',ids:['dio'],scale:2*[1,2.5,6][+id],reward:[500,900,1600][+id]});return}break;case'challenge':case'adventure':if(unique()>=(cmd==='challenge'?6:4)){auto=false;run={kind:cmd,n:1,max:cmd==='challenge'?100:10,buff:0,stop:false};startRunWave();return}break;case'event':if(event){auto=false;start({kind:'event',name:'Мировой босс',ids:[event.id],scale:2,reward:500});return}break;case'setting':if(id==='copy')S.settings.copy=!S.settings.copy;break;case'export':{let a=document.createElement('a');let url=URL.createObjectURL(new Blob([JSON.stringify(S,null,2)],{type:'application/json'}));a.href=url;a.download='pixel-rift-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}case'import':{let f=document.createElement('input');f.type='file';f.accept='.json';f.onchange=async()=>{try{let s=JSON.parse(await f.files[0].text());if(!valid(s))throw Error('Неверная схема сохранения');if(!busy()&&confirm('Заменить текущий прогресс?')){S=s;world=0;group=0;prepare();commit()}}catch(e){toast(e.message)}};f.click();return}case'reset':if(resetConfirmed)resetProgress();return;default:return}commit()}
document.addEventListener('click',e=>{let b=e.target.closest('button[data-action]');if(b&&!b.disabled)action(b.dataset.action)});$('modal').addEventListener('cancel',()=>{if(run&&!B&&!next){run=null;render()}});
let lastEvent=0;setInterval(()=>{if(!S||document.hidden||window.RiftFront?.demo||window.RiftFront?.playing===false)return;activeSeconds++;S.time++;if(event&&activeSeconds>=event.until&&B?.config.kind!=='event'){event=null;lastEvent=activeSeconds}if(!event&&activeSeconds-lastEvent>=(lastEvent===0?180:600)){event={id:pick(['dio','kira','jotaro']),until:activeSeconds+300};lastEvent=activeSeconds;toast('Мировое событие: '+DATA[event.id].name);if(page==='modes')render()}if(S.time%30===0)save()},1000);
if(S)prepare();render();
