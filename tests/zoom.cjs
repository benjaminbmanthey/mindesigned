// Run with Node and Playwright, using the installed Edge browser.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');


(async () => {
  const browser = await chromium.launch({channel:'msedge'});
  try {
    const page = await browser.newPage({viewport:{width:1100,height:760}});
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if(msg.type()==='error') errors.push(msg.text()); });
    page.setDefaultTimeout(4000);
    await page.goto(process.argv[2] || 'http://127.0.0.1:8791/');
    if(!await page.locator('#world').count()) await page.locator('a.enter').first().click();
    const root = page.getByText('Main Theme', {exact:true});
    const add = page.locator('#addBtn');
    await page.waitForFunction(() => document.querySelector('#world')?.style.transform);
    assert.equal(await add.isVisible(), false);
    if(process.env.TEMP) await page.screenshot({path:process.env.TEMP+'/mindesigned-root.png'});
    await root.click();
    await add.click();
    const child = page.locator('.node').nth(1);
    await child.waitFor({timeout:3000});
    assert.equal(await page.locator('#links path').count(), 1);
    await page.mouse.move(100,100);
    await page.mouse.down();
    await page.mouse.move(60,160,{steps:5});
    await page.mouse.up();
    const initial = await child.boundingBox();
    const x = Math.round(initial.x + initial.width/2);
    const y = Math.round(initial.y + initial.height/2);
    assert.ok(y > 410, 'Pan moved the branch');
    if(process.env.TEMP) await page.screenshot({path:process.env.TEMP+'/mindesigned-branch.png'});
    await page.mouse.move(x,y);
    let expected = 1;
    for(const delta of [-120,120,-2000,-2200,2000,2000,2000,2000]) {
      await page.mouse.wheel(0,delta);
      expected = Math.min(10000,Math.max(0.0001,expected*Math.exp(-delta*0.0024)));
      await page.waitForFunction(s => Math.abs(new DOMMatrix(getComputedStyle(document.querySelector('#world')).transform).a-s)<Math.max(1e-8,s*1e-5),expected,{timeout:2000});
      const box = await child.boundingBox();
      const drift = Math.hypot(box.x+box.width/2-x, box.y+box.height/2-y);
      console.log({delta, scale:box.width/initial.width, drift});
      assert.ok(drift < 1, 'Child must stay under the cursor');
    }
    assert.equal(await page.locator('#errorBanner').isVisible(),false);
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode=1; });
