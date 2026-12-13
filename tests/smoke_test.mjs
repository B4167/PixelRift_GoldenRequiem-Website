// Pixel Rift — Windows smoke test.
// Node.js + already installed Chrome via DevTools Protocol. No npm dependencies.
// Usage:  node tests/smoke_test.mjs [index.html or http URL] [artifacts-dir] [port]
// Defaults: index.html in project root, tests/artifacts/smoke, port 9333.
// A fresh temporary browser profile is used, so real game saves are never touched.
// PowerShell: $env:RIFT_AUDIO_SIGNAL='1'; node tests/smoke_test.mjs index.local.html
// Opt-in PCM capture measures actual tab output, including native file audio.
// Both soundtracks are audible. Legacy effects still require their local originals.
import { writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { simulateJojoBalance, balanceMarkdown } from './jojo_balance.mjs';
import { spawn } from 'node:child_process';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const entry = process.argv[2] || projectRoot + '/index.html';
const isHttp = /^https?:\/\//i.test(entry);
if (!isHttp && !existsSync(resolve(entry))) { console.error('index.html not found:', entry); process.exit(2); }
const url = isHttp ? new URL(entry).href : pathToFileURL(resolve(entry)).href;
const outDir = resolve(process.argv[3] || projectRoot + '/tests/artifacts/smoke');
const port = Number(process.argv[4] || 9333);
// A previous run may still hold the profile; retry briefly, then reuse the folder.
for (let attempt = 0; attempt < 10; attempt++) {
  try { rmSync(outDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); break; } catch (e) { await new Promise(r => setTimeout(r, 400)); }
}
mkdirSync(outDir, { recursive: true });
// Fresh throwaway profile in the OS temp folder — never the user's real browser data.
const profileDir = resolve(tmpdir(), 'pixelrift-smoke-' + port + '-' + Date.now()).replace(/\\/g, '/');

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
].filter(Boolean);
const chromePath = chromeCandidates.find(p => existsSync(p));
if (!chromePath) { console.error('Chrome/Edge not found. Set CHROME_PATH.'); process.exit(2); }

const child = spawn(chromePath, [
  '--headless=new',
  ...(process.env.RIFT_AUDIO_SIGNAL ? ['--auto-accept-this-tab-capture', '--enable-usermedia-screen-capturing'] : []),
  '--remote-debugging-port=' + port,
  '--user-data-dir=' + profileDir,
  '--no-first-run',
  '--no-default-browser-check',
  '--window-size=1500,1000',
  'about:blank'
], { stdio: 'ignore' });

let finished = false;
function cleanupProfile() {
  try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); } catch (e) {}
}
function shutdown(code) {
  if (finished) return;
  finished = true;
  cleanupProfile();
  try { child.kill(); } catch (e) {}
  setTimeout(() => process.exit(code), 300);
}
process.on('uncaughtException', e => { console.error('FATAL', String(e)); shutdown(1); });
process.on('unhandledRejection', e => { console.error('FATAL', String(e)); shutdown(1); });
process.on('exit', cleanupProfile);

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function findPageTarget() {
  for (let i = 0; i < 150; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      const page = list.find(t => t.type === 'page');
      if (page) return page;
    } catch (e) {}
    await sleep(200);
  }
  throw new Error('devtools target not found (is another test running on port ' + port + '?)');
}

const pageTarget = await findPageTarget();
const socket = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((res, rej) => { socket.onopen = res; socket.onerror = rej; });

let nextId = 1;
const pending = new Map();
const consoleErrors = [];
const consoleWarnings = [];
const exceptions = [];
const requests = new Map();
const failedRequests = [];

socket.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const p = pending.get(msg.id); pending.delete(msg.id);
    if (msg.error) p.reject(new Error(JSON.stringify(msg.error))); else p.resolve(msg.result);
    return;
  }
  if (msg.method === 'Network.requestWillBeSent') requests.set(msg.params.requestId, msg.params.request.url);
  if (msg.method === 'Network.loadingFailed') failedRequests.push({url: requests.get(msg.params.requestId), error: msg.params.errorText});
  if (msg.method === 'Runtime.consoleAPICalled') {
    const text = (msg.params.args || []).map(a => a.value !== undefined ? String(a.value) : (a.description || a.type)).join(' ');
    if (msg.params.type === 'error') consoleErrors.push(text.slice(0, 300));
    else if (msg.params.type === 'warning') consoleWarnings.push(text.slice(0, 300));
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    exceptions.push((d.exception && d.exception.description ? d.exception.description : d.text || '').slice(0, 400));
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    consoleErrors.push(('[' + msg.params.entry.source + '] ' + msg.params.entry.text).slice(0, 300));
  }
};

function send(method, params) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params: params || {} }));
  });
}

await send('Runtime.enable');
await send('Page.enable');
await send('Log.enable');
await send('Network.enable');

async function evalJs(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    throw new Error('eval failed: ' + (d.exception && d.exception.description ? d.exception.description : d.text));
  }
  return r.result.value;
}

async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  writeFileSync(outDir + '/' + name + '.png', Buffer.from(r.data, 'base64'));
}

async function click(selector) {
  const box = await evalJs(`(() => {
    const rect = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return {x: rect.x + rect.width / 2, y: rect.y + rect.height / 2};
  })()`);
  await send('Input.dispatchMouseEvent', {type: 'mousePressed', button: 'left', clickCount: 1, ...box});
  await send('Input.dispatchMouseEvent', {type: 'mouseReleased', button: 'left', clickCount: 1, ...box});
}

async function key(key) {
  const code = {ArrowDown: 40, Escape: 27, Enter: 13}[key];
  await send('Input.dispatchKeyEvent', {type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', key, code: key, windowsVirtualKeyCode: code, ...(key === 'Enter' ? {text: '\r'} : {})});
  await send('Input.dispatchKeyEvent', {type: 'keyUp', key, code: key, windowsVirtualKeyCode: code});
}

async function waitFor(expr, timeoutMs, label) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try { if (await evalJs(expr)) return true; } catch (e) {}
    await sleep(250);
  }
  throw new Error('timeout waiting for ' + label);
}

const report = { url, steps: {}, consoleErrors, consoleWarnings, exceptions, failedRequests };

await send('Emulation.setDeviceMetricsOverride', {width:1600,height:900,deviceScaleFactor:1,mobile:false});
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.testAudio = [];
  window.Audio = new Proxy(Audio, {
    construct(target, args) {
      const audio = Reflect.construct(target, args);
      testAudio.push(audio);
      return audio;
    }
  });
` });
const foreground = await send('Target.createTarget', {url:'about:blank'});
await send('Page.navigate', { url });
await waitFor('document.readyState === "complete"', 30000, 'document load');
report.steps.documentLoaded = true;
await waitFor('document.hidden && document.getElementById("bootBar").position === 1', 30000, 'background boot complete');
report.steps.hiddenBoot = true;
await send('Target.closeTarget', {targetId:foreground.targetId});
await send('Page.bringToFront');
await waitFor('!document.hidden', 5000, 'foreground');
if (process.env.RIFT_AUDIO_SIGNAL) {
  report.capture = await send('Runtime.evaluate', {userGesture: true, awaitPromise: true, returnByValue: true, expression: "(async()=>{ try { window.__capture = await navigator.mediaDevices.getDisplayMedia({video:true,audio:true,preferCurrentTab:true}); return __capture.getTracks().map(t=>({kind:t.kind,label:t.label})); } catch(e) { return String(e); } })()"});
  console.log('AUDIO CAPTURE', JSON.stringify(report.capture));
}

// 1. Loading screen reaches the enabled entry button.
await waitFor('!!(window.RiftMedia && document.getElementById("bootStart") && !document.getElementById("bootStart").disabled)', 60000, 'boot complete');
report.steps.bootComplete = true;
await waitFor('!document.querySelector("#languageGate").hidden',5000,'explicit first launch');
await click('[data-lang="en"]');
await click('#gateContinue');
report.steps.localization=await evalJs(`document.documentElement.lang==='en' &&
  document.querySelector('#frontNew').textContent==='New Game' &&
  !RiftI18n.validate().length && !RiftI18n.missing.size &&
  RiftI18n.number(12345)==='12,345' && RiftI18n.translate('21 осколок')==='21 shards'`);
await evalJs("RiftFront.updatePreferences({language:'ru'})");
await sleep(100);
report.media = await evalJs('RiftMedia.ready');
report.title = await evalJs('document.title');
await sleep(300);
await shot('01-menu');
report.steps.menuAppeared = await evalJs(`!document.getElementById("mainMenu").hidden &&
  document.getElementById("boot").hidden && document.getElementById("bootBar").position === 1 &&
  document.getElementById("gameShell").inert && RiftMedia.music.paused`);
const menuPlayer = 'testAudio.find(a => a.loop && a !== RiftMedia.music)';
await evalJs(`(() => {
  const tracks = [${menuPlayer}, RiftMedia.music];
  window.musicOverlap = false;
  for (const track of tracks) track.addEventListener('play', () => {
    if (tracks.every(audio => !audio.paused)) window.musicOverlap = true;
  });
})()`);
report.steps.menuAudioInitiallyPaused = await evalJs(menuPlayer + '.paused');
await key('ArrowDown');
report.steps.keyboard = await evalJs("document.activeElement.id === 'frontNew'");
await key('Enter');
report.steps.confirmBeforeStart = await evalJs("document.getElementById('frontPrompt').open && !S");
await key('Escape');
await click('#frontOptions');
await sleep(220);
report.steps.options = await evalJs("document.getElementById('frontSettings').open");
await waitFor(menuPlayer + '.currentTime > 0.1 && ' + menuPlayer + '.volume > 0', 6000, 'menu music after interaction');
report.steps.menuAudioStarted = true;
await shot('02-settings');
await key('Escape');

// 2. Enter the game with a mouse click and check music and graphics.
await click('#bootStart');
await sleep(900);
report.steps.menuAudioStopped = await evalJs(menuPlayer + '.paused');
report.music = await evalJs('({paused: RiftMedia.music.paused, readyState: RiftMedia.music.readyState, hasSrc: !!RiftMedia.music.currentSrc})');
report.ui = await evalJs('({nav: document.querySelectorAll("#nav > *").length, view: document.querySelectorAll("#view > *").length, squad: document.querySelectorAll("#squad > *").length, hud: document.querySelectorAll("#hud > *").length, worlds: document.querySelectorAll("#worlds > *").length})');
// Starter cards must use the approved decoded bodies already on the first frame.
report.graphicsPass = await evalJs(`(async () => {
  const slots = [...document.querySelectorAll('#view [data-character]')];
  const failedImages = [...RiftMedia.failed];
  for (const slot of slots) {
    const id = slot.dataset.character;
    const art = RiftMedia.images.get('visual.'+id+'.body');
    if (!art && slot.matches('.sprite-placeholder')) continue;
    if (slot instanceof HTMLImageElement) await slot.decode().catch(() => {});
    if (!art || slot.src !== art.src || !slot.naturalWidth) failedImages.push(id);
  }
  return { slots:slots.length, legacy:!!document.querySelector('[data-art],.stand-ghost'), failedImages };
})()`);
await shot('03-entry');

// 5. Starter pick -> battle -> result.
report.steps.hasStarterButton = await evalJs('!!document.querySelector("[data-action=\\"starter:josuke\\"]")');
if (report.steps.hasStarterButton) {
  await evalJs('document.querySelector("[data-action=\\"starter:josuke\\"]").click()');
  await sleep(400);
  await shot('03-starter');
  if (process.env.RIFT_UI_REVIEW) {
    const { reviewInterface } = await import('./ui_review.mjs');
    report.uiIssues = await reviewInterface({ send, evalJs, sleep, shot });
    console.log('UI REVIEW', JSON.stringify(report.uiIssues));
  }
  report.steps.hasStartButton = await evalJs('!!document.querySelector("[data-action=\\"start\\"]")');
  if (report.steps.hasStartButton) {
    await evalJs('speed = 4; render()');
    await evalJs('document.querySelector("[data-action=\\"start\\"]").click()');
    await waitFor('B && !RiftMedia.music.paused && RiftMedia.music.volume > 0 && RiftMedia.music.volume < S.settings.musicVolume * .7', 3000, 'music ducks during battle');
    report.steps.battleMusicDucks = true;
    await waitFor('!B && S.wins + S.loss > 0', 40000, 'battle finish');
    report.battle = await evalJs('({wins: S.wins, loss: S.loss, valid: valid(S), units: S.units.length, team: S.team.length})');
    report.steps.battleCompleted = true;
    await sleep(400);
    await shot('04-battle-result');
  }
}

report.winSoundDisabled = await evalJs('(() => { const before = RiftMedia.stats.played; tone("win"); tone("win"); return RiftMedia.stats.played === before; })()');
report.storage = await evalJs('(() => { try { const k = Object.keys(localStorage); return { keys: k, size: k.reduce((a, key) => a + (localStorage.getItem(key) || "").length, 0) }; } catch (e) { return { error: String(e) }; } })()');

// Optional real tab-output PCM regression check (not media element readyState).
if (process.env.RIFT_AUDIO_SIGNAL) {
  report.audioSignal = await evalJs(`(async () => {
    if (!window.__capture || !__capture.getAudioTracks().length) throw Error('No captured tab audio');
    const ctx = new AudioContext(); await ctx.resume();
    const input = ctx.createMediaStreamSource(__capture), meter = ctx.createAnalyser();
    meter.fftSize = 2048; input.connect(meter);
    const zero = ctx.createGain(); zero.gain.value = 0; meter.connect(zero); zero.connect(ctx.destination);
    async function sample(ms=1000) {
      const data=new Float32Array(meter.fftSize);let peak=0,sum=0,count=0;
      const end=performance.now()+ms;
      while(performance.now()<end){meter.getFloatTimeDomainData(data);for(const x of data){peak=Math.max(peak,Math.abs(x));sum+=x*x;count++;}await new Promise(r=>setTimeout(r,15));}
      return {peak,rms:Math.sqrt(sum/count)};
    }
    S.settings.sound=true;S.settings.music=true;S.settings.volume=.55;S.settings.musicVolume=.22;
    RiftMedia.music.currentTime=8;
    page='inventory';render();
    await new Promise(r=>setTimeout(r,350));
    const inventory=await sample(500);
    page='settings';render();
    const music=await sample(1500);
    const musicControl=document.getElementById('musicVolume');musicControl.value=0;musicControl.dispatchEvent(new Event('input'));
    await new Promise(r=>setTimeout(r,800));const musicZero=await sample(400);
    musicControl.value=22;musicControl.dispatchEvent(new Event('input'));const musicRestored=await sample();
    document.getElementById('musicOn').click();await new Promise(r=>setTimeout(r,800));
    const silence=await sample(300);
    RiftMedia.sound('click',{gain:1,loop:true});const ui=await sample();
    page='settings';render();document.querySelector('[data-action="setting:sound"]').click();await new Promise(r=>setTimeout(r,600));
    const muted=await sample(400);S.settings.sound=true;
    RiftMedia.sound('punch1',{gain:1,loop:true});const battle=await sample();
    const volumeControl=document.getElementById('mediaVolume');volumeControl.value=0;volumeControl.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,400));const volumeZero=await sample(400);
    volumeControl.value=55;volumeControl.dispatchEvent(new Event('input'));const volumeRestored=await sample();
    document.querySelector('[data-action="setting:sound"]').click();
    const clickSrc=RIFT_PACK.audio.click.src;
    const nonSilentEffects=!clickSrc.includes('silence.wav')&&!clickSrc.startsWith('data:audio/wav')&&!clickSrc.startsWith('data:audio/x-wav');
    const musicOk=[music,musicRestored,inventory].every(m=>m.peak>0.0001)&&musicZero.peak<0.0001&&silence.peak<0.0001;
    const effectsOk=[ui,battle,volumeRestored].every(m=>nonSilentEffects ? m.peak>0.0001 : m.peak<0.0001)&&muted.peak<0.0001&&volumeZero.peak<0.0001;
    S.settings.sound=true;S.settings.music=true;RiftFront.syncMusic();
    __capture.getTracks().forEach(t=>t.stop());await ctx.close();
    return {inventory,music,musicZero,musicRestored,silence,ui,battle,muted,volumeZero,volumeRestored,nonSilentEffects,ok:musicOk&&effectsOk};
  })()`);
  console.log('PCM SIGNAL', JSON.stringify(report.audioSignal));
}

// Navigation and save regression in the test profile after the original battle checks.
await click('#frontReturn');
await waitFor('RiftMedia.music.paused && !' + menuPlayer + '.paused', 5000, 'return to menu music');
report.steps.menuReturn = await evalJs("!RiftFront.playing && !document.getElementById('mainMenu').hidden && RiftMedia.music.paused");
report.steps.noMusicOverlap = await evalJs('window.musicOverlap === false');
await click('#frontNew');
await key('Escape');
report.steps.keepSave = await evalJs("valid(S) && valid(JSON.parse(localStorage.getItem(KEY))) && !RiftFront.playing");
await click('#frontExit');
await click('#frontPromptAccept');
report.steps.exit = await evalJs("!document.getElementById('frontEnded').hidden && !RiftFront.playing && valid(S)");
await click('#frontResume');
await click('#frontNew');
await click('#frontPromptAccept');
report.steps.reset = await evalJs("!S && !localStorage.getItem(KEY) && !localStorage.getItem(KEY + '-backup') && RiftFront.playing && !!document.querySelector('[data-action^=starter]')");

// The standalone demo must render with no saved character or settings.
const demoUrl = new URL(url);
demoUrl.searchParams.set('review', 'dio');
demoUrl.hash = 'dio-demo';
await send('Page.navigate', {url: demoUrl.href});
await waitFor('window.RiftFront?.demo && !document.getElementById("mainMenu").hidden', 10000, 'standalone demo menu');
await click('#bootStart');
await waitFor('!!document.querySelector(".dio-demo-view .fighter")', 5000, 'standalone demo arena');
await click('.dio-demo-view [data-media="profile:dio"]');
report.steps.freshDioDemo = await evalJs("!S && !localStorage.getItem(KEY) && document.getElementById('modal').open && document.querySelector('.dio-profile').textContent.includes('ZA WARUDO')");

demoUrl.searchParams.set('review', 'jotaro');
demoUrl.hash = 'jotaro-demo';
await send('Page.navigate', {url: demoUrl.href});
await waitFor('window.RiftFront?.demo && !document.getElementById("mainMenu").hidden', 10000, 'Jotaro training menu');
await click('#bootStart');
await click('.dio-demo-view [data-media="profile:jotaro"]');
report.steps.freshJotaroDemo = await evalJs("!S && !localStorage.getItem(KEY) && document.getElementById('modal').open && document.querySelector('.dio-profile').textContent.includes('ORA ORA')");
await click('.dio-profile-close');
await click('.dio-demo-view [data-media="demo:resist"]');
await waitFor('!!document.querySelector("[data-dio-time] .time-resisted[data-fighter=previewa]")', 5000, 'Jotaro resists DIO');
await click('.dio-demo-view [data-media="demo:ult"]');
await waitFor('!!document.querySelector("[data-jotaro-time] .jotaro-time-owner")', 5000, 'Star Platinum stops time');
await click('.dio-demo-view [data-media="demo-speed"]');
report.steps.jotaroTimeStop = await evalJs(`speed===2 && !document.querySelector('[data-dio-time]') &&
  getComputedStyle(document.querySelector('[data-jotaro-time] .fighter.enemy .actor-wrap')).animationPlayState === 'paused'`);
await waitFor('!document.querySelector("[data-jotaro-time]")', 5000, 'Star Platinum releases time');
report.steps.jotaroTrainingNoSave = await evalJs("!localStorage.getItem(KEY) && !localStorage.getItem(KEY + '-backup')");

// Exercise the live combat resolver with deterministic targets and sufficient HP.
report.steps.moriohInteractions = await evalJs(`(() => {
  const make=(id,side)=>combat(mk(id),side);
  const squad=['josuke','okuyasu','koichi','kira'].map(id=>make(id,'ally'));
  const foes=['dio','jotaro','joseph','josuke'].map(id=>make(id,'enemy'));
  const [josuke,okuyasu,koichi,kira]=squad, [dio,jotaro,target,other]=foes;
  const previous=B;
  try {
    B={a:squad,b:foes,round:1};page='inventory';
    for(const unit of [...squad,...foes])unit.hp=unit.max=180;
    okuyasu.hp=20;skill(josuke,squad,[target]);
    const healed=okuyasu.hp>20 && josuke.hp===180;
    koichi.hp=60;koichi.skip=1;
    const beforeUltimate=okuyasu.hp;
    ultimate(josuke,squad,[target]);
    const restoredTeam=okuyasu.hp>beforeUltimate && koichi.hp>60 && !koichi.skip && josuke.hp===180;
    target.shield=100;skill(okuyasu,squad,[target]);
    const pierced=target.hp<180 && target.shield>0;
    target.shield=0;skill(koichi,squad,[target]);const turn=target.turn;
    act(target,foes,squad);const skipped=!target.skip && target.turn===turn;
    skill(kira,squad,[target]);const marked=!!target.bomb, prior=other.hp;
    target.skip=1;
    act(target,foes,squad);
    const exploded=marked && !target.bomb && other.hp<prior && !target.skip && target.turn===turn;
    target.hp=1;const after=other.hp;ultimate(okuyasu,squad,[target,other]);
    const retargeted=target.hp===0 && other.hp<after;
    ultimate(dio,foes,[jotaro]);const resisted=jotaro.timeResist && !jotaro.skip;
    B.round++;ultimate(dio,foes,[jotaro]);
    return healed && restoredTeam && pierced && skipped && exploded && retargeted && resisted && jotaro.skip===1;
  } finally {B=previous;}
})()`);

// 6. Final verdict.
report.steps.activeRoster = await evalJs(`(() => {
  const previous={save:S,world,group,page,prepared};
  try{
    const active=[...ACTIVE_JOJO];
    S=initial('rohan');
    const archived=S.units[0];
    const archivedSnapshot=JSON.stringify(archived);
    const retained=valid(S)&&!teamReady()&&bestTeam().length===0;
    action('recruit:josuke');
    const recruited=S.units.length===2&&JSON.stringify(archived)===archivedSnapshot&&valid(S)&&!teamReady();
    action('bestteam');
    const recovered=teamReady()&&S.team.length===1&&owned(S.team[0]).id==='josuke'&&S.dex.rohan.length===1;
    S.money=9999;S.wins=30;
    const dio=add('dio');dio.wins=30;
    action('evo:'+dio.uid);
    action('buy:heaven');
    const gated=dio.id==='dio'&&S.money===9999&&!S.dex.heaven&&add('heaven')===null;
    const stages=WORLDS[0].groups.every((stage,i)=>{group=i;return prepare().length>0&&prepared.every(u=>ACTIVE_JOJO.has(u.id));});
    for(const id of active.slice(0,6))if(!S.dex[id])add(id);
    const stillLocked=S.opened===0&&count(0)===6;
    const legacy=parseSave(JSON.stringify({...S,opened:1}));
    if(!legacy||legacy.opened!==1)return false;
    for(const id of active)if(!S.dex[id])add(id);
    const konoha=S.opened===1&&count(0)===10&&mainIds(0).length===10;
    for(const id of mainIds(1))add(id);
    const namek=S.opened===2;
    S=initial('rohan');S.opened=2;advanceWorlds();
    return retained&&recruited&&recovered&&gated&&stages&&stillLocked&&konoha&&namek&&
      S.opened===2&&START.every(activeFighter)&&active.every(id=>WORLDS[0].groups.some(g=>g[1].includes(id)));
  }finally{S=previous.save;world=previous.world;group=previous.group;page=previous.page;prepared=previous.prepared;}
})()`);

await send('Page.navigate', {url});
await waitFor('window.RiftFront && !document.getElementById("mainMenu").hidden', 10000, 'roster copy menu');
await click('#bootStart');
report.steps.rosterCopy = await evalJs(`(() => {
  S=initial('rohan');
  const archived=mk('kars');
  S.units.push(archived);
  for(const name of ['battle','inventory','dex','codex','modes','shop','quests','asc','settings']){
    page=name;render();
  }
  page='copy';render();
  const zero=!$('source')&&!$('target')&&!!$('view').querySelector('[data-action^="recruit:"]');
  action('copy');action('uncopy');
  const one=add('josuke');one.atk=17;one.hp=70;
  render();
  const single=$('source').options.length===1&&$('target').value===one.uid&&
    $('view').querySelector('[data-action="copy"]').disabled;
  action('copy');
  const preserved=one.atk===17&&one.hp===70;
  $('copyHp').checked=false;action('uncopy');
  const restored=one.atk===null&&one.hp===70;
  const two=add('jotaro');render();
  $('target').value=one.uid;$('target').onchange();
  const self=$('view').querySelector('[data-action="copy"]').disabled;
  $('target').value=two.uid;$('target').onchange();
  const distinct=!$('view').querySelector('[data-action="copy"]').disabled;
  action('copy');
  return zero&&single&&preserved&&restored&&self&&distinct&&two.atk===stat(one,'atk')&&two.hp===70&&valid(S);
})()`);

report.steps.saveRecovery = await evalJs(`(() => {
  const keys=[KEY,KEY+'-backup'];
  const previous=keys.map(key=>localStorage.getItem(key));
  const previousState=S;
  try {
    const backup=initial('jotaro');backup.money=37;
    localStorage.setItem(keys[1],JSON.stringify(backup));
    localStorage.setItem(keys[0],'{bad JSON');
    S=loadProgress();
    if(S?.money!==37)return false;
    S.money=38;save();
    if(loadProgress()?.money!==38||parseSave(localStorage.getItem(keys[1]))?.money!==37)return false;
    localStorage.setItem(keys[0],'[broken');
    localStorage.setItem(keys[1],'{"v":99}');
    return loadProgress()===null;
  } finally {
    S=previousState;
    keys.forEach((key,i)=>previous[i]===null?localStorage.removeItem(key):localStorage.setItem(key,previous[i]));
  }
})()`);

report.steps.stardustCombat = await evalJs(`(() => {
  const make=(id,side)=>Object.assign(combat(mk(id),side),{hp:200,max:200,atk:20});
  const squad=STARDUST_PREVIEW.map(id=>make(id,'ally'));
  const [kakyoin,polnareff,avdol,holhorse]=squad;
  const first=make('josuke','enemy'), second=make('okuyasu','enemy');
  const previous=B;
  try {
    B={a:squad,b:[first,second],round:1};page='inventory';
    ultimate(kakyoin,squad,B.b);
    const threads=first.greenThread===kakyoin && second.greenThread===kakyoin;
    act(first,[first],[kakyoin]);
    const trap=!first.greenThread&&first.hp===190&&kakyoin.hp>180;
    hit(first,polnareff);
    const armored=polnareff.hp===183;
    ultimate(polnareff,squad,[first]);
    hit(first,polnareff);
    const shed=polnareff.unarmored&&polnareff.hp===163;
    second.greenThread=null;
    skill(avdol,squad,[second]);const burned=second.hp;
    second.skip=1;act(second,[second],[avdol]);
    const skippedTick=second.hp===burned&&second.burning?.left===2;
    act(second,[second],[avdol]);const firstTick=second.hp===burned-5;
    skill(avdol,squad,[second]);const refreshed=second.burning?.left===2;
    const refreshedHp=second.hp;
    act(second,[second],[avdol]);const refreshedFirst=second.hp===refreshedHp-5;
    act(second,[second],[avdol]);const secondTick=second.hp===refreshedHp-10;
    act(second,[second],[avdol]);
    const ticks=skippedTick&&firstTick&&refreshed&&refreshedFirst&&secondTick&&!second.burning&&second.hp===refreshedHp-10;
    first.hp=40;second.hp=100;
    skill(holhorse,squad,[second,first]);
    const redirected=first.hp===21&&second.hp===86;
    ultimate(holhorse,squad,[second,first]);
    const retargeted=first.hp===0&&second.hp===73;
    const team=STARDUST_PREVIEW.map(id=>make(id,'ally'));
    const foes=['dio','jotaro','kira','koichi'].map(id=>make(id,'enemy'));
    B={a:team,b:foes,round:1};
    for(;B.round<=30&&team.some(u=>u.hp>0)&&foes.some(u=>u.hp>0);B.round++){
      for(const [side,other] of [[team,foes],[foes,team]])
        for(const actor of side)if(actor.hp>0&&other.some(u=>u.hp>0))act(actor,side,other);
    }
    const teamBattle=B.round>1&&(!team.some(u=>u.hp>0)||!foes.some(u=>u.hp>0));
    return {threads,trap,armored,shed,ticks,redirected,retargeted,teamBattle,
      collectible:STARDUST_PREVIEW.every(id=>activeFighter(id)&&DATA[id].main)};
  } finally {B=previous;}
})()`);

report.steps.pillarCombat = await evalJs(`(() => {
  const make=(id,side='ally')=>combat(mk(id,0),side);
  const old=B,oldPage=page;
  try {
    page='inventory';
    const [ice,steel,kars,joseph]=PILLARS_PREVIEW.map(id=>make(id));
    const foe=make('jotaro','enemy'),twin=make('jotaro','enemy');
    B={a:[ice,steel,kars,joseph],b:[foe,twin],round:1};
    const isolated=PILLARS_PREVIEW.every(id=>!activeFighter(id)&&!mainIds(0).includes(id))
      &&DATA.joseph!==DATA.joseph_young&&DATA.kars!==DATA.kars_base;
    skill(ice,[ice],[foe]);
    hit(foe,ice);const hidden=!ice.inVoid&&ice.hp===ice.max;
    hit(foe,ice,100);const survived=ice.hp===1&&ice.vampireSaved;
    hit(foe,ice);const finite=ice.hp===0;
    const vampire=make('vanilla_ice','enemy');vampire.hp=1;
    ultimate(steel,[steel],[vampire,foe]);
    const sunlight=vampire.hp===0&&!foe.bound;
    steel.hp=Math.ceil(steel.max/2);hit(foe,steel);
    const armored=steel.steelUsed&&steel.shield===Math.floor(steel.max*.2);
    skill(kars,[kars],[twin]);hit(twin,kars);
    const parry=!kars.bladeGuard&&kars.hp===kars.max-Math.floor(twin.atk*.5);
    const injured=kars.hp;act(kars,[kars],[twin],{automatic:false});
    const regen=kars.hp>injured;
    hit(foe,joseph);hit(foe,joseph);hit(twin,joseph);
    const predict=joseph.hp===joseph.max-2*Math.floor(foe.atk*.5)-foe.atk;
    const target=make('josuke','enemy');
    skill(joseph,[joseph],[target]);target.skip=1;
    act(target,[target],[joseph]);
    const paused=target.hamonTrap===joseph;
    const before=target.hp;act(target,[target],[joseph]);
    const returned=!target.hamonTrap&&target.hp===before-Math.floor(joseph.atk*.65);
    const friend=make('josuke','enemy');
    skill(joseph,[joseph],[target]);ultimate(friend,[friend,target],[joseph]);
    return {isolated,hidden,survived,finite,sunlight,armored,parry,regen,predict,paused,returned,cleaned:!target.hamonTrap};
  }finally{B=old;page=oldPage;}
})()`);

report.steps.delayedDamage = await evalJs(`(() => {
  const make=(id,side)=>Object.assign(combat(mk(id),side),{hp:100,max:100,atk:20});
  const k=make('kakyoin','ally'), fire=make('avdol','ally'), kira=make('kira','enemy');
  const josuke=make('josuke','enemy'), dio=make('dio','ally'), foe=make('okuyasu','enemy');
  const prev=B,previousPage=page;
  try {
    B={a:[k,fire,dio],b:[kira,josuke,foe],round:1};page='inventory';
    ultimate(k,[k],[kira]);kira.hp=4;
    act(kira,[kira],[k]);
    const bites=!!k.bomb&&!kira.greenThread&&kira.rewindUsed;
    k.bomb=null;kira.rewindUsed=false;kira.hp=50;
    skill(fire,[fire],[kira]);kira.hp=3;
    act(kira,[kira],[fire]);
    const burnBites=!!fire.bomb&&!kira.burning&&kira.rewindUsed;
    fire.bomb=null;skill(fire,[fire],[foe]);ultimate(k,[k],[foe]);
    ultimate(dio,[dio],[foe]);const stoppedHp=foe.hp;
    act(foe,[foe],[k]);
    const stopped=foe.hp===stoppedHp&&foe.greenThread===k&&foe.burning?.left===2;
    foe.hp=45;skill(josuke,[josuke,foe],[k]);
    const healOnly=foe.hp===75&&foe.greenThread===k&&foe.burning?.left===2;
    ultimate(josuke,[josuke,foe],[k]);
    const cleansed=foe.hp===100&&!foe.greenThread&&!foe.burning;
    ultimate(k,[k],[foe]);skill(fire,[fire],[foe]);
    foe.shield=40;foe.shieldUntil=3;k.hp=0;fire.hp=0;const before=foe.hp;
    act(foe,[foe],[dio]);
    const shielded=foe.hp===before&&foe.shield===25&&fire.dealt>0;
    foe.shield=0;
    act(foe,[foe],[dio]);
    const persists=foe.hp===before-5&&!foe.burning;
    return {bites,burnBites,stopped,healOnly,cleansed,shielded,persists};
  } finally {B=prev;page=previousPage;}
})()`);

if (process.env.RIFT_JOJO_BALANCE) {
  const balance = await evalJs(`(${simulateJojoBalance.toString()})()`);
  writeFileSync(outDir + '/jojo-balance.json', JSON.stringify(balance, null, 2));
  writeFileSync(outDir + '/jojo-balance.md', balanceMarkdown(balance));
}
async function labClick(selector) {
  await evalJs(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center'})`);
  await click(selector);
}
const labUrl=new URL(url);
labUrl.searchParams.set('review','jojo-lab');
labUrl.hash='jojo-lab';
await send('Page.navigate',{url:labUrl.href});
await waitFor('window.RiftFront?.demo && !document.getElementById("mainMenu").hidden',10000,'JoJo lab menu');
const beforeLab=await evalJs('localStorage.getItem(KEY)');
await labClick('#bootStart');
await waitFor('B?.lab && B.a.length===1 && B.b.length===1',5000,'JoJo lab');
report.steps.pillarVisuals=await evalJs(`(() => {
  const change=id=>{
    const slot=document.querySelector('[data-lab-side="a"][data-lab-slot="0"]');
    slot.value=id;slot.dispatchEvent(new Event('change',{bubbles:true}));
  };
  const rendered=PILLARS_PREVIEW.every(id=>{
    change(id);
    const fighter=document.querySelector('.fighter[data-fighter="'+B.a[0].uid+'"]');
    const expected=RiftAssets.url('visual.'+id+'.body');
    const art=fighter?.querySelector('.actor-body img');
    if(B.a[0].id!==id||!fighter)return false;
    if(expected ? art?.src!==expected||art.naturalHeight<70 : art||!fighter.querySelector('.arena-placeholder'))return false;
    fighter.querySelector('[data-media="profile:'+id+'"]').click();
    const profile=document.querySelector('.dio-profile');
    const ok=profile?.textContent.includes(DATA[id].power)&&profile.textContent.includes('Часть '+DATA[id].part);
    profile?.querySelector('[data-action="close"]').click();
    return ok;
  });
  change('dio');
  return rendered;
})()`);
for (const side of ['a','b']) {
  for (let i=0;i<3;i++) {
    await labClick(`[data-media="lab-add:${side}"]`);
    await waitFor(`B.${side}.length===${i+2}`,3000,'training slot');
  }
}
const duplicates=await evalJs('B.a.every(u=>u.id==="dio")&&new Set(B.a.map(u=>u.uid)).size===4');
const options=await evalJs('document.querySelector("[data-lab-slot]").options.length');
for(let i=0;i<3;i++){
  await labClick('[data-media="demo-speed"]');
  await waitFor(`speed===${i+2}`,3000,'training speed');
}
await labClick('[data-media^="lab-move:"][data-media$=":hit"]');
await waitFor('B.a[0].turn===1 && !RiftMedia.queueRunning',8000,'manual hit');
await labClick('[data-media^="lab-move:"][data-media$=":ult"]');
await waitFor('B.b.some(u=>u.hp<u.max) && !RiftMedia.queueRunning',8000,'manual ultimate');
await labClick('[data-media="lab-reset"]');
await waitFor('[...B.a,...B.b].every(u=>u.hp===u.max)',3000,'training restart');
await labClick('[data-media="lab-auto"]');
await waitFor('B.a.some(u=>u.turn>0)',5000,'training automatic');
await labClick('[data-media="lab-stop"]');
await waitFor('!RiftMedia.queueRunning && document.querySelector(".dio-demo-view [role=status]").textContent.includes("остановлен")',3000,'training stopped');
const expectedHeroes=await evalJs('10+(typeof PILLARS_PREVIEW==="undefined"?0:PILLARS_PREVIEW.length)');
await labClick('#labSetup > summary');
await evalJs(`(()=>{
  document.getElementById('labSeed').value='12345';
  const unit=document.querySelector('[data-start="a0"]');
  unit.querySelector('input').value='50';
  unit.querySelectorAll('input')[1].value='2';
  for(const key of ['burning','green-thread','shield','bomb'])unit.querySelector('[value="'+key+'"]').checked=true;
  for(const input of document.querySelectorAll('[data-start^="b"] input:first-of-type[type=number][max="100"]'))input.value=1;
})()`);
await labClick('[data-media="lab-apply"]');
await waitFor('B.a[0].charge===2&&B.b.every(u=>u.hp===Math.ceil(u.max/100))',3000,'lab conditions');
const applied=await evalJs('B.a[0].hp===Math.ceil(B.a[0].max/2)&&!!B.a[0].bomb&&B.a[0].burning.source===B.b[0]&&B.a[0].greenThread===B.b[0]&&B.a[0].shield>0');
await evalJs(`(()=>{
  const arena=document.getElementById('labArena');
  arena.value=typeof Journey!=="undefined"?'ruins':'morioh';arena.dispatchEvent(new Event('change',{bubbles:true}));
})()`);
await shot('05-lab-setup');
const labArena=await evalJs('document.body.dataset.labArena===(typeof Journey!=="undefined"?"ruins":"morioh")');
const outcomes=[];
for(let i=0;i<2;i++){
  if(i)await labClick('[data-media="lab-reset"]');
  await labClick('[data-media="lab-auto"]');
  await waitFor('B?.done && !RiftMedia.queueRunning',18000,'seeded training battle');
  outcomes.push(await evalJs('JSON.stringify([B.damage,B.healing,B.journal])'));
}
await shot('06-lab-results');
const labResults=await evalJs('B.journal.length>0&&document.querySelectorAll(".lab-history summary").length===2&&document.querySelector(".lab-history summary").textContent.includes("12345")');
report.steps.fullLab = duplicates && options===expectedHeroes && applied && labArena && labResults && outcomes[0]===outcomes[1] && beforeLab===await evalJs('localStorage.getItem(KEY)');

report.pass = {
  audioSignal: !process.env.RIFT_AUDIO_SIGNAL || report.audioSignal.ok,
  uiReview: !report.uiIssues?.length,
  winSoundDisabled: report.winSoundDisabled === true,
  documentLoaded: report.steps.documentLoaded === true,
  bootComplete: report.steps.bootComplete === true,
  localization: report.steps.localization===true,
  menuAndSave: ['hiddenBoot','menuAppeared','keyboard','confirmBeforeStart','options','menuAudioInitiallyPaused','menuAudioStarted','menuAudioStopped','menuReturn','noMusicOverlap','keepSave','exit','reset','freshDioDemo','freshJotaroDemo','jotaroTimeStop','jotaroTrainingNoSave'].every(key => report.steps[key] === true),
  mediaLoaded: !!(report.media && report.media.images > 0 && report.media.sounds > 0 && report.media.failed.length === 0),
  musicPlaying: !!(report.music && report.music.paused === false && report.steps.battleMusicDucks),
  graphicsVisible: !!(report.graphicsPass && report.graphicsPass.slots > 0 && !report.graphicsPass.legacy && report.graphicsPass.failedImages.length === 0),
  battleCompleted: report.steps.battleCompleted === true,
  moriohInteractions: report.steps.moriohInteractions === true,
  activeRoster: report.steps.activeRoster === true,
  rosterCopy: report.steps.rosterCopy === true,
  saveRecovery: report.steps.saveRecovery === true,
  fullLab: report.steps.fullLab === true,
  pillarVisuals: report.steps.pillarVisuals === true,
  pillarCombat: Object.values(report.steps.pillarCombat).every(Boolean),
  delayedDamage: Object.values(report.steps.delayedDamage).every(Boolean),
  stardustCombat: Object.values(report.steps.stardustCombat).every(Boolean),
  stateValid: !!(report.battle && report.battle.valid),
  noConsoleErrors: consoleErrors.length === 0 && exceptions.length === 0
};
report.pass.ok = Object.values(report.pass).every(v => v === true);

// Artifacts (screenshots, report) stay under tests/artifacts, which Git ignores.
writeFileSync(outDir + '/report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify({ url, outDir, pass: report.pass, steps: report.steps, media: report.media, music: report.music, graphics: report.graphicsPass, battle: report.battle, consoleErrors, exceptions, failedRequests }, null, 2));
shutdown(report.pass.ok ? 0 : 1);
await new Promise(() => {});
