const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const errors=[];
    const page=await browser.newPage({viewport:{width:1100,height:760},reducedMotion:'reduce',hasTouch:true});
    page.setDefaultTimeout(4000);
    page.on('pageerror',e=>errors.push(e.message));
    const url=process.argv[2]||'http://127.0.0.1:8804/';
    await page.goto(url);
    const shown=()=>page.locator('.node:visible').count();
    const preset=async name=>{
      await page.locator('#sampleZoom').getByText(name,{exact:true}).tap();
      await page.waitForTimeout(150);
    };
    for(const [name,count] of [['Overview',5],['Places',13],['Lighthouse',29],['Details',45]]){
      await preset(name);
      assert.equal(await shown(),count);
    }
    await preset('Overview');
    await page.mouse.click(26,27,{delay:670});
    await page.click('#controlButton');await page.click('#toggleMode');
    assert.equal(await shown(),45);
    await page.click('#toggleMode');
    assert.equal(await shown(),5);
    await page.keyboard.press('Escape');
    await page.mouse.move(550,358);
    await page.mouse.wheel(0,-150);
    await page.waitForFunction(()=>document.querySelectorAll('.node:not([inert])').length===13);
    await page.mouse.wheel(0,150);
    await page.waitForFunction(()=>document.querySelectorAll('.node:not([inert])').length===5);
    const places=page.locator('.node').filter({hasText:'Places'});
    await places.dblclick();
    assert.equal(await shown(),7);
    await preset('Places');
    await places.dblclick();
    assert(await places.evaluate(n=>n.classList.contains('collapsed')));
    await preset('Overview');await preset('Details');
    assert.equal(await shown(),35);
    await preset('Places');await places.dblclick();
    await preset('Details');assert.equal(await shown(),45);
    await page.mouse.move(550,358);
    await page.mouse.wheel(0,90);
    await page.waitForSelector('[data-headline]');
    assert.equal(await page.locator('[data-thumbnail]').count(),1);
    await preset('Details');
    assert.equal(await page.locator('[data-thumbnail],[data-headline]').count(),0);
    await page.setViewportSize({width:390,height:844});
    await preset('Overview');
    assert.equal(await shown(),5);
    await preset('Details');
    assert(await page.locator('.node img').evaluate(n=>n.getBoundingClientRect().right<innerWidth));
    await page.goto(url+'app/');
    await page.locator('.node').first().waitFor();
    await page.mouse.click(45,90,{delay:670});
    await page.click('#themeButton');
    const toggle=page.locator('#semanticZoom');
    await page.click('#controlButton');const mode=page.locator('#toggleMode');
    assert(!await toggle.isVisible());
    assert.equal(await mode.innerText(),'Edit mode');
    await mode.tap();
    assert.equal(await mode.innerText(),'View mode');
    assert(await toggle.isVisible());
    for(const on of ['false','true','false']){
      assert.equal(await toggle.getAttribute('aria-pressed'),on);
      await toggle.tap();
    }
    await mode.tap();
    assert(!await toggle.isVisible());
    assert.equal(await toggle.getAttribute('aria-pressed'),'false');
    await mode.tap();
    assert.equal(await toggle.getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');
    await page.mouse.click(45,90,{delay:670});
    assert(!await toggle.isVisible());
    await page.tap('#controlButton');
    assert(await toggle.isVisible());
    assert.equal(await mode.innerText(),'View mode');
    await page.tap('#themeButton');
    assert(!await toggle.isVisible());
    await page.tap('#controlButton');
    assert(await toggle.isVisible());
    assert.deepEqual(errors,[]);
    assert(!await page.locator('#errorBanner').isVisible());
    console.log('Depth, camera wheel, temporary reveal, saved folds, media, notes and mobile menu passed');
  }finally{await browser.close()}
})();
