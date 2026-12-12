'use strict';
// UI only. Inventory mutations stay in action(), battle state stays in resonance.
window.RiftScreens=(()=>{
  const roles={
    dio:'Урон · остановка времени',jotaro:'Серия · контроль',koichi:'Контроль',josuke:'Лечение · очищение',
    kira:'Взрывы · выживание',okuyasu:'Пробитие',kakyoin:'Дальний бой · ловушки',
    holhorse:'Добивание',polnareff:'Серия · защита',avdol:'Горение · массовый урон'
  };
  function archive(){
    const entries=Object.entries(CANON).filter(([id])=>!PILLARS_PREVIEW.includes(id));
    const cards=active=>entries.filter(([id])=>activeFighter(id)===active).map(([id,d])=>{
      const c=DATA[id];
      return `<article class="card record">
        <div class="record-head"><span class="record-art">${pic(mk(id))}</span>
          <div><small>${roles[id]||'Архив'}</small><h2>${c.name}</h2><strong>${STANDS[id]?.[0]||c.power||'Без стенда'}</strong></div></div>
        <dl>${[[0,'Пассивка'],[2,'Навык'],[4,'Ульта · '+d[5]]].map(([n,label])=>
          `<dt><small>${label}</small> ${d[n]}</dt><dd>${d[n===4?6:n+1]}</dd>`).join('')}</dl>
        ${active?`<button data-media="lab:${id}">Испытать в лаборатории</button>`:
        `<small>Вариантов · ${S.dex[id]?.length||0}　В коллекции · ${S.units.filter(u=>u.id===id).length}</small>`}
      </article>`;
    }).join('');
    return `<div class="stack"><div class="codex-hero" style="background-image:linear-gradient(90deg,#0e202bf7,#0e202b33),url('${GOLDEN_MEDIA.images.stand}')"><div class="eyebrow">JoJo · ${entries.length} профилей</div><h1>Архив стендов</h1></div>
      <section class="record-grid">${cards(true)}</section>
      <details class="panel"><summary>Архивные бойцы · ${entries.filter(([id])=>!activeFighter(id)).length}</summary><section class="record-grid">${cards(false)}</section></details></div>`;
  }

  let pendingTransfer;
  function transfer(view){
    const selection=pendingTransfer;pendingTransfer=null;
    const units=S.units.filter(u=>activeFighter(u.id));
    if(!units.length){
      view.innerHTML='<section class="panel stack"><h1>Копирование характеристик</h1><p>Нет активных бойцов.</p>'+rosterRecovery()+'</section>';
      return;
    }
    const items=units.map(u=>`<option value="${u.uid}">${DATA[u.id].name} · ${VARIANTS[u.v]} · ${stat(u,'atk')} / ${stat(u,'hp')} · ${u.uid.slice(-4)}</option>`).join('');
    const slot=(id,title)=>`<section class="card transfer-slot"><label>${title}<select id="${id}" ${id==='source'&&units.length===1?'disabled':''}>${items}</select></label><div id="${id}Stats"></div></section>`;
    view.innerHTML=`<section class="stack transfer"><div class="transfer-head"><div class="eyebrow">Отряд · Усиление</div><h1>Копирование характеристик</h1><p>Источник ничего не теряет. Получатель сохраняет вариант и способности. Перенос бесплатный.</p></div>
      <div class="transfer-pair">${slot('source','Источник')}<span aria-hidden="true">→</span>${slot('target','Получатель')}</div>
      <div class="panel stack"><div class="row"><label><input id="copyAtk" type="checkbox" checked> Атака</label><label><input id="copyHp" type="checkbox" checked> Здоровье</label></div>
      <div role="status" id="preview"></div>
      ${S.settings.copy?'':'<p>Применение копий выключено в настройках. Скопированные значения вступят в силу после включения.</p>'}
      <div class="row">${btn('Копировать','copy',true,'primary')}${btn('Восстановить выбранные','uncopy',busy())}</div></div></section>`;
    if(units.length>1)$('target').selectedIndex=1;
    if(selection&&units.includes(selection.a)&&units.includes(selection.b)){
      $('source').value=selection.a.uid;
      $('target').value=selection.b.uid;
      $('copyAtk').checked=selection.atk;
      $('copyHp').checked=selection.hp;
    }
    const checks=[['atk','Атака','copyAtk'],['hp','Здоровье','copyHp']];
    const draw=()=>{
      const a=owned($('source').value),b=owned($('target').value);
      const can=activeFighter(a?.id)&&activeFighter(b?.id)&&a!==b;
      const chosen=checks.filter(([, ,id])=>$(id).checked);
      for(const [role,u] of [['source',a],['target',b]]){
        const panel=$(role+'Stats');
        if(!activeFighter(u?.id)){panel.replaceChildren();continue;}
        panel.parentNode.dataset.tier=u.v;
        panel.innerHTML=`<div class="transfer-art">${pic(u)}</div><h2>${DATA[u.id].name}</h2><strong class="variant-best">${VARIANTS[u.v]}</strong>
        <table><thead><tr><th></th><th>База</th><th>Сейчас</th>${role==='target'?'<th>После</th>':''}</tr></thead><tbody>
        ${checks.map(([key,title,id])=>`<tr><th>${title}</th><td>${stat(u,key,true)}</td><td>${stat(u,key)}</td>${role==='target'?`<td class="gold">${can&&$(id).checked?stat(a,key):stat(u,key)}</td>`:''}</tr>`).join('')}</tbody></table>`;
        paint(panel);
      }
      view.querySelector('[data-action="copy"]').disabled=busy()||!can||!chosen.length;
      view.querySelector('[data-action="uncopy"]').disabled=busy()||!activeFighter(b?.id)||!chosen.some(([k])=>b[k]!=null);
      $('preview').textContent=!chosen.length?'Отметь характеристики для переноса или восстановления.':can?
        DATA[b.id].name+' · '+chosen.map(([k,t])=>t+' '+stat(b,k)+' → '+stat(a,k)).join('　'):
        units.length===1?'Для копирования нужен ещё один активный боец. Восстановление доступно.':'Выбери два разных экземпляра.';
    };
    for(const id of ['source','target','copyAtk','copyHp'])$(id).onchange=draw;
    for(const cmd of ['copy','uncopy']){
      view.querySelector('[data-action="'+cmd+'"]').onclick=e=>{
        const target=owned($('target').value);
        const summary=cmd==='copy'?$('preview').textContent:checks.filter(([, ,id])=>$(id).checked).map(([k,t])=>t+' → '+stat(target,k,true)).join(' · ');
        if(!confirm((cmd==='copy'?'Скопировать характеристики?':'Восстановить исходные характеристики '+DATA[target.id].name+'?')+'\n'+summary))e.stopPropagation();
        else pendingTransfer={a:owned($('source').value),b:target,atk:$('copyAtk').checked,hp:$('copyHp').checked};
      };
    }
    draw();
  }

  const defaults={quiet:matchMedia('(prefers-reduced-motion: reduce)').matches,fx:'high',air:'full',particles:1,shake:true,flashes:true,scale:100,fps:0,
    sound:true,music:true,volume:.55,master:1,musicVolume:.22,voiceLevel:1,battleLevel:1,uiLevel:1,ambient:false,ambientLevel:1,adaptiveAudio:true,
    copy:true,numbers:true,confirmFarm:false,notices:true};
  let tab='video';
  function settings(view){
    const cfg={...defaults,...S.settings};
    const choose=(key,title,id,values)=>`<label>${title}<select data-option="${key}" id="${id}">${values.map(([value,text])=>`<option value="${value}" ${cfg[key]===value?'selected':''}>${text}</option>`).join('')}</select></label>`;
    const tick=(key,title,id=key)=>`<label>${title}<input type="checkbox" id="${id}" data-option="${key}" ${cfg[key]?'checked':''} ${key==='copy'&&busy()?'disabled':''}></label>`;
    const level=(key,title,id=key)=>{
      const pct=Math.max(0,Math.min(100,Math.round(Number(cfg[key])*100)||0));
      return `<label>${title}<output for="${id}">${pct}%</output><input type="range" id="${id}" data-option="${key}" value="${pct}" min="0" max="100"></label>`;
    };
    const tabs={video:'Графика',audio:'Звук',play:'Игровой процесс',saves:'Сохранения'};
    const section=(key,content)=>`<section class="panel settings-pane" id="pref-${key}" ${key===tab?'':'hidden'}><h2>${tabs[key]}</h2>${content}</section>`;
    view.innerHTML=`<section class="stack game-settings">
      <div class="row spread"><h1>Настройки</h1><button id="prefReset" ${busy()?'disabled':''}>Вернуть настройки по умолчанию</button></div>
      <div class="row pref-nav">${Object.entries(tabs).map(([k,n])=>`<button aria-controls="pref-${k}" aria-pressed="${tab===k}" data-pref="${k}">${n}</button>`).join('')}</div>
      ${section('video',choose('fx','Боевые эффекты','fxQuality',[['high','Полные'],['low','Упрощённые']])+
        choose('air','Окружение','airMotion',[['full','Динамичное'],['low','Статичное'],['off','Выкл.']])+
        level('particles','Интенсивность частиц')+tick('shake','Сотрясение при ударе')+tick('flashes','Вспышки попаданий')+
        tick('quiet','Уменьшить движение')+
        choose('scale','Масштаб интерфейса','prefScale',[90,100,110,120].map(v=>[v,v+'%']))+
        choose('fps','Частота отрисовки эффектов','prefFps',[[0,'Без ограничения'],[60,'60 FPS'],[30,'30 FPS']])+
        '<div class="row"><button id="prefFull">Полноэкранный режим · F11</button></div>')}
      ${section('audio',`<div class="row">${btn('Звук · '+(cfg.sound?'ВКЛ':'ВЫКЛ'),'setting:sound')}<select id="sampleChannel" aria-label="Образец звука"><option value="shield">Бой</option><option value="click">Интерфейс</option><option value="wind">Окружение</option><option value="jotaro-ora">Реплика</option></select><button id="sampleCue">Проверить звук</button></div>`+
        level('master','Общая громкость')+tick('music','Музыка','musicOn')+level('musicVolume','Громкость музыки')+
        level('volume','Все эффекты','mediaVolume')+level('voiceLevel','Реплики')+level('battleLevel','Звуки боя')+level('uiLevel','Интерфейс')+
        tick('ambient','Звуки окружения','ambienceSetting')+level('ambientLevel','Атмосфера')+tick('adaptiveAudio','Адаптация звука к скорости боя'))}
      ${section('play',tick('numbers','Числа урона и лечения')+tick('confirmFarm','Подтверждать включение автофарма')+
        tick('notices','Всплывающие уведомления')+tick('copy','Применять скопированные характеристики'))}
      ${section('saves',`<p>Прогресс сохраняется в этом браузере. Для переноса на другое устройство скачай JSON.</p>
        <div class="row">${btn('Экспорт JSON','export',busy(),'primary')}${btn('Импорт JSON','import',busy())}</div>
        <h3>Локальная резервная копия</h3><p id="snapshotInfo"></p>
        <div class="row"><button id="snapshotSave" ${busy()?'disabled':''}>Создать копию</button><button id="snapshotLoad" disabled>Восстановить</button></div>
        <h3>Текущий прогресс</h3><p>Победы · ${S.wins}　Поражения · ${S.loss}　Поимки · ${S.caught}　Слияния · ${S.fusions}　Боссы · ${S.bosses}</p>
        ${btn('Начать заново','reset',busy())}`)}
    </section>`;
    for(const button of view.querySelectorAll('[data-pref]'))button.onclick=()=>{
      tab=button.dataset.pref;
      for(const b of view.querySelectorAll('[data-pref]'))b.setAttribute('aria-pressed',String(tab===b.dataset.pref));
      for(const k of Object.keys(tabs))$('pref-'+k).hidden=k!==tab;
    };
    for(const field of view.querySelectorAll('[data-option]')){
      const key=field.dataset.option;
      const change=()=>{
        if(key==='copy'&&busy())return;
        if(field.type==='range'){
          S.settings[key]=+field.value/100;
          field.previousElementSibling.value=field.value+'%';
        }else S.settings[key]=field.type==='checkbox'?field.checked:typeof defaults[key]==='number'?+field.value:field.value;
        applyAppearance();RiftMedia.applyPreferences();save();
      };
      if(field.type==='range')field.oninput=change;else field.onchange=change;
    }
    $('sampleCue').onclick=async()=>{
      if(!S.settings.sound){toast('Сначала включи звук.');return;}
      const key=$('sampleChannel').value;
      if(await RiftMedia.unlock()){
        const voice=RiftMedia.sound(key,{gain:.55});
        if(!voice)toast('Образец недоступен. Проверь локальные материалы.');
        if(key==='wind'&&voice)setTimeout(()=>{try{voice.stop();}catch{}},2200);
      }
    };
    $('prefReset').onclick=()=>{
      if(!busy()&&confirm('Восстановить настройки по умолчанию? Прогресс сохранится.')){
        Object.assign(S.settings,defaults,{arena:'auto'});RiftMedia.applyPreferences();commit();
      }
    };
    $('prefFull').onclick=async()=>{
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
      catch{toast('Полноэкранный режим недоступен. Попробуй F11.');}
    };
    // A manual snapshot survives autosaves and is distinct from the rotating fallback.
    const manual=KEY+'-manual';
    function snapshot(){
      try{return parseSave(localStorage.getItem(manual));}catch{return null;}
    }
    const stored=snapshot();
    $('snapshotInfo').textContent=stored?'Бойцов · '+stored.units.length+'　Побед · '+stored.wins+'. Копия сохраняется до ручной замены.':'Копия ещё не создана. Автоматический резерв хранится отдельно.';
    $('snapshotLoad').disabled=busy()||!stored;
    $('snapshotSave').onclick=()=>{
      if(busy()||(snapshot()&&!confirm('Заменить резервную копию?')))return;
      try{localStorage.setItem(manual,JSON.stringify(S));render();}catch{toast('Нет места для копии. Экспортируй JSON.');}
    };
    $('snapshotLoad').onclick=()=>{
      const data=snapshot();
      if(busy()||!data||!confirm('Заменить текущий прогресс резервной копией?'))return;
      S=data;world=0;group=0;auto=false;event=null;last='';prepare();RiftMedia.applyPreferences();commit();
    };
  }
  function applyAppearance(){
    const cfg=S?.settings||{};
    $('gameShell').style.zoom=[90,110,120].includes(cfg.scale)?cfg.scale/100:'';
    document.body.classList.toggle('quiet',!!cfg.quiet);
    document.body.classList.toggle('no-hit-shake',cfg.shake===false);
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-action="auto"]:enabled')&&!auto&&S?.settings.confirmFarm&&!confirm('Начать автоматическое повторение боёв?'))e.stopPropagation();
  },true);
  return {archive,transfer,settings,applyAppearance};
})();
