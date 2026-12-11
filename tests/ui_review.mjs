// Run in the disposable Chrome profile of smoke_test.mjs after choosing Josuke.
export async function reviewInterface({ send, evalJs, sleep, shot }) {
  const issues = [];
  const viewport = (width,height) => send('Emulation.setDeviceMetricsOverride', {
    width, height, mobile:false, deviceScaleFactor:1
  });
  await evalJs(`(() => {
    window.uiReview = { S, prepared, group, page };
    S = structuredClone(S);
    const ids = ['jotaro','dio','kira','koichi','okuyasu'];
    ids.forEach((id,index)=>add(id,index+1));
    S.team = S.units.slice(0,4).map(u=>u.uid);
    group = WORLDS[0].groups.findIndex(row=>row[1].length===4);
    if(group<0)group=0;
    prepare();
  })()`);
  try {
    for(const [w,h] of [[1024,768],[1366,768],[1920,1080],[2560,1440]]){
      await viewport(w,h);
      for(const key of ['battle','inventory','dex','copy','modes','shop','quests','asc','settings','codex']){
        await evalJs(`document.querySelector('[data-action="page:${key}"]').click()`);
        await sleep(55);
        const metrics=await evalJs(`(() => {
          const seen = document.querySelectorAll('#view button:not(:disabled)');
          const clipped = [...seen].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+2).map(el=>el.innerText);
          return {page, overflow:document.documentElement.scrollWidth-innerWidth, clipped};
        })()`);
        if(metrics.overflow>1 || metrics.clipped.length || metrics.page!==key)issues.push({w,key,...metrics});
        if(key==='dex'){
          const valid=await evalJs(`(() => {
            const search=$('dexSearch');
            search.value='crazy diamond';
            search.dispatchEvent(new Event('input'));
            const found=document.querySelectorAll('[data-entry]:not([hidden])');
            search.value='';search.dispatchEvent(new Event('input'));
            for(const button of [...document.querySelectorAll('.dex-grid [data-compare]')].slice(0,2))button.click();
            $('dexFilter').value='team';$('dexFilter').dispatchEvent(new Event('change'));
            $('dexSort').value='atk';$('dexSort').dispatchEvent(new Event('change'));
            return found.length===1 && found[0].dataset.entry==='josuke' && $('comparison').children.length===2 &&
              document.querySelectorAll('[data-entry]:not([hidden])').length===4;
          })()`);
          if(!valid)issues.push({w,key,error:'collection controls'});
        }
        if(w===1366 && ['battle','inventory','dex'].includes(key)){
          await sleep(190);
          await shot('review-'+key);
        }
      }
    }
  } finally {
    await send('Emulation.clearDeviceMetricsOverride');
    await evalJs(`({S,prepared,group,page}=window.uiReview);delete window.uiReview;render();void 0`);
  }
  return issues;
}
