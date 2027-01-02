const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:3200,height:800}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    page.setDefaultTimeout(3000);
    await page.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const node=i=>page.locator('.node').nth(i);
    const zoom=()=>page.locator('#world').evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).a);
    const fit=async()=>{
      await page.mouse.click(12,12,{delay:600});
      await page.click('#controlButton');await page.locator('#recenter').click();
      assert.ok(await page.locator('#mapTools').isVisible());
      await page.keyboard.press('Escape');
      const bounds=await page.locator('.node:visible,#links path').evaluateAll(els=>{
        const boxes=els.map(el=>el.getBoundingClientRect());
        return [Math.min(...boxes.map(b=>b.left)),innerWidth-Math.max(...boxes.map(b=>b.right)),
          Math.min(...boxes.map(b=>b.top)),innerHeight-Math.max(...boxes.map(b=>b.bottom))];
      });
      assert.ok(bounds.every(x=>x>=15),JSON.stringify(bounds));
      assert.ok(Math.abs(bounds[0]-bounds[1])<2 && Math.abs(bounds[2]-bounds[3])<2);
      return zoom();
    };
    for(let i=0;i<5;i++){
      await node(i).click();
      await page.locator('#addBtn').click();
    }
    await page.mouse.click(20,20);
    await page.setViewportSize({width:360,height:640});
    const small=await fit();
    assert.ok(small<0.35);
    assert.equal(await fit(),small);
    await page.mouse.wheel(0,120);
    await page.waitForTimeout(100);
    assert.ok(await zoom()<small);
    assert.equal(await fit(),small);
    await node(0).dblclick();
    assert.equal(await fit(),1);
    assert.equal(await page.locator('.node:visible').count(),1);
    await node(0).dblclick();
    await page.setViewportSize({width:900,height:500});
    assert.ok(await fit()>small);
    assert.equal(await page.locator('#errorBanner').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('Whole map fit, repeat, zoom beyond fit, collapse and expansion passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
