const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}});
  const out='tests/artifacts/'+process.argv[3];
  fs.mkdirSync(out,{recursive:true});
  const errors=[],url=pathToFileURL(process.argv[2]).href;
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(!/^(data:|blob:)/.test(r.url())&&r.url()!==url)errors.push(r.url().slice(0,120))});
  await p.context().setOffline(true);
  await p.goto(url);
 await p.click('[data-lang=ru]');await p.click('#gateContinue');

  const shot=async n=>{await p.waitForTimeout(360);await p.screenshot({path:out+'/'+n+'.png'})};
  await p.waitForSelector('#bootStart:enabled');
  assert.equal(await p.evaluate(()=>!!S),false);
  await shot('menu');
  for(const [id,n] of [['frontOptions','sound'],['frontAbout','about'],['frontGuide','guide']]){
   await p.click('#'+id);await shot(n);
   if(n==='guide'){
    await p.fill('#riftBook input','ультрафиолет');
    assert.equal(await p.locator('#riftBook nav button:visible').count(),1);
    await p.fill('#riftBook input','xxxxx');assert.equal(await p.locator('#riftBook nav button:visible').count(),0);
    await p.fill('#riftBook input','');
   }
   await p.keyboard.press('Escape');
  }
  await p.click('#bootStart');await p.click('#firstLesson');await p.keyboard.press('Escape');
  await p.click('[data-action="starter:josuke"]');await shot('journey');
  const save=await p.evaluate(()=>localStorage.getItem(KEY));
  await p.click('#gameGuide');await p.getByRole('button',{name:'Лаборатория',exact:true}).last().click();
  await shot('stats');await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(()=>localStorage.getItem(KEY)),save);
  await p.click('[data-action="page:modes"]');await p.waitForSelector('text=Экспериментальный раздел');
  assert.deepEqual(errors,[]); console.log('OK offline guide and first run',out);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
