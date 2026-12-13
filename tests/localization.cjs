// Playwright uses a disposable browser context for each first-run scenario.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
const out='tests/artifacts/'+(process.argv[3]||'localization');
fs.mkdirSync(out,{recursive:true});
const errors=[],leaks=new Set();
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const lang of ['en','ru']){
   const p=await browser.newPage({locale:lang==='ru'?'en-US':'ru-RU',viewport:{width:1440,height:900}});
   p.setDefaultTimeout(7500);
   p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,120))});
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
   await p.context().setOffline(true);
   const click=s=>p.locator(s).first().click(), act=k=>click('[data-action="'+k+'"]');
   const shot=async n=>{await p.waitForTimeout(360);await p.screenshot({path:out+'/'+lang+'-'+n+'.png'})};
   async function scan(label){
    const result=await p.evaluate(()=>{
     const stray=[];
     for(const el of document.querySelectorAll('body *')){
      if(el.closest('[data-bilingual],script,style,noscript,textarea')||!el.getClientRects().length)continue;
      for(const value of [...Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.data),...['title','alt','placeholder','aria-label','data-mark'].map(a=>el.getAttribute(a))]){
       if(value&&/[а-яё]/i.test(value)&&!value.includes('RU · Русский'))stray.push(value.trim().slice(0,170));
      }
     }
     return {stray,overflow:document.documentElement.scrollWidth-innerWidth,lang:document.documentElement.lang};
    });
    if(result.lang==='en')for(const s of result.stray)leaks.add(label+' '+s);
    if(result.overflow>1)errors.push([label,lang,'overflow',result.overflow]);
   }
   await p.goto(pathToFileURL(process.argv[2]||'index.html').href);
   await p.waitForSelector('#languageGate');
   assert.equal(await p.evaluate(()=>!!S),false);
   if(lang==='en')await p.keyboard.press('ArrowRight');else await click('[data-lang=ru]');
   assert.equal(await p.getAttribute('#languageGate [aria-checked=true]','data-lang'),lang);
   await shot('gate');await p.keyboard.press('Tab');await p.keyboard.press('Enter');
   await p.waitForSelector('#bootStart:visible');await shot('menu');await scan('menu');
   const check=async l=>assert.equal(await p.getAttribute('html','lang'),l);
   await check(lang);
   await p.reload();await p.waitForSelector('#bootStart:visible');await check(lang);
   await click('#frontOptions');
   for(const k of ['audio','video','play','saves','ui']){await click('#frontSettings [data-pref='+k+']');await scan('front-'+k)}
   const other=lang==='ru'?'en':'ru';
   for(const v of [other,lang]){await p.selectOption('#front-prefLanguage',v);await check(v)}
   await shot('settings');await p.keyboard.press('Escape');
   await click('#frontAbout');await scan('about');await p.keyboard.press('Escape');
   await click('#frontGuide');await scan('guide');await p.fill('#riftBook input',lang==='en'?'Avdol':'Абдул');
   assert.ok(await p.locator('#riftBook nav button:visible').count()>0);
   await click('#riftBook header button');await click('#frontNew');await scan('new');await click('#frontPromptAccept');
   await p.waitForSelector('#firstLesson');await scan('starter');await click('#firstLesson');await scan('lesson');await p.keyboard.press('Escape');
   await act('starter:josuke');await scan('map');
   await p.evaluate(()=>{for(const id of ACTIVE_JOJO)add(id,0);S.money=12345;save();render()});
   await act('page:settings');await click('#view [data-pref=ui]');
   const progress=()=>p.evaluate(()=>[JSON.stringify(S),localStorage.getItem(KEY),localStorage.getItem(KEY+'-backup')]);
   const before=await progress();
   for(const v of [other,lang]){await p.selectOption('#prefLanguage',v);await check(v);await scan('live');assert.deepEqual(await progress(),before)}
   await p.reload();await click('#bootStart');await check(lang);assert.equal(await p.evaluate(()=>S.money),12345);
   await act('page:battle');for(let i=0;i<3;i++)await act('speed');
   await act('start');await scan('combat');
   await p.evaluate(l=>{const state=B;RiftFront.updatePreferences({language:l==='ru'?'en':'ru'});RiftFront.updatePreferences({language:l});if(!state||B!==state)throw Error('Battle changed')},lang);
   await p.evaluate(()=>scrollTo(0,0));await shot('battle');await p.waitForFunction(()=>!B,null,{timeout:25000});await scan('result');
   for(const [width,height] of [[1440,900],[1024,768],[1920,1080]]){
    await p.setViewportSize({width,height});
    for(const k of ['inventory','dex','copy','modes','shop','quests','asc','settings','codex','battle']){
     await act('page:'+k);await scan(k);
     if(k==='dex'&&width===1440){await p.evaluate(()=>scrollTo(0,0));await shot('collection')}
     if(k==='settings')for(const tab of ['audio','video','play','ui','saves']){await click('#view [data-pref='+tab+']');await scan('game-'+tab)}
    }
   }
   await act('page:studio');await scan('lab');
   console.log(lang,await p.evaluate(()=>[RiftI18n.size,RiftI18n.validate(),[...RiftI18n.missing],S.wins,S.loss]));
   assert.deepEqual(await p.evaluate(()=>[...RiftI18n.validate(),...RiftI18n.missing]),[]);
   await p.close();
   const legacy=await browser.newPage({locale:'en-US'});
   legacy.setDefaultTimeout(7000);
   await legacy.context().setOffline(true);
   legacy.on('pageerror',e=>errors.push(e.message));
   legacy.on('dialog',d=>d.accept());
   await legacy.goto(pathToFileURL(process.argv[2]||'index.html').href);
   await legacy.waitForSelector('#languageGate');
   await legacy.evaluate(()=>{
     const s=initial('jotaro');s.money=4321;
     localStorage.setItem(KEY,JSON.stringify(s));
     localStorage.setItem('pixel-rift-front-preferences',JSON.stringify({master:.45}));
   });
   await legacy.reload();await legacy.click('[data-lang='+lang+']');await legacy.click('#gateContinue');
   assert.deepEqual(await legacy.evaluate(()=>[S.money,JSON.parse(localStorage.getItem('pixel-rift-front-preferences')).master]),[4321,.45]);
   await legacy.click('#bootStart');await legacy.click('[data-action="page:settings"]');await legacy.click('#view [data-pref=saves]');
   const upload=legacy.waitForEvent('filechooser');
   await legacy.click('[data-action=import]');
   const incoming=await legacy.evaluate(()=>JSON.stringify({...initial('koichi'),money:6789}));
   await (await upload).setFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(incoming)});
   await legacy.waitForFunction(()=>S.money===6789);
   assert.equal(await legacy.getAttribute('html','lang'),lang);
   await legacy.click('[data-action=reset]');
   await legacy.waitForSelector('#firstLesson');
   await legacy.reload();await legacy.waitForSelector('#bootStart:visible');
   assert.equal(await legacy.getAttribute('html','lang'),lang);
   assert.equal(await legacy.evaluate(()=>!!S),false);
   await legacy.close();
  }
  const guide=await browser.newPage();
  await guide.context().setOffline(true);
  await guide.goto(pathToFileURL(process.argv[4]||'docs/guide.html').href);
  for(const [lang,word] of [['ru','Абдул'],['en','Avdol']]){
    await guide.click('button[lang='+lang+']');
    assert.equal(await guide.locator('main:visible section').count(),25);
    await guide.fill('input',word);
    assert.ok(await guide.locator('section:visible').count()>0);
    await guide.reload();
    assert.equal(await guide.getAttribute('html','lang'),lang);
  }
  await guide.close();
 }finally{await browser.close();console.log({errors,leaks:[...leaks].slice(0,45)})}
 assert.equal(errors.length+leaks.size,0);
})().catch(e=>{console.error(e);process.exitCode=1});
