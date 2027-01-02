const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage({viewport:{width:1200,height:760},hasTouch:true});
    p.setDefaultTimeout(4000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await p.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const at=s=>p.locator(s),click=s=>at(s).click(),node=i=>at('.node').nth(i);
    const arrows=at('#links .arrowHead');
    const select=async i=>{
      const pt=await at('#links path.link').nth(i).evaluate(el=>{
        const q=el.getPointAtLength(el.getTotalLength()/2).matrixTransform(el.getScreenCTM());
        return [q.x,q.y];
      });
      await p.mouse.click(...pt);
    };
    const count=async n=>assert.equal(await arrows.count(),n);
    const choose=async key=>{
      await at('[data-arrow='+key+']').tap();
      assert.equal(await at('[data-arrow='+key+']').getAttribute('aria-pressed'),'true');
    };
    const away=()=>p.mouse.click(20,20);
    const menu=()=>p.mouse.click(24,24,{delay:610});
    await node(0).click();await click('#addBtn');await click('#addBtn');
    await node(1).click();await click('#addBtn');
    await select(0);await click('#routesButton');
    await choose('child');await count(2);
    const forward=()=>arrows.first().evaluate(a=>a.points[0].x>a.points[1].x);
    assert.ok(await forward());
    await choose('parent');await count(2);
    assert.ok(!await forward());
    await choose('both');await count(4);
    await choose('none');await count(0);
    await p.keyboard.down('Shift');await select(1);await p.keyboard.up('Shift');
    await choose('both');await count(6);
    await click('[data-route=elbow]');await count(6);
    await click('[data-route=straight]');await count(6);
    await click('[data-route=bezier]');await count(6);
    await click('#lineColoursButton');await at('#lineColour').fill('#336699');
    await away();
    assert.ok(await arrows.evaluateAll(items=>items.every(a=>getComputedStyle(a).fill==='rgb(51, 102, 153)')));
    await p.keyboard.press('Control+z');await count(0);
    await p.keyboard.press('Control+y');await count(6);
    await select(0);await click('#routesButton');await click('#lineReset');await count(2);
    await p.keyboard.press('Escape');await count(6);
    await p.keyboard.press('Control+z');await count(0);
    await select(0);await click('#routesButton');await choose('both');await away();
    await node(3).click();await click('#addBtn');await count(6);
    await p.getByText('Saved on this device',{exact:true}).waitFor();
    await p.reload();await node(4).waitFor();await count(6);
    await menu();await click('#themeButton');await click('#themeCollection summary');
    for(const key of ['branching','mudmap','atoms','timeline','cartoon','subway','structure','clarity']){
      await click('[data-theme='+key+']');
      // Loading the handwriting font replaces the first set of arrows.
      if(key==='mudmap') await p.evaluate(()=>document.fonts.ready.then(()=>true));
      await count(key==='mudmap' ? 7 : 6);
      assert.ok(await arrows.evaluateAll(items=>items.every(a=>a.getBBox().width>0 && a.getBBox().height>0)));
      assert.equal(await at('#links .arrowHead ~ path').count(),0);
      if(process.env.MAP_SHOTS) await p.screenshot({path:process.env.MAP_SHOTS+'/arrow-'+key+'.png',clip:{x:290,y:190,width:910,height:380}});
    }
    await click('#controlButton');await click('#toggleMode');await p.keyboard.press('Escape');await count(6);
    await node(1).dblclick();await count(2);
    assert.deepEqual(errors,[]);
    assert.equal(await at('#errorBanner').isVisible(),false);
    console.log('Arrow directions, touch, Shift, descendants, colour, undo, reload, eight themes and View passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
