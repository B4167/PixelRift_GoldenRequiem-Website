'use strict';
// A single source for the in-game guide and the printable offline booklet.
function riftChapters(about = false) {
  if (about) return [
    ['Замысел', 'Pixel Rift · Golden Requiem', 'Коллекционная RPG для одного игрока. Здесь можно собрать отряд из разных эпох JoJo и увидеть, как его способности работают вместе. Попробуй поставить рядом Джоске и Джотаро. Пока Star Platinum готовит серию ударов, Crazy Diamond может вернуть напарнику здоровье.'],
    ['История', 'От городских улиц к одному файлу', 'В ранней концепции тренер путешествовал по трёхмерному городу. В Godot испытали дуэль на улице Морио. Браузерная ветка выросла из Golden Requiem 1.3. Мы сохранили прямой запуск HTML и отделили расчёт боя от его показа.'],
    ['Сегодня', 'Alpha 0.1 · декабрь 2026', 'Сначала появились главное меню, DIO и Джотаро. Затем к ним присоединились бойцы Морио и четвёрка Stardust Crusaders. В этой версии собраны карта JoJo, лаборатория, единые настройки и справочник. Четыре экспериментальных бойца доступны только в лаборатории.'],
    ['Вселенные', 'Маршрут через разломы', 'Сейчас в центре разработки JoJo. На карте можно вернуться к знакомым противникам. В игре также есть ранние разделы Naruto и Dragon Ball. Baki и Invincible остаются идеями для будущих миров.'],
    ['Далее', 'До следующего мира', 'Планы команды — проверить баланс лаборатории, завершить путь JoJo и настроить прогрессию. Затем предстоят многофазные боссы, канонические встречи и испытания с ограничением состава. Сроки и награды ещё не определены.'],
    ['Авторы', 'Мастерская Pixel Rift', 'B4167 — замысел, художественное направление, подбор материалов и проверка игры. Codex — разработка и тестирование. Для подготовки использовались Gemini, Pillow, LibreSprite, FFmpeg и Playwright. Это независимый фанатский проект. Права на персонажей и оригинальные произведения принадлежат их владельцам.']
  ];
  return [
    ['Старт', 'Первый бой за три шага', '1. Выбери первого бойца. Джоске умеет лечить напарника, а в одиночку наносит дополнительный удар.\n2. На карте JoJo выбери встречу в Морио. Нажми «Начать бой» и оставь скорость ×1, чтобы разглядеть действия.\n3. После победы проверь инвентарь. Если выпал новый боец, добавь его в свободный слот. Повторять встречи можно сколько угодно.'],
    ['Отряд', 'Порядок имеет значение', 'Проверь состав справа перед боем. В отряд можно включать несколько экземпляров одного бойца. Для долгой серии полезны лечение и щиты. Если противник успевает применить ультимейт, попробуй контроль Коичи.'],
    ['Бой', 'От обычного удара до ультимейта', 'Бой идёт автоматически. Пассивка срабатывает при своём условии. Счётчик навыка зависит от личных действий бойца. За действие накапливается заряд ULT. При заполнении шкалы боец применяет ультимейт, если может действовать и остались цели. Ускорение ×1–×4 меняет темп показа.'],
    ['Состояния', 'Куда исчез урон?', 'Щит принимает урон до здоровья. Пробивание может обойти щит. Лечение восстанавливает потерянные ОЗ. Контроль лишает действия, а сопротивление может его сохранить. Горение и ловушки опасны и после попадания. В лаборатории проверь очищение Джоске против Абдула.'],
    ['Коллекция', 'Победы и варианты', 'У каждой встречи есть шанс пополнить коллекцию. Результат отдельного боя не гарантирует выпадение. Вариант определяет множитель базовых атаки и здоровья. Дробные значения округляются вниз.\n' + VARIANTS.map((v,i)=>v+' ×'+MULT[i]).join('  ·  ')],
    ['Слияние', 'Четыре экземпляра в один', 'После 20 побед слияние доступно даже в первом мире. Четыре одинаковых незащищённых экземпляра одного варианта дают один следующего. Защити ценных бойцов до автослияния. Искра Титан завершает цепочку.'],
    ['Перенос', 'Сохранить способности', 'Включи копирование характеристик, выбери двух разных бойцов и отметь атаку или здоровье. Сверь итоговые числа перед подтверждением. Источник остаётся у тебя, получатель сохраняет облик и способности.'],
    ['Прогресс', 'Миры и вознесение', 'Собери основной состав текущего мира для открытия следующего. Четвёрка лаборатории для этого не нужна. Вознесение открывает слот отряда после выполнения условий на экране. Эволюция меняет форму у поддерживаемых бойцов. Архивные формы сейчас недоступны.'],
    ['Автофарм', 'Повтор встреч', 'Включи автофарм на выбранной встрече, чтобы повторять бои. Перед правкой состава отключи повтор и закончи бой. Для работы оставь игру открытой. Особые режимы экспериментальны, награды ещё могут измениться.'],
    ['Лаборатория', 'Сравни две команды', 'Выбери от одного до четырёх бойцов с каждой стороны. Можно ставить дубликаты. Запусти автобой или проверь вручную отдельный навык и ультимейт. Тренировка не даёт наград и не меняет коллекцию. Ниже указаны базовые значения.'],
    ['Сохранения', 'Возьми коллекцию с собой', 'Игра хранит прогресс в браузере. До переноса HTML или очистки данных экспортируй сохранение в JSON через настройки. В новом месте импортируй файл. Внутренний снимок не заменяет отдельную копию. В приватном окне прогресс можно потерять после закрытия.']
  ];
}
function riftFighters() {
  return [...ACTIVE_JOJO,...PILLARS_PREVIEW].map(id=>{
    const {name,atk,hp,period}=DATA[id], [passive,trigger,skill,effect,ult,charge,finish]=CANON[id];
    return [id,name+(ACTIVE_JOJO.has(id)?'':' · лаборатория'),
      [atk+' ATK  ·  '+hp+' ОЗ', passive+' — '+trigger, skill+' (каждое '+period+'-е действие) — '+effect, ult+' ('+charge+' ULT) — '+finish].join('\n')];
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
    chapters.forEach(([label,title,body])=>{
      const button=document.createElement('button');
      button.textContent=label;
      const section=document.createElement('div');
      section.innerHTML=card([['Старт','Замысел'].includes(label)?'josuke':null,title,body]);
      if(label==='Лаборатория')section.insertAdjacentHTML('beforeend',riftFighters().map(card).join(''));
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
