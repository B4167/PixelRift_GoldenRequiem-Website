// Encounter order belongs to WORLDS. This catalogue only groups and illustrates it.
const Journey=(()=>{
  const art={cairo:'Ночной Каир',ruins:'Древние руины',mansion:'Особняк DIO'};
  const stages=['morioh','morioh','morioh','parkAnime','parkAnime','mansion','ruins','coast','mansion','cairo','cairo'];
  const routes=[
    ['morioh','Морио',[0,1,2,3,4]],
    ['ruins','Дальние рубежи',[6,7]],
    ['cairo','Каир',[9,10,5,8]]
  ];
  const backgrounds=RiftAssets.group('arena');
  const image=k=>Object.hasOwn(art,k)?backgrounds[k].src:GOLDEN_MEDIA.images[k]||RIFT_PACK.environment[k]||GOLDEN_MEDIA.images.bridge;
  function decorate(view){
    const cards=[...view.querySelectorAll('.group')];
    if(!cards.length||world!==0)return;
    const grid=cards[0].parentElement, panel=grid.parentElement;
    panel.querySelector('h2').textContent='Карта путешествия';
    panel.querySelector('p').textContent='Все маршруты доступны. Узлы показывают, кто может присоединиться после победы. Числа справа — уже в коллекции.';
    grid.classList.add('journey');
    for(const [key,name,indices] of routes){
      const region=document.createElement('section');
      region.className='journey-region';
      region.innerHTML='<h3>'+name+'</h3>';
      region.firstChild.style.backgroundImage='linear-gradient(0deg,#081720,transparent),url("'+image(key)+'")';
      for(const i of indices){
        const card=cards[i], ids=WORLDS[0].groups[i][1];
        const node=card.querySelector('.encounter-index');
        node.textContent=(ids.includes('dio')?'◆ ':'')+node.textContent;
        const meter=document.createElement('small');
        meter.textContent=ids.filter(id=>S.dex[id]).length+' / '+ids.length;
        meter.className='route-count';
        card.append(meter);
        if(group===i)card.setAttribute('aria-current','step');
        region.append(card);
      }
      grid.append(region);
    }
    const legend=document.createElement('small');
    legend.textContent='◆  Особая встреча с DIO';
    panel.append(legend);
  }
  return {image,decorate,stages,art};
})();
