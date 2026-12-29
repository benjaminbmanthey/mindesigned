const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:1200,height:700}});
    page.setDefaultTimeout(2500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    const node=i=>page.locator('.node').nth(i);
    const add=page.locator('#addBtn');
    const check=async(visible,links)=>{
      assert.equal(await page.locator('.node:visible').count(),visible);
      assert.equal(await page.locator('#links path').count(),links);
      assert.equal(await page.locator('#errorBanner').isVisible(),false);
      assert.deepEqual(errors,[]);
    };
    for(const branch of [false,true]){
      if(!branch) await page.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
      else{
        await page.mouse.click(22,22,{delay:590});
        await page.locator('#filesButton').click();
        await page.locator('#newMap').click();
        await page.locator('#confirmOpen').click();
        await page.locator('#fileDialog').waitFor({state:'hidden'});
      }
      await node(0).click();
      await add.click();
      if(branch){
        await node(1).click();
        await add.click();
        await node(2).click();
        await add.click();
        await node(2).dblclick();
      }
      await node(1).dblclick();
      await check(2,1);
      await add.click();
      console.log({branch,visible:await page.locator('.node:visible').count(),links:await page.locator('#links path').count(),collapsed:await node(1).evaluate(n=>n.classList.contains('collapsed'))});
      await check(branch?4:3,branch?3:2);
      await page.keyboard.press('Control+z');
      await check(2,1);
      await page.keyboard.press('Control+y');
      await check(branch?4:3,branch?3:2);
      await add.click();
      await check(branch?5:4,branch?4:3);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
