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
    await open();
    const pos=await move('mapTools',true);
    await page.locator('#themeButton').tap();
    assert.equal((await map.boundingBox()).x,pos.x);
    await page.getByText('Presentation',{exact:true}).tap();
    await open();
    await page.locator('#themeButton').click();
    assert.equal(await page.locator('[data-theme=presentation]').getAttribute('aria-pressed'),'true');
    await page.locator('[data-theme=clarity]').click();
    await open(); await page.locator('#toggleMode').click();
    await open(); assert.equal(await page.locator('#toggleMode').innerText(),'Edit mode');
    await page.locator('#toggleMode').click();
    await root.click({button:'right'});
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
    await open(); await page.locator('#recenter').click();
    assert.ok(await page.locator('#world').evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).a===1));
    await page.setViewportSize({width:360,height:640});
    await mouse.click(345,610,{delay:600});
    await page.locator('#themeButton').click();
    const rect=await map.boundingBox();
    assert.ok(rect.x>=0 && rect.y>=0 && rect.x+rect.width<=360 && rect.y+rect.height<=640);
    await page.keyboard.press('Escape');
    assert.equal(await map.isVisible(),false);
    assert.deepEqual(errors,[]);
    assert.equal(await page.locator('#errorBanner').isVisible(),false);
    console.log('Floating menus, touch drag, themes, mode, recentre and mobile bounds passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
