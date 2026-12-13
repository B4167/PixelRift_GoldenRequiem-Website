const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
const out='tests/artifacts/screens-'+(process.argv[2]||'after');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const p=await browser.newPage({viewport:{width:1600,height:1000}});
 p.setDefaultTimeout(7000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const sleep=ms=>p.waitForTimeout(ms);
 const click=s=>p.locator(s).first().click();
 const shot=async n=>{await sleep(330);await p.screenshot({path:out+'/'+n+'.png'})};
 const act=k=>click('[data-action="'+k+'"]');
 await p.goto(pathToFileURL(process.argv[3]||'index.local.html').href);
 await p.click('[data-lang=ru]');await p.click('#gateContinue');

 await click('#frontOptions');
 assert.equal(await p.locator('#frontSettings [data-pref]').count(),5);
 await shot('menu-mixer');
 for(const [key,value] of Object.entries({voiceLevel:47,battleLevel:58,uiLevel:65,ambientLevel:26,master:64})){
   await p.locator('#front-'+key).fill(String(value));
   assert.equal(await p.evaluate(k=>RiftFront.preferences()[k],key),value/100);
 }
 await p.selectOption('#front-sampleChannel','wind');
 await click('#front-sampleCue');
 await p.waitForTimeout(100);
 assert.equal(await p.locator('#frontSettings .pref-status').textContent(),'');
 await click('#front-adaptiveAudio');
 await click('#front-ambienceSetting');
 await click('#frontSettings [data-pref=video]');
 await click('#front-prefFull');
 await p.waitForFunction(()=>!!document.fullscreenElement);
 await click('#front-prefFull');
 await p.waitForFunction(()=>!document.fullscreenElement);
 await p.keyboard.press('Escape');
 await click('#bootStart');await act('starter:josuke');
 assert(await p.evaluate(()=>S.settings.master===.64 && !S.settings.adaptiveAudio && S.settings.ambient));
 await p.evaluate(()=>{S.units[0].v=2;add('dio');add('okuyasu');add('koichi');render()});
 for(const name of ['copy','codex','settings']){
   await act('page:'+name);await shot(name);
   if(name==='codex'){assert.equal(await p.locator('.record-grid .codex-stand').count(),0);assert.equal(await p.locator('.record-grid .record-art').count(),await p.evaluate(()=>Object.keys(CANON).filter(id=>!PILLARS_PREVIEW.includes(id)).length));}
 }

 await click('[data-pref=audio]');
 await shot('audio');
 await click('#adaptiveAudio');
 await p.locator('#master').fill('40');
 assert.equal(await p.evaluate(()=>S.settings.master),.4);
 await click('[data-pref=play]');
 await click('#confirmFarm');
 await click('[data-pref=ui]');await click('#notices');
 await click('[data-pref=saves]');
 await click('#snapshotSave');
 const prior=await p.evaluate(()=>S.units.length);
 await p.evaluate(()=>{add('jotaro');save()});
 p.once('dialog',d=>d.accept());
 await click('#snapshotLoad');
 assert.equal(await p.evaluate(()=>S.units.length),prior);
 await shot('saves');
 p.once('dialog',d=>d.accept());
 await click('#prefReset');
 await click('#frontReturn');
 await click('#frontOptions');
 await click('#frontSettings [data-pref=saves]');
 p.once('dialog',d=>d.accept());await click('#front-snapshotSave');
 assert(await p.locator('#front-snapshotLoad').isEnabled());
 await p.keyboard.press('Escape');
 await click('#bootStart');
 assert(await p.evaluate(()=>S.settings.notices&&!S.settings.confirmFarm&&S.settings.master===1&&valid(S)));
 await act('page:copy');
 await click('#copyHp');
 p.once('dialog',d=>d.dismiss());
 await act('copy');
 assert.equal(await p.evaluate(()=>S.units[1].atk),null);
 p.once('dialog',d=>d.accept());
 await act('copy');
 assert.deepEqual(await p.evaluate(()=>[S.units[1].atk,S.units[1].hp,S.units[0].atk]),[48,null,null]);
 p.once('dialog',d=>d.accept());
 await act('uncopy');
 assert.equal(await p.evaluate(()=>S.units[1].atk),null);
 await p.evaluate(()=>{S=initial('rohan');render()});
 assert.equal(await p.locator('#source').count(),0);
 await p.evaluate(()=>{add('josuke');render()});
 assert(await p.locator('[data-action=copy]').isDisabled());
 await p.evaluate(()=>{add('dio');render()});
 assert(await p.locator('[data-action=copy]').isEnabled());
 for(const [width,height] of [[1024,768],[1366,768],[1920,1080],[2560,1440]]){
   await p.setViewportSize({width,height});
   for(const name of ['copy','codex','settings']){
     await act('page:'+name);
     if(name==='codex')await click('[data-page=codex] summary');
     if(name==='settings'){
      await click('[data-pref=ui]');await p.selectOption('#prefScale','120');
     }
     await sleep(140);
     const fit=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
     if(!fit)errors.push(name+' horizontal overflow at '+width);
     if(width===1024)await shot(name+'-1024');
     if(name==='settings')await p.selectOption('#prefScale','100');
   }
 }
 assert.deepEqual(errors,[]);console.log(out,'PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
