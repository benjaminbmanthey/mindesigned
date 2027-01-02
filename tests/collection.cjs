const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:1100,height:720},hasTouch:true});
    page.setDefaultTimeout(4000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const at=s=>page.locator(s), click=s=>at(s).click();
    const node=i=>at('.node').nth(i);
    const open=()=>page.mouse.click(28,30,{delay:610});
    const close=()=>page.keyboard.press('Escape');
    const theme=key=>click('[data-theme='+key+']');
    const shot=async name=>{
      if(process.env.MAP_SHOTS) await page.screenshot({path:process.env.MAP_SHOTS+'/'+name+'.png'});
    };
    for(const i of [0,1,0,0]){
      await node(i).click();
      await click('#addBtn');
    }
    await open();
    await click('#themeButton');
    assert.equal(await at('#themeName').textContent(),'Wave');
    assert.equal(await at('.themeGrid').isVisible(),false);
    await click('#themeCollection summary');
    const preview=at('#themeCollection summary');
    assert(!await at('#backgroundButton').isVisible());
    assert(!await at('#semanticZoom').isVisible());
    await at('[data-theme=atoms]').hover();
    assert.equal(await preview.getAttribute('data-preview'),'atoms');
    assert.equal(await at('[data-theme=clarity]').getAttribute('aria-pressed'),'true');
    await preview.hover();
    assert.equal(await preview.getAttribute('data-preview'),'clarity');
    await at('[data-theme=timeline]').focus();
    assert.equal(await preview.getAttribute('data-preview'),'timeline');
    await preview.focus();
    const circles=at('.themeGrid button');
    assert.equal(await circles.count(),8);
    assert.equal(await at('[data-theme=presentation]').count(),0);
    assert.equal(await at('#themeButton').textContent(),'Design');
    assert.match(await at('#themeCollection summary').textContent(),/^Style/);
    for(const choice of await circles.all()){
      assert.ok(await choice.evaluate(el=>getComputedStyle(el).borderRadius==='50%' &&
        el.scrollWidth<=el.clientWidth+1 && !!el.querySelector('svg')));
    }
    await theme('cartoon');
    const fill=i=>node(i).locator('.inkFace').evaluate(n=>getComputedStyle(n).fill);
    const outlines=await at('.inkFace path').evaluateAll(paths=>paths.map(p=>p.getAttribute('d')));
    assert.equal(new Set(outlines).size,5);
    assert.equal(await fill(1),await fill(2));
    assert.notEqual(await fill(1),await fill(3));
    await shot('cartoon');
    await theme('subway');
    assert.equal(await at('.inkFace').count(),0);
    await theme('cartoon');
    assert.deepEqual(await at('.inkFace path').evaluateAll(paths=>paths.map(p=>p.getAttribute('d'))),outlines);
    await theme('subway');
    assert.equal(await at('.station').count(),5);
    assert(await at('.station').evaluateAll(stops=>stops.every(el=>
      getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)' &&
      getComputedStyle(el,'::before').backgroundColor==='rgb(255, 255, 255)')));
    await shot('subway');
    await click('#controlButton');await click('#toggleMode');await close();
    await node(1).dblclick();
    assert.equal(await node(2).isVisible(),false);
    await node(0).tap();await node(0).tap();
    assert.equal(await at('.node:visible').count(),1);
    await page.waitForTimeout(520);
    await node(0).tap();await node(0).tap();
    assert.equal(await at('.node:visible').count(),4);
    assert.equal(await at('#addBtn').isVisible(),false);
    await open();await click('#controlButton');await click('#toggleMode');await close();
    assert.equal(await at('.node:visible').count(),5);
    await page.getByText('Saved on this device',{exact:true}).waitFor();
    await page.reload();
    await node(4).waitFor();
    assert.equal(await at('.station').count(),5);
    await page.setViewportSize({width:320,height:568});
    await open();await click('#themeButton');await click('#themeCollection summary');
    await shot('theme-mobile');
    for(const choice of await circles.all()){
      const box=await choice.boundingBox();
      assert.ok(box.x>=0 && box.y>=0 && box.x+box.width<=320 && box.y+box.height<=568);
      if(await choice.getAttribute('id')==='presentationButton')continue;
      await choice.tap();
      assert.equal(await choice.getAttribute('aria-pressed'),'true');
    }
    await click('#themeCollection summary');
    assert.equal(await at('.themeGrid').isVisible(),false);
    assert(await at('#backgroundButton').isVisible());
    assert(!await at('#semanticZoom').isVisible());
    assert.deepEqual(errors,[]);
    assert.equal(await at('#errorBanner').isVisible(),false);
    console.log('Theme collection, route colours, temporary View folds and reload passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
