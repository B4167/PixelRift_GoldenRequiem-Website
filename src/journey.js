// The itinerary is editorial. Saved ownership and rewards belong to the encounters.
const Journey=(()=>{
  const art={cairo:'Ночной Каир',ruins:'Древние руины',mansion:'Особняк DIO'};
  const backgrounds=RiftAssets.group('arena');
  const image=k=>Object.hasOwn(art,k)?backgrounds[k].src:GOLDEN_MEDIA.images[k]||RIFT_PACK.environment[k]||GOLDEN_MEDIA.images.bridge;
  const atlas=RiftAssets.url('map.jojo');
  const chapters=[
    [2,'Battle Tendency','Нью-Йорк → Мексика → Рим → Швейцария → Вулкан',[]],
    [3,'Stardust Crusaders','Япония → Гонконг → Индия → Египет',['japan.student','cairo.ambush','cairo.gate']],
    [4,'Diamond is Unbreakable','Морио · 1999',['morioh.home','morioh.school','morioh.park','morioh.alley']],
    [5,'Golden Wind','Неаполь → Капри → Венеция → Рим',[]],
    [6,'Stone Ocean','Флорида → Грин-Долфин-Стрит → мыс Канаверал',[]],
    [7,'Steel Ball Run','Сан-Диего → Нью-Йорк · другая вселенная',[]],
    [0,'Особые встречи','Смешанные составы вне сюжета',['extra.mansion','extra.rome','extra.florida','extra.finale']]
  ];
  const byId=new Map(JOJO_STAGES.map(s=>[s.id,s]));
  function decorate(view){
    const cards=[...view.querySelectorAll('.group')];
    if(!cards.length||world!==0)return;
    const grid=cards[0].parentElement, panel=grid.parentElement;
    panel.querySelector('h2').textContent='Карта путешествия';
    panel.querySelector('p').textContent='Выберите главу и встречу. Каждый противник может присоединиться после победы.';
    grid.className='journey';
    grid.style.setProperty('--atlas','url("'+atlas+'")');
    const tabs=document.createElement('div'),detail=document.createElement('section');
    tabs.className='chapter-list';detail.className='chapter-detail';
    const buttons=chapters.map(([part,name,path,ids],i)=>{
      const button=document.createElement('button');
      button.type='button';
      button.className='chapter';
      button.style.setProperty('--pos',part?(i%2*100)+'% '+(Math.floor(i/2)*50)+'%':'50% 50%');
      if(!part)button.style.setProperty('--atlas','url("'+image('mansion')+'")');
      const pool=[...new Set(ids.flatMap(id=>byId.get(id).drops))];
      button.innerHTML='<i></i><span><small>'+(part?'Часть '+part:'Бонус')+' · '+(ids.length?pool.filter(id=>S.dex[id]).length+' / '+pool.length:'В планах')+'</small><b>'+name+'</b></span>';
      button.onclick=()=>show(i);
      tabs.append(button);
      return button;
    });
    function show(i){
      const [part,name,path,ids]=chapters[i];
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      detail.style.setProperty('--pos',buttons[i].style.getPropertyValue('--pos'));
      detail.style.setProperty('--atlas',buttons[i].style.getPropertyValue('--atlas'));
      detail.innerHTML='<header class="atlas-banner'+(part?'':' bonus')+'"><div><h3>'+name+'</h3>'+path+'</div></header>';
      if(!ids.length)detail.insertAdjacentHTML('beforeend','<p>Глава в планах. '+(part===2?'Джозеф, Штрохайм и Карс доступны в тренировке.':'Боевые этапы ещё не открыты для игры.')+'</p>');
      for(const id of ids){
        const s=byId.get(id),card=cards[JOJO_STAGES.indexOf(s)];
        card.dataset.stage=id;
        card.querySelector('.encounter-index').textContent=(s.enemies.includes('dio')?'◆ ':'')+s.region;
        card.querySelector('p').innerHTML='<small>'+s.description+'</small><br>'+s.drops.map(hero=>DATA[hero].name+(S.dex[hero]?' ✓':'')).join(' · ');
        card.querySelector('button').disabled=busy()||s.requiresWorld>S.opened||JOJO_STAGES[group]===s;
        card.style.setProperty('--landscape','url("'+image(s.arena)+'")');
        detail.append(card);
      }
    }
    grid.replaceChildren(tabs,detail);
    show(chapters.findIndex(c=>c[3].includes(JOJO_STAGES[group].id)));
  }
  return {image,decorate,stages:JOJO_STAGES.map(s=>s.arena),art,chapters};
})();
