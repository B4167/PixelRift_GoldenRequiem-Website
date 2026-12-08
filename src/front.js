'use strict';

window.RiftFront = (() => {
  const root = $('front');
  const menu = $('mainMenu');
  const settingsDialog = $('frontSettings');
  const prompt = $('frontPrompt');
  const play = $('bootStart');
  const returnButton = $('frontReturn');
  const fullscreen = $('frontFullscreen');
  const settingsStatus = $('frontSettingsStatus');
  const preferenceKey = 'pixel-rift-front-preferences';
  const menuMusic = createAudio('music.menu');
  menuMusic.loop = true;
  menuMusic.volume = 0;
  const menuCues = {
    click: createAudio('ui.menu-click'),
    confirm: createAudio('ui.menu-confirm')
  };
  const defaults = {
    sound: true, music: true, volume: .55, musicVolume: .22, ambient: false,
    quiet: matchMedia('(prefers-reduced-motion: reduce)').matches, fx: 'high'
  };
  let localPreferences = {};
  try { localPreferences = JSON.parse(localStorage.getItem(preferenceKey)) || {}; } catch {}
  let playing = false;
  let confirmAction;
  let menuAudioUnlocked = false;
  let musicFrame;
  let musicRevision = 0;
  let cueFrame;
  let activeCue;
  let cueRevision = 0;

  function createAudio(id) {
    const audio = new Audio();
    audio.preload = 'none';
    audio.src = RiftAssets.url(id);
    return audio;
  }

  function updateMenuMusic(immediate = false) {
    const revision = ++musicRevision;
    cancelAnimationFrame(musicFrame);
    const { sound, music, musicVolume } = preferences();
    const atMenu = root.dataset.screen === 'menu';
    const target = menuAudioUnlocked && atMenu && sound && music !== false && !document.hidden
      ? Math.min(1, Math.max(0, Number(musicVolume) || 0))
      : 0;
    if (document.hidden || (target === 0 && (immediate || menuMusic.paused))) {
      menuMusic.pause();
      menuMusic.volume = 0;
      return;
    }

    const from = menuMusic.volume;
    let started;
    const duration = target > from ? 850 : 240;
    function fade(now) {
      started ??= now;
      const progress = Math.min(1, (now - started) / duration);
      menuMusic.volume = from + (target - from) * progress;
      if (progress < 1) musicFrame = requestAnimationFrame(fade);
      else if (target === 0) menuMusic.pause();
    }
    if (target > 0) {
      menuMusic.play().then(() => {
        if (revision === musicRevision) musicFrame = requestAnimationFrame(fade);
      }).catch(() => {});
    } else {
      musicFrame = requestAnimationFrame(fade);
    }
  }

  function unlockMenuAudio(event) {
    if (!event.isTrusted || root.dataset.screen !== 'menu') return;
    if (event.type === 'keydown' && !['Enter', ' ', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Tab'].includes(event.key)) return;
    if (!menuAudioUnlocked || menuMusic.paused) {
      menuAudioUnlocked = true;
      updateMenuMusic();
    }
  }

  function playMenuCue(event) {
    const button = event.target.closest('button:not(:disabled)');
    if (!event.isTrusted || !button || !preferences().sound) return;
    const kind = button.matches('#bootStart, #frontPromptAccept:not(.front-info-action), #frontResume') ? 'confirm' : 'click';
    const cue = menuCues[kind];
    const volume = Number(preferences().volume);
    if (!(volume > 0)) return;
    stopMenuCue();
    activeCue = cue;
    const revision = cueRevision;
    const level = Math.min(1, volume) * .46;
    cue.volume = level;
    cue.currentTime = 0;
    // Match Godot's short playback envelope while leaving the source clip intact.
    const hold = .13;
    const end = .26;
    function fadeCue() {
      if (cue.paused || cue.currentTime >= end) {
        stopMenuCue();
        return;
      }
      cue.volume = level * Math.min(1, (end - cue.currentTime) / (end - hold));
      cueFrame = requestAnimationFrame(fadeCue);
    }
    cue.play().then(() => {
      if (revision === cueRevision) cueFrame = requestAnimationFrame(fadeCue);
    }).catch(() => {});
  }

  function stopMenuCue() {
    cueRevision++;
    cancelAnimationFrame(cueFrame);
    activeCue?.pause();
    activeCue = null;
  }

  function preferences() {
    return { ...defaults, ...(S?.settings ?? localPreferences) };
  }

  function storeLocalPreferences(values) {
    localPreferences = Object.fromEntries(Object.keys(defaults).map(key => [key, values[key]]));
    try { localStorage.setItem(preferenceKey, JSON.stringify(localPreferences)); } catch {}
  }

  function updateMotion() {
    root.dataset.static = String(preferences().quiet);
  }

  function show(screen) {
    playing = screen === 'game';
    root.dataset.screen = screen;
    root.hidden = playing;
    $('gameShell').inert = !playing;
    document.body.classList.toggle('rift-session', playing);
    $('boot').hidden = screen !== 'loading';
    menu.hidden = screen !== 'menu';
    $('frontEnded').hidden = screen !== 'ended';
    updateMotion();
    updateMenuMusic(screen === 'ended');
    if (screen === 'menu') play.focus({ preventScroll: true });
    if (screen === 'ended') $('frontResume').focus();
  }

  function enterGame() {
    show('game');
    RiftMedia.setSessionActive(true);
    window.scrollTo(0, 0);
    const first = $('view').querySelector('[data-action^="starter:"], [data-action="start"]');
    (first && !first.disabled ? first : returnButton).focus({ preventScroll: true });
  }

  function returnToMenu() {
    if (busy() || RiftMedia.queueRunning) {
      toast('Остановите автофарм и дождитесь завершения текущего боя.');
      return;
    }
    if (S) save();
    show('menu');
    RiftMedia.setSessionActive(false);
    window.scrollTo(0, 0);
  }

  function ask(title, text, label, action) {
    $('frontPromptTitle').textContent = title;
    $('frontPromptText').textContent = text;
    $('frontPromptAccept').textContent = label;
    confirmAction = action;
    $('frontPromptAccept').classList.toggle('front-info-action', !action);
    prompt.showModal();
    $('frontPromptClose').focus();
  }

  function updateFullscreenLabel() {
    fullscreen.textContent = document.fullscreenElement ? 'Выйти из полноэкранного режима' : 'На весь экран';
  }

  function openSettings() {
    const current = preferences();
    for (const field of settingsDialog.querySelectorAll('[name]')) {
      const value = current[field.name];
      if (field.type === 'checkbox') field.checked = value;
      else if (field.type === 'range') {
        field.value = Math.round(value * 100);
        settingsDialog.querySelector(`output[for="${field.id}"]`).value = field.value + '%';
      } else field.value = value;
    }
    settingsStatus.hidden = true;
    updateFullscreenLabel();
    settingsDialog.showModal();
  }

  function changeOption({ target: field }) {
    if (!Object.hasOwn(defaults, field.name)) return;
    let value = field.value;
    if (field.type === 'checkbox') value = field.checked;
    if (field.type === 'range') {
      value = Number(field.value) / 100;
      settingsDialog.querySelector(`output[for="${field.id}"]`).value = field.value + '%';
    }
    if (S) {
      S.settings[field.name] = value;
      document.body.classList.toggle('quiet', S.settings.quiet);
      save();
    } else {
      storeLocalPreferences({ ...preferences(), [field.name]: value });
    }
    updateMotion();
    RiftMedia.applyPreferences();
    updateMenuMusic();
  }

  function renderProgress({ completed, total }) {
    $('bootBar').max = Math.max(1, total);
    $('bootBar').value = completed;
    $('bootPercent').textContent = Math.floor(total ? completed / total * 100 : 0) + '%';
    // Announce the loading phase rather than flooding assistive tech on every file.
    const status = $('bootStatus');
    const loading = 'Загрузка ресурсов';
    if (completed > 0 && status.textContent !== loading) status.textContent = loading;
  }

  function loadArtwork() {
    const image = new Image();
    image.alt = '';
    image.decoding = 'async';
    const fallback = new URL(RiftAssets.entries['background.front'].file, document.baseURI).href;
    image.addEventListener('error', () => {
      if (image.src !== fallback) image.src = fallback;
      else image.remove();
    });
    image.src = RiftAssets.url('background.front');
    $('frontArt').append(image);
  }

  root.addEventListener('click', event => {
    const close = event.target.closest('[data-front-close]');
    if (close) close.closest('dialog').close();
  });
  root.addEventListener('click', unlockMenuAudio, true);
  root.addEventListener('keydown', unlockMenuAudio, true);
  root.addEventListener('click', playMenuCue, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopMenuCue();
    updateMenuMusic();
  });
  menu.querySelector('.front-nav').addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const buttons = [...menu.querySelectorAll('button')];
    const current = buttons.indexOf(document.activeElement);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[index].focus();
  });

  play.addEventListener('click', enterGame);
  $('frontNew').addEventListener('click', () => ask('Начать новую игру?',
    S ? 'Текущее сохранение и его резервная копия будут удалены.' : 'Сначала выберите бойца для своего отряда.',
    'Начать', () => {
      if (S) {
        storeLocalPreferences(preferences());
        action('reset', true);
      }
      enterGame();
    }));
  $('frontExit').addEventListener('click', () => ask('Завершить сессию?',
    'Прогресс сохранится. После завершения можно закрыть вкладку.', 'Завершить', () => {
      if (S) save();
      show('ended');
      RiftMedia.setSessionActive(false);
    }));
  $('frontResume').addEventListener('click', () => show('menu'));
  $('frontOptions').addEventListener('click', openSettings);
  $('frontAbout').addEventListener('click', () => ask('Об игре',
    'Pixel Anime Auto Battler — одиночная коллекционная RPG с автоматическими боями. Браузерная версия основана на Pixel Rift: Golden Requiem и работает офлайн.',
    'Готово', null));
  $('frontPromptAccept').addEventListener('click', () => {
    const accept = confirmAction;
    prompt.close();
    accept?.();
  });
  returnButton.addEventListener('click', returnToMenu);
  settingsDialog.addEventListener('input', changeOption);
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen();
      else throw new Error('Fullscreen unavailable');
      settingsStatus.hidden = true;
    } catch {
      settingsStatus.textContent = 'Полноэкранный режим недоступен. Попробуйте F11.';
      settingsStatus.hidden = false;
    }
  });
  document.addEventListener('fullscreenchange', updateFullscreenLabel);

  const media = window.RiftMedia;
  if (!media) {
    $('bootStatus').textContent = 'Игра не загрузилась. Переоткройте index.html.';
    return { preferences, get playing() { return playing; } };
  }
  loadArtwork();
  document.fonts.add(new FontFace('Audex', `url("${RiftAssets.url('font.audex')}")`, { display: 'swap' }));
  show('loading');
  document.addEventListener('rift:load-progress', event => renderProgress(event.detail));
  renderProgress(media.loadProgress);
  media.ready.then(() => {
    play.disabled = false;
    show('menu');
  }).catch(() => {
    $('bootStatus').textContent = 'Загрузка прервана. Переоткройте index.html.';
  });

  return { preferences, get playing() { return playing; } };
})();
