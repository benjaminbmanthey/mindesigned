const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({hasTouch:true,viewport:{width:1200,height:820}});
    page.setDefaultTimeout(3000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(process.argv[2] || 'http://127.0.0.1:8791/app/');
    const nodes=page.locator('.node'), root=nodes.first(), add=page.locator('#addBtn');
    const centre=async el=>{
      const b=await el.boundingBox();
      return {x:b.x+b.width/2,y:b.y+b.height/2};
    };
    await root.click();
    const origin=await centre(root);
    const session=await page.context().newCDPSession(page);
    const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    let count=1;
    for(const [dx,dy] of [[0,-1],[-1,0],[0,1],[1,0]]){
      const start=await centre(add);
      const end={x:origin.x+dx*100,y:origin.y+dy*100};
      if(dx===-1){
        await touch('touchStart',start);
        await touch('touchMove',end);
        await touch('touchEnd');
      }else{
        await page.mouse.move(start.x,start.y);
        await page.mouse.down();
        await page.mouse.move(end.x,end.y,{steps:4});
        await page.mouse.up();
      }
      assert.equal(await nodes.count(),count,'Dragging the plus must not add a node');
      const spot=await centre(add);
      assert.ok((spot.x-origin.x)*dx+(spot.y-origin.y)*dy>20);
      await add.click();
      const child=await centre(nodes.nth(count++));
      assert.ok((child.x-origin.x)*dx+(child.y-origin.y)*dy>150);
      assert.deepEqual(await centre(root),origin);
    }
    const start=await centre(add);
    await touch('touchStart',start);
    await touch('touchMove',{x:origin.x,y:origin.y-85});
    await touch('touchCancel');
    assert.deepEqual(await centre(add),start);
    await add.click({delay:400});
    assert.equal(await nodes.count(),count);
    assert.deepEqual(await centre(add),start);
    await nodes.nth(1).click();
    const child=await centre(nodes.nth(1));
    const from=await centre(add);
    await page.mouse.move(from.x,from.y);
    await page.mouse.down();
    await page.waitForTimeout(370);
    await page.mouse.move(child.x-100,child.y);
    await page.mouse.up();
    assert.ok((await centre(add)).x<child.x);
    await add.click();
    assert.ok((await centre(nodes.nth(count))).x<child.x-150);
    assert.equal(await page.locator('#errorBanner').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('Root directions, touch, cancel, stationary hold and child direction passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
