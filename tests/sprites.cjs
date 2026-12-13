const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

async function check(browser,file){
  const p=await browser.newPage();
  const errors=[];
  p.setDefaultTimeout(9000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.context().setOffline(true);
  if(process.env.RIFT_STALE_ART)await p.addInitScript(()=>{
    window.RIFT_LOCAL_ASSETS={'visual.dio.body':'missing-legacy-dio.png'};
  });
  await p.goto(pathToFileURL(file).href);
 await p.click('[data-lang=ru]');await p.click('#gateContinue');

  const enter=()=>p.click('#bootStart:enabled');
  async function verify(selector){
    const count=await p.evaluate(async selector=>{
      if(document.querySelector('[data-art],.stand-ghost,.actor-wrap canvas:not([data-dio-motion])'))throw Error('Legacy renderer');
      const nodes=[...document.querySelectorAll(selector+' [data-character]')];
      await Promise.all(nodes.map(async node=>{
        const id=node.dataset.character;
        const key='visual.'+id+'.body';
        const expected=RiftAssets.entries[key]&&RiftAssets.url(key);
        if(!expected&&node.matches('.sprite-placeholder'))return;
        if(!expected||expected!==node.src)throw Error(selector+' wrong art for '+id);
        await node.decode();
      }));
      return nodes.length;
    },selector);
    assert.ok(count>0,selector);
  }
  await enter();await verify('#view');
  await p.click('[data-action="starter:josuke"]');
  await p.evaluate(()=>{for(const id of ACTIVE_JOJO)add(id,7);save()});
  await p.reload();await enter();
  // Before any player action that could indirectly repair the initial render.
  await verify('.arena .actor-wrap');await verify('#squad');
  const summary=await p.evaluate(()=>{
    const ids=[...ACTIVE_JOJO,...PILLARS_PREVIEW];
    const probe=document.createElement('div');
    let checked=0;
    for(const id of ids){
      const key='visual.'+id+'.body',art=RiftMedia.images.get(key);
      if(!art?.naturalWidth||!art.naturalHeight)throw Error('Missing decoded sprite '+id);
      for(const v of VARIANTS.keys()){
        const unit=mk(id,v);
        probe.innerHTML=pic(unit)+fighter(combat(unit,'ally'))+fighter(combat(unit,'enemy'));
        const nodes=[...probe.querySelectorAll('[data-character]')];
        if(nodes.length!==5||nodes.some(n=>art?n.src!==art.src:!n.matches('.sprite-placeholder')))throw Error(id+' variant '+v);
        checked++;
      }
      RiftMedia.images.delete(key);
      probe.innerHTML=pic(mk(id))+fighter(combat(mk(id),'enemy'));
      if(probe.querySelector('canvas,img,svg')||probe.querySelectorAll('.sprite-placeholder').length!==3)throw Error('missing '+id);
      if(art)RiftMedia.images.set(key,art);
    }
    if(!pic(mk('ger')).includes('Спрайт в разработке'))throw Error('archive label');
    start();
    const actors=document.querySelectorAll('.arena .actor-wrap img[data-character]');
    if(!B||actors.length<B.a.length+B.b.length)throw Error('Missing battle sprites');
    for(const u of B.b)S.pity[u.id]=12;finish(true);
    return {checked,approved:ids.filter(id=>RiftMedia.images.has('visual.'+id+'.body')).length};
  });
  assert.equal(summary.checked,112);
  assert.equal(summary.approved,14);
  await verify('.reward-unit');
  for(const name of ['inventory','dex','copy','codex','studio']){
    await p.click('[data-action="page:'+name+'"]');
    await verify('#view');
  }
  for(const id of await p.evaluate(()=>[...ACTIVE_JOJO,...PILLARS_PREVIEW])){
    await p.selectOption('[data-lab-side=a][data-lab-slot="0"]',id);
    await p.locator('#view [data-media="profile:'+id+'"]').first().click();
    await verify('.dio-profile-hero');
    await p.click('.dio-profile-close');
  }
  await p.close();assert.deepEqual(errors,[]);
  console.log(file,summary);
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{for(const file of process.argv.length>2?process.argv.slice(2):['index.html'])await check(browser,file)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
