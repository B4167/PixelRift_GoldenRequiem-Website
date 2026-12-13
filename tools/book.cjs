// Build the standalone field guide and the two GitHub reference pages from game data.
const fs=require('node:fs'),vm=require('node:vm');
const source=['i18n/core','i18n/data','i18n/guide','i18n/ui','legacy/data','legacy/canon','book'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n');
function read(lang){
  return vm.runInNewContext(source+'\n;RiftI18n.setLanguage("'+lang+'");({chapters:riftChapters(),fighters:riftFighters()})',{ULT:{}});
}
const {chapters,fighters}=read('ru');
const pages=chapters.map(([,title,text])=>[title,text]);
const roster=fighters.map(([,name,text])=>[name,text]);
const write=(name,body)=>fs.writeFileSync('docs/'+name,body+'\n');
function md(title,rows) {
  return '# '+title+' · Alpha 0.1\n\n'+rows.map(([t,p])=>'## '+t+'\n\n'+p.replaceAll('\n','<br>\n')).join('\n\n');
}
write('PLAYER.md',md('Руководство игрока',pages)+'\n\n[Энциклопедия бойцов](FIGHTERS.md)');
write('FIGHTERS.md',md('Энциклопедия бойцов',roster));
function guide(lang){
  const data=read(lang),en=lang==='en';
  const rows=[...data.chapters,...data.fighters].map(([,name,text])=>[name,text]);
  if(en&&/[а-яё]/i.test(JSON.stringify(rows)))throw Error('Missing guide translation');
  return `<main lang="${lang}" ${en?'hidden':''}>
    <h1>${en?'Field Guide':'Полевое руководство'}</h1>
    <p>${en?'Open Pixel Rift.html in the extracted folder. The test edition uses neutral icons for unavailable artwork.':'Открой «Pixel Rift.html» из распакованной папки. В тестовой версии вместо недоступных рисунков показаны нейтральные знаки.'}</p>
    <nav>${rows.map(([t],i)=>'<a href="#'+lang+i+'">'+t+'</a>').join('')}</nav>
    ${rows.map(([t,p],i)=>'<section id="'+lang+i+'"><small>'+String(i+1).padStart(2,'0')+' / '+(i<data.chapters.length?(en?'JOURNEY':'ПУТЕШЕСТВИЕ'):(en?'FIGHTERS':'БОЙЦЫ'))+'</small><h2>'+t+'</h2><p>'+p+'</p><a href="#top">'+(en?'↑ Contents':'↑ К оглавлению')+'</a></section>').join('\n')}</main>`;
}
write('guide.html',`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Полевое руководство · Pixel Rift</title>
<style>body{margin:auto;max-width:880px;padding:5vw;background:#0d1920;color:#dfecef;font:16px/1.65 system-ui}a,small{color:#ecc483}small{letter-spacing:.24em}h1,h2{font-family:Georgia;color:#fff4d8;line-height:1.15}h1{font-size:clamp(34px,6vw,68px)}nav{display:flex;flex-wrap:wrap;gap:8px;margin:2em auto}a{text-decoration:none;border:1px solid #547074;padding:.25em .7em;border-radius:20px}a:hover{background:#30434a}section{border-top:1px solid #ab9460;padding:1em 4%;margin-bottom:20px;background:#162932;break-inside:avoid}p{white-space:pre-line}section:target{outline:2px solid #ecc483}@media print{body,section,h1,h2,small{background:white;color:black}nav,a{display:none}}</style>
<body id="top"><small>PIXEL RIFT　 /　 ALPHA 0.1</small>
<style>input,button{font:inherit;background:#162932;color:#ffe9bf;border:1px solid #53666e;padding:.55em 1em;border-radius:12px;margin:6px 0}button[aria-pressed=true]{background:#e8bc83;color:#102129}input{width:min(90%,340px)}[hidden]{display:none}</style>
<div><button lang="ru">Русский</button> <button lang="en">English</button></div><input type="search">
${guide('ru')}${guide('en')}<script>
const search=document.querySelector('input');
function show(lang){
 document.documentElement.lang=lang;
 document.title=lang==='en'?'Field Guide · Pixel Rift':'Полевое руководство · Pixel Rift';
 for(const main of document.querySelectorAll('main'))main.hidden=main.lang!==lang;
 for(const b of document.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.lang===lang));
 search.placeholder=lang==='en'?'Search the guide':'Поиск по руководству';
 search.setAttribute('aria-label',search.placeholder);
 search.value='';search.oninput();
 try{localStorage.setItem('pixel-rift-guide-language',lang)}catch{}
}
search.oninput=()=>{
 const main=document.querySelector('main:not([hidden])');
 const links=main.querySelectorAll('nav a');
 main.querySelectorAll('section').forEach((s,i)=>links[i].hidden=s.hidden=!s.textContent.toLowerCase().includes(search.value.trim().toLowerCase()));
};
for(const b of document.querySelectorAll('button'))b.onclick=()=>show(b.lang);
let initial=navigator.language.startsWith('ru')?'ru':'en';
try{initial=localStorage.getItem('pixel-rift-guide-language')||initial}catch{}
show(initial==='en'?'en':'ru');
</script></body></html>`);
