const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      window.addEventListener('pagereveal',e=>{
        window.hadTransition=!!e.viewTransition;
        if(!e.viewTransition) return;
        e.viewTransition.ready.then(()=>{
          window.fadeTimes=Object.fromEntries(document.getAnimations().filter(a=>
            /::view-transition-(old|new)/.test(a.effect.pseudoElement)
          ).map(a=>[a.effect.pseudoElement,a.effect.getTiming().duration]));
        });
        e.viewTransition.finished.then(()=>window.fadeFinished=true);
      });
    });
    const home=process.argv[2] || 'http://127.0.0.1:8791/';
    const link=page.getByRole('link',{name:'Open mindmap'});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto(home);
    await link.click();
    await page.waitForURL('**/app/');
    await page.locator('.node').first().waitFor();
    assert.equal(await page.evaluate(()=>window.hadTransition),true);
    await page.waitForFunction(()=>window.fadeFinished,null,{timeout:4000});
    assert.deepEqual(await page.evaluate(()=>window.fadeTimes),{'::view-transition-old(root)':380,'::view-transition-new(root)':380});
    await page.goBack();
    await link.waitFor();
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.reload();
    await link.focus();
    await page.keyboard.press('Enter');
    await page.waitForURL('**/app/');
    await page.locator('.node').first().waitFor();
    assert.equal(await page.evaluate(()=>window.hadTransition),false);
    assert.deepEqual(errors,[]);
    assert.equal(await page.locator('#errorBanner').isVisible(),false);
    console.log('Crossfade, Back, keyboard navigation and reduced motion passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
