const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:1100,height:760},hasTouch:true});
    page.setDefaultTimeout(3000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    await page.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const mouse=page.mouse, root=page.locator('.node').first();
    const session=await page.context().newCDPSession(page);
    const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{
      type:'touch'+type,touchPoints:type==='End'?[]:[{x,y}]
    });
    const map=page.locator('#mapTools');
    async function open(){
      await touch('Start',55,120);
      await map.waitFor();
      await touch('End');
      assert.ok(await map.isVisible());
    }
    async function move(id,finger=false){
      const bar=page.locator('#'+id);
      const categories=bar.locator('.categories button[aria-controls]');
      assert.equal(await bar.locator('.options:visible').count(),0);
      assert.equal(await bar.locator('.categories .reuse:visible').count(),0);
      for(const circle of await categories.all()){
        assert.equal(await circle.evaluate(el=>getComputedStyle(el).borderRadius),'50%');
        await circle.click();
        assert.equal(await bar.locator('.options:visible').count(),1);
        assert.equal(await bar.locator('.categories [aria-expanded=true]').count(),1);
        assert.equal(await bar.locator('.options:visible').getAttribute('id'),await circle.getAttribute('aria-controls'));
      }
      await categories.last().click();
      assert.equal(await bar.locator('.options:visible').count(),0);
      const grip=await bar.locator('.menuGrip').boundingBox();
      const x=grip.x+grip.width/2,y=grip.y+grip.height/2;
      const before=await bar.boundingBox();
      const camera=()=>page.locator('#world').evaluate(el=>el.style.transform);
      const old=await camera();
      if(finger){
        await touch('Start',x,y);
        await touch('Move',x+55,y+50);
        await page.waitForTimeout(90);
        await touch('End');
      }else{
        await mouse.move(x,y);await mouse.down();
        await mouse.move(x+55,y+50,{steps:5});await mouse.up();
      }
      const after=await bar.boundingBox();
      assert.ok(Math.abs(after.x-before.x-55)<2 && Math.abs(after.y-before.y-50)<2,id);
      assert.equal(await camera(),old);
      return after;
    }
    await root.waitFor();
    await open();
    const pos=await move('mapTools',true);
    await page.locator('#themeButton').tap();
    await page.locator('#themeCollection summary').click();
    assert.equal((await map.boundingBox()).x,pos.x);
    assert.equal(await page.locator('[data-theme=branching]').innerText(),'Branch');
    await page.getByText('Mud Map',{exact:true}).tap();
    await page.locator('#themeCollection summary').click();
    await page.locator('#backgroundButton').click();
    await page.locator('#canvasColour').fill('#181a30');
    const background=()=>page.locator('#viewport').evaluate(el=>getComputedStyle(el).backgroundColor);
    assert.equal(await background(),'rgb(24, 26, 48)');
    await page.locator('#themeCollection summary').click();
    await page.getByText('Structure',{exact:true}).tap();
    assert.equal(await background(),'rgb(24, 26, 48)');
    await page.locator('#themeCollection summary').click();
    await page.locator('#backgroundButton').click();
    await page.locator('#resetCanvas').click();
    assert.equal(await background(),'rgb(245, 246, 247)');
    assert.ok(await map.isVisible());
    assert.ok(await page.locator('#themes').isVisible());
    assert.equal((await map.boundingBox()).x,pos.x);
    assert.equal(await page.locator('[data-theme=structure]').getAttribute('aria-pressed'),'true');
    await page.locator('#themeCollection summary').click();
    await page.locator('[data-theme=clarity]').click();
    await page.click('#controlButton');const mode=page.locator('#toggleMode');
    assert.equal(await mode.innerText(),'Edit mode');
    assert.equal(await mode.getAttribute('data-icon'),'edit');
    await mode.click();
    assert.ok(await map.isVisible());
    assert.equal(await mode.innerText(),'View mode');
    assert.equal(await mode.getAttribute('data-icon'),'view');
    assert(await page.isVisible('#semanticZoom'));
    await mode.click();
    assert.equal(await mode.innerText(),'Edit mode');
    assert(!await page.isVisible('#semanticZoom'));
    assert.ok(await map.isVisible());
    await root.click({button:'right'});
    assert.equal(await map.isVisible(),false);
    const text=await move('textTools');
    await page.locator('#moreTools').click();
    assert.equal((await page.locator('#textTools').boundingBox()).x,text.x);
    await page.keyboard.press('Escape');
    await mouse.click(20,20);
    const box=await root.boundingBox();
    await mouse.click(box.x+box.width/2,box.y+3,{delay:610});
    await move('shapeTools');
    await mouse.click(20,20);
    await root.click();await page.locator('#addBtn').click();
    const pt=await page.locator('#links path').first().evaluate(p=>{
      const q=p.getPointAtLength(p.getTotalLength()/2).matrixTransform(p.getScreenCTM());
      return [q.x,q.y];
    });
    await mouse.click(...pt);
    await move('lineTools');
    await mouse.click(20,20);
    await mouse.wheel(0,120);
    await open(); await page.click('#controlButton');await page.locator('#recenter').click();
    assert.ok(await map.isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#world').evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).a===1));
    await page.setViewportSize({width:360,height:640});
    await mouse.click(345,610,{delay:600});
    await page.locator('#themeButton').click();
    const child=await page.locator('#themes').boundingBox();
    assert.ok(child.x>=0 && child.y>=0 && child.x+child.width<=360 && child.y+child.height<=640);
    const rect=await map.boundingBox();
    assert.ok(rect.x>=0 && rect.y>=0 && rect.x+rect.width<=360 && rect.y+rect.height<=640);
    await page.keyboard.press('Escape');
    assert.equal(await map.isVisible(),false);
    assert.deepEqual(errors,[]);
    assert.equal(await page.locator('#errorBanner').isVisible(),false);
    console.log('Floating menus, touch drag, themes, mode, recentre and mobile bounds passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
