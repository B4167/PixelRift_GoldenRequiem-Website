'use strict';
const byId=id=>document.getElementById(id);
const labels={hamon:'Хамон',void:'Пустота Cream','stardust-emerald':'Emerald Splash','morioh-space':'Разрез The Hand','morioh-detonation':'Взрыв Killer Queen',blade:'Клинок Карса',uv:'Ультрафиолет'};
const probes=[
 ['arc','Хамон · корона','#ffa71a'],
 ['sink','Пустота · воронка','#af72fb'],
 ['fan','Изумрудный веер','#20efa4']
];
const samples=probes.map(([key,title,color])=>({key,title,color,meta:{frames:Array.from({length:12},(_,i)=>[64*i,0,64,64,40])}}));
const originals=Object.values(RIFT_ASSETS.entries).filter(e=>e.group==='vfx'&&e.file&&e.meta?.frames?.length);
const library=[...samples,...originals.sort((a,b)=>Number(!!labels[b.key])-Number(!!labels[a.key]))];
const stage=byId('stage'),film=byId('film'),ctx=stage.getContext('2d');
ctx.imageSmoothingEnabled=false;
const caption=e=>e.title||labels[e.key]||e.key;
let current,image,frame=0,elapsed=0,paused=false,previous=0;
function rasterize(effect){
 const sheet=document.createElement('canvas');
 sheet.width=768;sheet.height=64;
 const g=sheet.getContext('2d');
 for(let i=0;i<12;i++){
  const t=(i+1)/13,r=effect.key==='sink'?26-21*t:5+19*t;
  g.save();g.translate(i*64+32,32);
  g.globalAlpha=Math.min(1,(1-t)*3);
  if(effect.key==='sink'){
   g.fillStyle='#100b21';g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.fill();
  }
  for(let n=0;n<36;n++){
   const angle=n*Math.PI/18+t*(effect.key==='sink'?3:1.5);
   const p=r+Math.sin(n*2.7+t*16)*2;
   const dot=(x,y,k,color)=>{g.fillStyle=color;g.fillRect(Math.floor(x),Math.floor(y),k,k)};
   if(effect.key==='fan'){
    if(n>=9)continue;
    const a=(n-4)*0.27;
    for(let j=7;j>=0;j--){
     const f=t*(45+n%3*3)-j;
     dot(-25+f*Math.cos(a),f*Math.sin(a)*.64,j<2?3:2,j===0?'#ecffca':j<4?effect.color:'#14837a');
    }
   }else{
    for(let j=6;j>=0;j--){
     const d=p+j*.75,phi=angle+(effect.key==='sink'?j*.064:Math.sin(j*1.6+n)*.10);
     dot(Math.cos(phi)*d,Math.sin(phi)*d,j<2?2:1,j===0?'#fffbd9':j<4?effect.color:effect.key==='sink'?'#6b4aa9':'#c95a20');
    }
   }
  }
  g.restore();
 }
 return sheet;
}
function menu(){
 const query=byId('search').value.toLowerCase();
 const buttons=library.filter(e=>(caption(e)+' '+e.key).toLowerCase().includes(query)).map(e=>{
  const b=document.createElement('button');b.textContent=caption(e);b.dataset.key=e.key;
  b.setAttribute('aria-pressed',String(e===current));
  b.onclick=()=>load(e);return b;
 });
 byId('catalog').replaceChildren(...buttons);
 if(!buttons.length)byId('catalog').textContent='Нет совпадений';
}
function paint(){
 if(!image)return;
 const [x,y,w,h]=current.meta.frames[frame];
 const scale=Math.min(+byId('zoom').value,320/h,960/w);
 ctx.clearRect(0,0,960,320);
 ctx.drawImage(image,x,y,w,h,(960-w*scale)/2,(320-h*scale)/2,w*scale,h*scale);
 byId('timeline').value=frame;
 byId('count').textContent=(frame+1)+' / '+current.meta.frames.length;
}
async function load(entry){
 current=entry;image=null;elapsed=frame=0;
 for(const b of byId('catalog').children)b.setAttribute('aria-pressed',String(b.dataset.key===entry.key));
 byId('title').textContent=caption(entry);
 byId('status').textContent='';
 byId('save').disabled=true;
 let sheet;
 if(entry.color)sheet=rasterize(entry);
 else{
  sheet=new Image();sheet.src='../../'+entry.file;
  try{await sheet.decode()}catch{if(entry===current)byId('status').textContent='Не удалось открыть '+entry.file;return}
 }
 if(entry!==current)return;
 image=sheet;
 const frames=entry.meta.frames;
 byId('timeline').max=frames.length-1;
 byId('meta').textContent=(entry.color?'ЭСКИЗ CANVAS':'ИГРА')+'   /   '+frames.length+' кадров   /   '+frames.reduce((sum,f)=>sum+f[4],0)+' мс';
 film.width=64*frames.length;film.height=64;
 const g=film.getContext('2d');g.imageSmoothingEnabled=false;
 frames.forEach(([x,y,w,h],i)=>{const s=60/Math.max(w,h);g.drawImage(image,x,y,w,h,64*i+32-w*s/2,32-h*s/2,w*s,h*s)});
 byId('save').disabled=false;
 paint();
}
function pause(value){paused=value;byId('pause').textContent=paused?'Пуск':'Пауза'}
function seek(index){pause(true);const count=current.meta.frames.length;frame=(index+count)%count;elapsed=0;paint()}
byId('search').oninput=menu;
byId('scene').onchange=e=>stage.style.backgroundImage=e.target.value?'url("../../assets/arenas/'+e.target.value+'.webp")':'none';
byId('zoom').onchange=paint;
byId('timeline').oninput=e=>seek(+e.target.value);
byId('prev').onclick=()=>seek(frame-1);
byId('next').onclick=()=>seek(frame+1);
byId('pause').onclick=()=>pause(!paused);
film.onclick=e=>seek(Math.floor(current.meta.frames.length*e.offsetX/film.clientWidth));
byId('save').onclick=()=>{
 const link=document.createElement('a');
 link.download=current.key+'.png';
 link.href=current.color?image.toDataURL('image/png'):image.src;
 link.click();
};
function step(now){
 if(image&&!paused&&!document.hidden){
  elapsed+=Math.min(100,now-previous)*Number(byId('speed').value);
  const frames=current.meta.frames;
  const old=frame;
  while(elapsed>=Math.max(1,frames[frame][4])){
   elapsed-=Math.max(1,frames[frame][4]);frame=(frame+1)%frames.length;
  }
  if(frame!==old)paint();
 }
 previous=now;requestAnimationFrame(step);
}
menu();load(library[0]);byId('scene').dispatchEvent(new Event('change'));
pause(matchMedia('(prefers-reduced-motion: reduce)').matches);requestAnimationFrame(step);
