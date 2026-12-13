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
        if(!askConfirm((cmd==='copy'?'Скопировать характеристики?':'Восстановить исходные характеристики '+DATA[target.id].name+'?')+'\n'+summary))e.stopPropagation();
        else pendingTransfer={a:owned($('source').value),b:target,atk:$('copyAtk').checked,hp:$('copyHp').checked};
      };
    }
    draw();
  }

  let tab='video';
  let sample;
  function stopSample(){
    try{sample?.stop();}catch{}
    sample=null;
  }
  const askConfirm=message=>confirm(RiftI18n.translate(message));
  function settings(view,initialTab){
    const menu=view.id==='frontSettings';
    const cfg={...RiftFront.preferences(),language:RiftI18n.language},defaults=RiftFront.defaults;
    const progress=S&&!RiftFront.demo;
    const idOf=id=>menu?'front-'+id:id;
    const field=id=>view.querySelector('#'+idOf(id));
    const choose=(key,title,id,values)=>`<label>${title}<select data-option="${key}" id="${idOf(id)}">${values.map(([value,text])=>`<option value="${value}" ${cfg[key]===value?'selected':''}>${text}</option>`).join('')}</select></label>`;
    const tick=(key,title,id=key,hint='')=>`<label><span>${title}${hint?`<small>${hint}</small>`:''}</span><input type="checkbox" id="${idOf(id)}" data-option="${key}" ${cfg[key]?'checked':''} ${key==='copy'&&busy()?'disabled':''}></label>`;
    const level=(key,title,id=key)=>{
      const pct=Math.max(0,Math.min(100,Math.round(Number(cfg[key])*100)||0));
      return `<label class="pref-level">${title}<output for="${idOf(id)}">${pct}%</output><input type="range" id="${idOf(id)}" style="--pct:${pct}%" data-option="${key}" value="${pct}" min="0" max="100"></label>`;
    };
    const tabs={audio:'Звук',video:'Графика',play:'Игровой процесс',ui:'Интерфейс',saves:'Сохранения'};
    let selected=initialTab||(menu?'audio':tab);
    const section=(key,title,content)=>`<section class="panel settings-pane" id="${idOf('pref-'+key)}" ${key===selected?'':'hidden'}><h2>${title}</h2>${content}</section>`;
    const saves=progress?`<p>Прогресс сохраняется в этом браузере. Для переноса на другое устройство скачай JSON.</p>
        <div class="row">${btn('Экспорт JSON','export',busy(),'primary')}${btn('Импорт JSON','import',busy())}</div>
        <h3>Локальная резервная копия</h3><p id="${idOf('snapshotInfo')}"></p>
        <div class="row"><button id="${idOf('snapshotSave')}" ${busy()?'disabled':''}>Создать копию</button><button id="${idOf('snapshotLoad')}" disabled>Восстановить</button></div>
        <h3>Текущий прогресс</h3><p>Победы · ${S.wins}　Поражения · ${S.loss}　Поимки · ${S.caught}　Слияния · ${S.fusions}　Боссы · ${S.bosses}</p>
        ${btn('Начать заново','reset',busy())}`:`<p>${RiftFront.demo?'Тренировка не изменяет прогресс.':'После выбора первого бойца здесь появятся экспорт, импорт и резервная копия. Настройки уже сохраняются в браузере.'}</p>`;
    view.innerHTML=`<section class="game-settings">
      <div class="pref-head"><div><small>PIXEL RIFT　/　ALPHA 0.2</small><h1 ${menu?'id="frontSettingsTitle"':''}>Настройки</h1></div>
      <button id="${idOf('prefReset')}" ${busy()?'disabled':''} title="Сбросить параметры всех вкладок, сохранив прогресс">↺ По умолчанию</button>
      ${menu?'<button class="front-close" type="button" data-front-close aria-label="Закрыть">×</button>':''}</div>
      <div class="pref-nav">${Object.entries(tabs).map(([k,n])=>`<button aria-controls="${idOf('pref-'+k)}" aria-pressed="${selected===k}" data-pref="${k}">${n}</button>`).join('')}</div>
      ${section('audio','Аудиомикшер',`<div class="row"><button ${menu?'data-sound':'data-action="setting:sound"'} aria-pressed="${cfg.sound}">Звук · ${cfg.sound?'ВКЛ':'ВЫКЛ'}</button>
        <select id="${idOf('sampleChannel')}" aria-label="Образец звука"><option value="shield">Бой</option><option value="click">Интерфейс</option><option value="wind">Окружение</option><option value="jotaro-ora">Реплика</option></select><button id="${idOf('sampleCue')}">▷ Проверить звук</button></div>`+
        level('master','Общая громкость')+tick('music','Музыка','musicOn')+level('musicVolume','Громкость музыки')+
        level('volume','Все эффекты и голоса','mediaVolume')+level('voiceLevel','Голоса персонажей')+level('battleLevel','Боевые эффекты')+level('uiLevel','Звуки интерфейса')+
        tick('ambient','Звуки окружения','ambienceSetting','На арене слышны ветер и птицы.')+level('ambientLevel','Атмосфера')+tick('adaptiveAudio','Адаптивный звук','adaptiveAudio','На высоких скоростях повторяющиеся звуки звучат реже.'))}
      ${section('video','Изображение и движение',choose('fx','Боевые эффекты','fxQuality',[['high','Полные'],['low','Упрощённые']])+
        choose('air','Окружение','airMotion',[['full','Динамичное'],['low','Статичное'],['off','Выкл.']])+
        level('particles','Интенсивность частиц')+tick('shake','Сотрясение при ударе')+tick('flashes','Вспышки попаданий')+
        tick('quiet','Уменьшить движение')+
        choose('fps','Частота отрисовки эффектов','prefFps',[[0,'Без ограничения'],[60,'60 FPS'],[30,'30 FPS']])+
        `<div class="row"><button id="${idOf('prefFull')}">${document.fullscreenElement?'Выйти из полноэкранного режима':'На весь экран'}</button></div>`)}
      ${section('play','Правила отряда',tick('confirmFarm','Подтверждать включение автофарма','confirmFarm','Спрашивать перед запуском серии автоматических боёв.')+
        tick('copy','Применять скопированные характеристики','copy','Можно отключить без потери перенесённых значений.'))}
      ${section('ui','Игровой интерфейс',choose('language','Язык игры','prefLanguage',[['ru','RU · Русский'],['en','EN · English']])+choose('scale','Масштаб в игре','prefScale',[90,100,110,120].map(v=>[v,v+'%']))+
        tick('numbers','Числа урона и лечения')+tick('notices','Всплывающие уведомления'))}
      ${section('saves','Данные игрока',saves)}
      <div class="pref-status" role="status"></div>
    </section>`;
    const notify=msg=>view.querySelector('.pref-status').textContent=msg;
    if(menu){
      const sound=view.querySelector('[data-sound]');
      sound.onclick=()=>{
        const on=!RiftFront.preferences().sound;
        RiftFront.updatePreferences({sound:on});
        sound.setAttribute('aria-pressed',String(on));
        sound.textContent='Звук · '+(on?'ВКЛ':'ВЫКЛ');
      };
      for(const b of view.querySelectorAll('[data-action]'))b.onclick=()=>view.close();
      view.onclose=stopSample;
    }
    for(const button of view.querySelectorAll('[data-pref]'))button.onclick=()=>{
      selected=button.dataset.pref;
      if(!menu)tab=selected;
      stopSample();notify('');
      for(const b of view.querySelectorAll('[data-pref]'))b.setAttribute('aria-pressed',String(selected===b.dataset.pref));
      for(const k of Object.keys(tabs))field('pref-'+k).hidden=k!==selected;
    };
    for(const control of view.querySelectorAll('[data-option]')){
      const key=control.dataset.option;
      const change=()=>{
        if(key==='copy'&&busy())return;
        let value=control.type==='checkbox'?control.checked:typeof defaults[key]==='number'?+control.value:control.value;
        if(control.type==='range'){
          value/=100;
          control.previousElementSibling.value=control.value+'%';
          control.style.setProperty('--pct',control.value+'%');
        }
        RiftFront.updatePreferences({[key]:value});
      };
      if(control.type==='range')control.oninput=change;else control.onchange=change;
    }
    field('sampleCue').onclick=async()=>{
      stopSample();notify('');
      if(!RiftFront.preferences().sound){notify('Сначала включи звук.');return;}
      const key=field('sampleChannel').value;
      if(await RiftMedia.unlock()){
        if(!field('sampleCue')||menu&&!view.open||selected!=='audio')return;
        const voice=RiftMedia.sound(key,{gain:.55,preview:true});
        sample=voice;
        if(!voice)notify('Образец недоступен. Проверь локальные материалы.');
        if(key==='wind'&&voice)setTimeout(()=>{if(sample===voice)stopSample();},2200);
      }else notify('Браузер заблокировал звук.');
    };
    field('prefReset').onclick=()=>{
      if(!busy()&&confirm('Восстановить настройки по умолчанию? Прогресс сохранится.')){
        RiftFront.updatePreferences({...defaults,arena:'auto'});
        if(menu)settings(view,selected);else render();
      }
    };
    field('prefFull').onclick=async()=>{
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
      catch{notify('Полноэкранный режим недоступен. Попробуй F11.');}
    };
    if(!progress)return;

    // A manual snapshot survives autosaves and is distinct from the rotating fallback.
    const manual=KEY+'-manual';
    function snapshot(){
      try{return parseSave(localStorage.getItem(manual));}catch{return null;}
    }
    const stored=snapshot();
    field('snapshotInfo').textContent=stored?'Бойцов · '+stored.units.length+'　Побед · '+stored.wins+'. Копия сохраняется до ручной замены.':'Копия ещё не создана. Автоматический резерв хранится отдельно.';
    field('snapshotLoad').disabled=busy()||!stored;
    field('snapshotSave').onclick=()=>{
      if(busy()||(snapshot()&&!askConfirm('Заменить резервную копию?')))return;
      try{localStorage.setItem(manual,JSON.stringify(S));if(menu)settings(view,selected);else render();}catch{notify('Нет места для копии. Экспортируй JSON.');}
    };
    field('snapshotLoad').onclick=()=>{
      const data=snapshot();
      if(busy()||!data||!askConfirm('Заменить текущий прогресс резервной копией?'))return;
      if(menu)view.close();
      S=data;world=0;group=0;auto=false;event=null;last='';prepare();RiftMedia.applyPreferences();commit();
    };
  }
  document.addEventListener('fullscreenchange',()=>{
    for(const button of document.querySelectorAll('#prefFull,#front-prefFull'))button.textContent=document.fullscreenElement?'Выйти из полноэкранного режима':'На весь экран';
  });
  function applyAppearance(){
    const cfg=window.RiftFront?.preferences()||S?.settings||{};
    $('gameShell').style.zoom=[90,110,120].includes(cfg.scale)?cfg.scale/100:'';
    document.body.classList.toggle('quiet',!!cfg.quiet);
    document.body.classList.toggle('no-hit-shake',cfg.shake===false);
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-action="auto"]:enabled')&&!auto&&S?.settings.confirmFarm&&!askConfirm('Начать автоматическое повторение боёв?'))e.stopPropagation();
  },true);
  return {archive,transfer,settings,applyAppearance};
})();
