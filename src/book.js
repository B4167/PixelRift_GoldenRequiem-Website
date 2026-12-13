'use strict';
// A single source for the in-game guide and the printable offline booklet.
function riftChapters(about = false) {
  const keys=about ? [
    ['guide.conceptLabel','guide.conceptTitle','guide.conceptText'],
    ['guide.historyLabel','guide.historyTitle','guide.historyText'],
    ['guide.todayLabel','guide.todayTitle','guide.todayText'],
    ['guide.worldsLabel','guide.worldsTitle','guide.worldsText'],
    ['guide.nextLabel','guide.nextTitle','guide.nextText'],
    ['guide.creditsLabel','guide.creditsTitle','guide.creditsText']
  ] : [
    ['guide.firstLabel','guide.firstTitle','guide.firstText'],
    ['guide.squadLabel','guide.squadTitle','guide.squadText'],
    ['guide.battleLabel','guide.battleTitle','guide.battleText'],
    ['guide.statesLabel','guide.statesTitle','guide.statesText'],
    ['guide.collectionLabel','guide.collectionTitle','guide.collectionText'],
    ['guide.fusionLabel','guide.fusionTitle','guide.fusionText'],
    ['guide.transferLabel','guide.transferTitle','guide.transferText'],
    ['guide.progressLabel','guide.progressTitle','guide.progressText'],
    ['guide.farmLabel','guide.farmTitle','guide.farmText'],
    ['guide.labLabel','guide.labTitle','guide.labText'],
    ['guide.savesLabel','guide.savesTitle','guide.savesText']
  ];
  return keys.map(row=>{
    const values=row.map(key=>RiftI18n.t(key));
    if(row[0]==='guide.collectionLabel')values[2]+='\n'+VARIANTS.map((v,i)=>RiftI18n.translate(v)+' ×'+RiftI18n.number(MULT[i])).join('  ·  ');
    return values;
  });
}
function riftFighters() {
  return [...ACTIVE_JOJO,...PILLARS_PREVIEW].map(id=>{
    const {name,atk,hp,period}=DATA[id], [passive,trigger,skill,effect,ult,charge,finish]=CANON[id];
    return [id,RiftI18n.translate(name+(ACTIVE_JOJO.has(id)?'':' · лаборатория')),
      [atk+' ATK  ·  '+hp+' ОЗ', passive+' — '+trigger, skill+(RiftI18n.language==='en'?' (every '+period+' actions)':' (каждое '+period+'-е действие)')+' — '+effect, ult+' ('+charge+' ULT) — '+finish].map(text=>RiftI18n.translate(text)).join('\n')];
  });
}
if (typeof document !== 'undefined') {
  const book=document.createElement('dialog');
  book.id='riftBook';
  book.setAttribute('aria-labelledby','bookTitle');
  document.body.append(book);
  function openBook(about=false) {
    const chapters=riftChapters(about);
    book.innerHTML=`<header><div><small>PIXEL RIFT　 /　 ALPHA 0.1</small><h2 id="bookTitle">${about?'Об игре':'Руководство'}</h2></div>
      <button type="button" aria-label="Закрыть" autofocus>✕</button></header>
      <div class="bookGrid"><div><input type="search" aria-label="Поиск по разделам" placeholder="Поиск по тексту"><nav></nav></div><article tabindex="0"></article></div>`;
    const article=book.querySelector('article'), nav=book.querySelector('nav');
    book.querySelector('button').onclick=()=>book.close();
    const card=([id,title,body])=>`<section>${id?pic({id,v:0}):''}<h3>${title}</h3><p>${body}</p></section>`;
    chapters.forEach(([label,title,body],index)=>{
      const button=document.createElement('button');
      button.textContent=label;
      const section=document.createElement('div');
      section.innerHTML=card([index===0?'josuke':null,title,body]);
      if(!about&&index===9)section.insertAdjacentHTML('beforeend',riftFighters().map(card).join(''));
      nav.append(button);
      article.append(section);
      button.onclick=()=>article.scrollTo(0,section.offsetTop);
    });
    article.onscroll=()=>{
      const i=[...article.children].findLastIndex(s=>!s.hidden&&s.offsetTop<=article.scrollTop+12);
      [...nav.children].forEach((b,n)=>b.classList.toggle('selected',n===i));
    };
    const empty=document.createElement('p');
    empty.textContent='Совпадений нет. Попробуй другое слово.';
    article.append(empty);
    book.querySelector('input').oninput=e=>{
      const term=e.target.value.toLowerCase().trim();
      [...nav.children].forEach((b,i)=>{
        const s=article.children[i];
        b.hidden=s.hidden=!(b.textContent+' '+s.textContent).toLowerCase().includes(term);
      });
      empty.hidden=!!nav.querySelector('button:not([hidden])');
      article.scrollTop=0;
      article.onscroll();
    };
    empty.hidden=true;
    book.showModal();
    article.onscroll();
  }
  document.getElementById('frontAbout').onclick=()=>openBook(true);
  for(const id of ['frontGuide','gameGuide'])document.getElementById(id).onclick=()=>openBook();
  document.addEventListener('click',event=>{if(event.target.id==='firstLesson')openBook()});
}
