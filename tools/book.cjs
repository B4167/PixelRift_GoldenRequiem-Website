// Build the standalone field guide and the two GitHub reference pages from game data.
const fs=require('node:fs'),vm=require('node:vm');
const source=['legacy/data','legacy/canon','book'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n');
const {chapters,fighters}=vm.runInNewContext(source+'\n;({chapters:riftChapters(),fighters:riftFighters()})',{ULT:{}});
const pages=chapters.map(([,title,text])=>[title,text]);
const roster=fighters.map(([,name,text])=>[name,text]);
const write=(name,body)=>fs.writeFileSync('docs/'+name,body+'\n');
function md(title,rows) {
  return '# '+title+' · Alpha 0.1\n\n'+rows.map(([t,p])=>'## '+t+'\n\n'+p.replaceAll('\n','<br>\n')).join('\n\n');
}
write('PLAYER.md',md('Руководство игрока',pages)+'\n\n[Энциклопедия бойцов](FIGHTERS.md)');
write('FIGHTERS.md',md('Энциклопедия бойцов',roster));
const rows=[...pages,...roster];
write('guide.html',`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Полевое руководство · Pixel Rift</title>
<style>body{margin:auto;max-width:880px;padding:5vw;background:#0d1920;color:#dfecef;font:16px/1.65 system-ui}a,small{color:#ecc483}small{letter-spacing:.24em}h1,h2{font-family:Georgia;color:#fff4d8;line-height:1.15}h1{font-size:clamp(34px,6vw,68px)}nav{display:flex;flex-wrap:wrap;gap:8px;margin:2em auto}a{text-decoration:none;border:1px solid #547074;padding:.25em .7em;border-radius:20px}a:hover{background:#30434a}section{border-top:1px solid #ab9460;padding:1em 4%;margin-bottom:20px;background:#162932;break-inside:avoid}p{white-space:pre-line}section:target{outline:2px solid #ecc483}@media print{body,section,h1,h2,small{background:white;color:black}nav,a{display:none}}</style>
<body id="top"><small>PIXEL RIFT　 /　 ALPHA 0.1</small><h1>Полевое руководство</h1>
<p>Golden Requiem · Открой «Pixel Rift.html» из распакованной папки. В тестовой версии на месте недоступных рисунков показаны нейтральные знаки.</p>
<nav>${rows.map(([t],i)=>'<a href="#p'+i+'">'+t+'</a>').join('')}</nav>
${rows.map(([t,p],i)=>'<section id="p'+i+'"><small>'+String(i+1).padStart(2,'0')+' / '+(i<pages.length?'ПУТЕШЕСТВИЕ':'БОЙЦЫ')+'</small><h2>'+t+'</h2><p>'+p+'</p><a href="#top">↑ К оглавлению</a></section>').join('\n')}</body></html>`);
